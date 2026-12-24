import { getStore } from "./store";
import type { Tier } from "./types";

// Feature-flag + plan-entitlement registry. Admin edits Free/Pro values live
// (PUT /api/admin/features); enforcement reads through canUse()/limitFor().
// Safety features are hard-locked ON for every plan — admin can never
// paywall block/report/blur/skip (docs/12 §1.6, enforced here in code).

export type FlagValue = boolean | number;

export interface FeatureDef {
  key: string;
  label: string;
  description: string;
  kind: "boolean" | "number";
  safetyLocked?: boolean;
  defaults: Record<Tier, FlagValue>;
}

export const FEATURES: FeatureDef[] = [
  { key: "instant_chat", label: "Instant chat", description: "Random stranger matching", kind: "boolean", defaults: { FREE: true, PRO: true } },
  { key: "skip", label: "Skip / Next", description: "Leave a match instantly", kind: "boolean", safetyLocked: true, defaults: { FREE: true, PRO: true } },
  { key: "block", label: "Block user", description: "Block from future pairing", kind: "boolean", safetyLocked: true, defaults: { FREE: true, PRO: true } },
  { key: "report", label: "Report user", description: "Report to moderation", kind: "boolean", safetyLocked: true, defaults: { FREE: true, PRO: true } },
  { key: "photo_blur", label: "Photo blur protection", description: "Non-friend photos blurred until tapped", kind: "boolean", safetyLocked: true, defaults: { FREE: true, PRO: true } },
  { key: "video_call", label: "Video calls", description: "1:1 WebRTC video", kind: "boolean", defaults: { FREE: true, PRO: true } },
  { key: "voice_call", label: "Voice calls", description: "1:1 audio-only calls", kind: "boolean", defaults: { FREE: true, PRO: true } },
  { key: "voice_notes", label: "Voice notes", description: "Record and send voice messages", kind: "boolean", defaults: { FREE: true, PRO: true } },
  { key: "photo_sharing", label: "Photo sharing", description: "Send photos in chat", kind: "boolean", defaults: { FREE: true, PRO: true } },
  { key: "photo_max_mb", label: "Photo size limit (MB)", description: "Maximum photo upload size", kind: "number", defaults: { FREE: 5, PRO: 15 } },
  { key: "documents", label: "Document sharing", description: "Send files/documents", kind: "boolean", defaults: { FREE: false, PRO: true } },
  { key: "location_share", label: "Location sharing", description: "Share location with friends", kind: "boolean", defaults: { FREE: false, PRO: true } },
  { key: "exact_filters", label: "Exact filters", description: "Exact age range + city priority", kind: "boolean", defaults: { FREE: false, PRO: true } },
  { key: "priority_matching", label: "Priority matching", description: "Served first in the queue", kind: "boolean", defaults: { FREE: false, PRO: true } },
  { key: "friends", label: "Friends", description: "Add friends, persistent threads", kind: "boolean", defaults: { FREE: true, PRO: true } },
  { key: "friends_cap", label: "Friends cap", description: "Maximum friends (0 = unlimited)", kind: "number", defaults: { FREE: 50, PRO: 0 } },
  { key: "friend_history_days", label: "Friend history (days)", description: "Saved friend-thread history window", kind: "number", defaults: { FREE: 30, PRO: 365 } },
  { key: "hd_badge", label: "HD / Pro badge", description: "Pro badge + HD photo quality", kind: "boolean", defaults: { FREE: false, PRO: true } }
];

export type EntitlementMatrix = Record<string, Record<Tier, FlagValue>>;

function defaultMatrix(): EntitlementMatrix {
  const matrix: EntitlementMatrix = {};
  for (const feature of FEATURES) matrix[feature.key] = { ...feature.defaults };
  return matrix;
}

const globalFlags = globalThis as unknown as {
  vibebridgeFlags?: EntitlementMatrix;
  vibebridgeFlagsVersion?: number;
};

function memoryMatrix(): EntitlementMatrix {
  if (!globalFlags.vibebridgeFlags) globalFlags.vibebridgeFlags = defaultMatrix();
  return globalFlags.vibebridgeFlags;
}

/** Current matrix: store override (when Backend A's tables land) over memory over defaults. */
export async function getEntitlementMatrix(): Promise<{ matrix: EntitlementMatrix; version: number }> {
  const matrix = defaultMatrix();
  const memory = memoryMatrix();
  for (const feature of FEATURES) {
    if (memory[feature.key]) matrix[feature.key] = { ...memory[feature.key] };
  }
  try {
    const store = getStore() as unknown as Record<string, unknown>;
    const getter = store.getFeatureFlags ?? store.listFeatureFlags ?? store.getEntitlements;
    if (typeof getter === "function") {
      const rows = (await (getter as () => Promise<unknown>).call(store)) as
        | Array<{ key: string; freeValue?: FlagValue; proValue?: FlagValue; FREE?: FlagValue; PRO?: FlagValue }>
        | EntitlementMatrix
        | null;
      if (Array.isArray(rows)) {
        for (const row of rows) {
          if (matrix[row.key]) {
            if (row.freeValue !== undefined || row.FREE !== undefined) matrix[row.key].FREE = (row.freeValue ?? row.FREE) as FlagValue;
            if (row.proValue !== undefined || row.PRO !== undefined) matrix[row.key].PRO = (row.proValue ?? row.PRO) as FlagValue;
          }
        }
      } else if (rows && typeof rows === "object") {
        for (const feature of FEATURES) {
          const row = (rows as EntitlementMatrix)[feature.key];
          if (row) matrix[feature.key] = { ...matrix[feature.key], ...row };
        }
      }
    }
  } catch {
    // Store flags unavailable — memory/defaults remain authoritative.
  }
  // Safety lock always wins, whatever was persisted.
  for (const feature of FEATURES) {
    if (feature.safetyLocked) matrix[feature.key] = { FREE: true, PRO: true };
  }
  return { matrix, version: globalFlags.vibebridgeFlagsVersion ?? 1 };
}

export async function setEntitlementMatrix(
  updates: Record<string, Partial<Record<Tier, FlagValue>>>
): Promise<{ matrix: EntitlementMatrix; version: number }> {
  const memory = memoryMatrix();
  for (const feature of FEATURES) {
    const update = updates[feature.key];
    if (!update) continue;
    if (feature.safetyLocked) {
      if (update.FREE === false || update.PRO === false) {
        throw new Error(`Safety feature "${feature.key}" is hard-locked on for every plan and cannot be paywalled.`);
      }
      continue;
    }
    for (const tier of ["FREE", "PRO"] as Tier[]) {
      const value = update[tier];
      if (value === undefined) continue;
      if (feature.kind === "boolean" && typeof value !== "boolean") {
        throw new Error(`Feature "${feature.key}" expects a boolean for ${tier}.`);
      }
      if (feature.kind === "number" && (typeof value !== "number" || !Number.isFinite(value) || value < 0)) {
        throw new Error(`Feature "${feature.key}" expects a non-negative number for ${tier}.`);
      }
      memory[feature.key][tier] = value;
    }
  }
  globalFlags.vibebridgeFlagsVersion = (globalFlags.vibebridgeFlagsVersion ?? 1) + 1;
  try {
    const store = getStore() as unknown as Record<string, unknown>;
    const setter = store.setFeatureFlags ?? store.saveEntitlements ?? store.upsertFeatureFlags;
    if (typeof setter === "function") {
      await (setter as (m: EntitlementMatrix) => Promise<unknown>).call(store, memory);
    }
  } catch {
    // Memory copy still applies for this process; persistence retries next write.
  }
  return getEntitlementMatrix();
}

export async function entitlementFor(tier: Tier, key: string): Promise<FlagValue> {
  const { matrix } = await getEntitlementMatrix();
  return matrix[key]?.[tier] ?? false;
}

export async function canUse(tier: Tier, key: string): Promise<boolean> {
  return (await entitlementFor(tier, key)) === true;
}

export async function limitFor(tier: Tier, key: string): Promise<number> {
  const value = await entitlementFor(tier, key);
  return typeof value === "number" ? value : 0;
}
