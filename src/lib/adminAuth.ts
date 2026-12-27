import crypto from "crypto";
import { cookies, headers } from "next/headers";
import { getStore } from "./store";
import { BOT_PERSONAS, envBotConfig } from "./bots";
import { newId } from "./tokens";

// Staff identity, fully separate from user/guest auth (docs/12 §1.1, §4).
// Bootstrap super-admin from ADMIN_BOOTSTRAP_EMAIL / ADMIN_BOOTSTRAP_PASSWORD
// (hashed at boot, never stored in plaintext). Additional staff persist via
// the store when Backend A's AdminUser table is available, else memory.

export type AdminRole = "SUPER_ADMIN" | "ADMIN" | "MODERATOR" | "SUPPORT" | "FINANCE" | "AUDITOR";

export interface AdminUser {
  id: string;
  email: string;
  role: AdminRole;
  passwordHash: string;
  disabled?: boolean;
}

export interface AdminSession {
  id: string;
  email: string;
  role: AdminRole;
}

export const ADMIN_COOKIE = "vibebridge_admin";

const PERMISSIONS: Record<string, AdminRole[]> = {
  "dashboard:read": ["SUPER_ADMIN", "ADMIN", "MODERATOR", "SUPPORT", "FINANCE", "AUDITOR"],
  "live:rooms:read": ["SUPER_ADMIN", "ADMIN", "MODERATOR"],
  "live:room:observe": ["SUPER_ADMIN", "ADMIN", "MODERATOR"],
  "live:room:end": ["SUPER_ADMIN", "ADMIN", "MODERATOR"],
  "media:review": ["SUPER_ADMIN", "ADMIN", "MODERATOR"],
  "reports:read": ["SUPER_ADMIN", "ADMIN", "MODERATOR", "SUPPORT"],
  "reports:action": ["SUPER_ADMIN", "ADMIN", "MODERATOR"],
  "users:read": ["SUPER_ADMIN", "ADMIN", "MODERATOR", "SUPPORT", "AUDITOR"],
  "users:read:pii": ["SUPER_ADMIN", "ADMIN", "MODERATOR"],
  "users:ban": ["SUPER_ADMIN", "ADMIN", "MODERATOR"],
  "users:tier:override": ["SUPER_ADMIN", "ADMIN", "SUPPORT"],
  "users:risk:read": ["SUPER_ADMIN", "ADMIN", "MODERATOR"],
  "users:risk:reset": ["SUPER_ADMIN", "ADMIN"],
  "features:read": ["SUPER_ADMIN", "ADMIN", "MODERATOR", "SUPPORT", "FINANCE", "AUDITOR"],
  "features:write": ["SUPER_ADMIN", "ADMIN"],
  "pricing:read": ["SUPER_ADMIN", "ADMIN", "FINANCE", "AUDITOR"],
  "pricing:write": ["SUPER_ADMIN", "ADMIN"],
  "payments:read": ["SUPER_ADMIN", "ADMIN", "FINANCE"],
  "payments:refund": ["SUPER_ADMIN", "FINANCE"],
  "system:write": ["SUPER_ADMIN", "ADMIN"],
  "staff:manage": ["SUPER_ADMIN"],
  "audit:read": ["SUPER_ADMIN", "AUDITOR"]
};

export function hasPermission(role: AdminRole, permission: string): boolean {
  return (PERMISSIONS[permission] ?? []).includes(role);
}

// ------------------------------------------------------------- passwords ---
function scryptAsync(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (error, derived) => (error ? reject(error) : resolve(derived)));
  });
}

export async function hashAdminPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = await scryptAsync(password, salt);
  return `${salt}:${hash.toString("hex")}`;
}

export async function verifyAdminPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = String(stored).split(":");
  if (!salt || !hash) return false;
  const candidate = await scryptAsync(password, salt);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}

// ----------------------------------------------------------------- staff ---
const globalAdmin = globalThis as unknown as {
  nextrandoAdmins?: Map<string, AdminUser>;
  nextrandoAudit?: AuditEntry[];
  nextrandoBootstrapHash?: Promise<string>;
};

function staffMap(): Map<string, AdminUser> {
  if (!globalAdmin.nextrandoAdmins) globalAdmin.nextrandoAdmins = new Map();
  return globalAdmin.nextrandoAdmins;
}

export async function findAdminByEmail(email: string): Promise<AdminUser | null> {
  const normalized = email.trim().toLowerCase();
  const bootstrapEmail = (process.env.ADMIN_BOOTSTRAP_EMAIL || "").trim().toLowerCase();
  const bootstrapPassword = process.env.ADMIN_BOOTSTRAP_PASSWORD || "";
  const devFallback = process.env.NODE_ENV !== "production" && !bootstrapEmail;
  const effectiveEmail = bootstrapEmail || (devFallback ? "admin@vibebridge.local" : "");
  const effectivePassword = bootstrapPassword || (devFallback ? "admin-dev-password" : "");
  if (effectiveEmail && normalized === effectiveEmail && effectivePassword) {
    if (!globalAdmin.nextrandoBootstrapHash) {
      globalAdmin.nextrandoBootstrapHash = hashAdminPassword(effectivePassword);
    }
    return {
      id: "admin_bootstrap",
      email: effectiveEmail,
      role: "SUPER_ADMIN",
      passwordHash: await globalAdmin.nextrandoBootstrapHash
    };
  }
  const memory = staffMap().get(normalized);
  if (memory) return memory;
  try {
    const store = getStore() as unknown as Record<string, unknown>;
    const getter = store.getAdminUserByEmail ?? store.findAdminByEmail;
    if (typeof getter === "function") {
      const row = (await (getter as (e: string) => Promise<AdminUser | null>).call(store, normalized)) as AdminUser | null;
      if (row) return row;
    }
  } catch {
    // fall through to null
  }
  return null;
}

export async function createStaff(input: { email: string; password: string; role: AdminRole }): Promise<AdminUser> {
  const user: AdminUser = {
    id: newId("admin"),
    email: input.email.trim().toLowerCase(),
    role: input.role,
    passwordHash: await hashAdminPassword(input.password)
  };
  staffMap().set(user.email, user);
  try {
    const store = getStore() as unknown as Record<string, unknown>;
    const creator = store.createAdminUser;
    if (typeof creator === "function") await (creator as (u: AdminUser) => Promise<unknown>).call(store, user);
  } catch {
    // memory copy remains
  }
  return user;
}

// --------------------------------------------------------------- sessions --
function adminSecret(): string {
  const base = process.env.ADMIN_SESSION_SECRET || process.env.SESSION_SECRET || "nextrando-dev-secret-change-in-production";
  // Domain-separated derivation: user tokens can never validate as admin.
  return crypto.createHmac("sha256", base).update("vibebridge-admin-session-v1").digest("hex");
}

export function signAdminToken(admin: AdminSession, ttlSeconds = 8 * 60 * 60): string {
  const payload = { ...admin, exp: Math.floor(Date.now() / 1000) + ttlSeconds };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto.createHmac("sha256", adminSecret()).update(encoded).digest("base64url");
  return `${encoded}.${signature}`;
}

export function verifyAdminToken(token: string | undefined | null): AdminSession | null {
  if (!token) return null;
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return null;
  const expected = crypto.createHmac("sha256", adminSecret()).update(encoded).digest("base64url");
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as AdminSession & { exp: number };
    if (!payload.id || !payload.role || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return { id: payload.id, email: payload.email, role: payload.role };
  } catch {
    return null;
  }
}

export function adminCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "strict" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 8 * 60 * 60
  };
}

/** Resolve the admin session for an API route; null = treat as non-staff (404). */
export async function adminFromRequest(): Promise<AdminSession | null> {
  const headerStore = await headers();
  const auth = headerStore.get("authorization");
  let token: string | undefined;
  if (auth?.startsWith("Bearer ")) token = auth.slice(7);
  if (!token) {
    const cookieStore = await cookies();
    token = cookieStore.get(ADMIN_COOKIE)?.value;
  }
  return verifyAdminToken(token);
}

/** CSRF guard for admin mutations: Origin (when present) must match Host. */
export async function adminCsrfOk(request: Request): Promise<boolean> {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
}

// ------------------------------------------------------------------ audit --
export interface AuditEntry {
  id: string;
  adminId: string;
  adminEmail: string;
  role: AdminRole;
  action: string;
  target: string;
  detail: string;
  reason: string;
  createdAt: string;
}

function auditList(): AuditEntry[] {
  if (!globalAdmin.nextrandoAudit) globalAdmin.nextrandoAudit = [];
  return globalAdmin.nextrandoAudit;
}

/** Append-only audit writer. Called for EVERY admin action incl. views. */
export async function writeAudit(
  admin: AdminSession,
  action: string,
  target = "",
  detail = "",
  reason = ""
): Promise<AuditEntry> {
  const entry: AuditEntry = {
    id: newId("audit"),
    adminId: admin.id,
    adminEmail: admin.email,
    role: admin.role,
    action,
    target,
    detail: detail.slice(0, 1000),
    reason: reason.slice(0, 500),
    createdAt: new Date().toISOString()
  };
  auditList().push(entry);
  try {
    const store = getStore() as unknown as Record<string, unknown>;
    const writer = store.appendAuditLog ?? store.writeAuditLog ?? store.createAuditLog;
    if (typeof writer === "function") await (writer as (e: AuditEntry) => Promise<unknown>).call(store, entry);
  } catch {
    // In-memory audit remains; persistence failure must not block moderation.
  }
  return entry;
}

export async function listAudit(limit = 200): Promise<AuditEntry[]> {
  try {
    const store = getStore() as unknown as Record<string, unknown>;
    const reader = store.listAuditLogs ?? store.listAuditLog;
    if (typeof reader === "function") {
      const rows = (await (reader as (n: number) => Promise<AuditEntry[]>).call(store, limit)) as AuditEntry[];
      if (Array.isArray(rows) && rows.length > 0) return rows;
    }
  } catch {
    // fall through to memory
  }
  return [...auditList()].slice(-limit).reverse();
}

// ------------------------------------------------------- route helpers -----
import { NextResponse } from "next/server";

/** Gate an admin route: 404 for non-staff (no existence leak), 403 for
 *  authenticated staff lacking the permission, CSRF check on mutations. */
export async function requireAdmin(
  request: Request,
  permission: string
): Promise<{ admin: AdminSession } | { response: NextResponse }> {
  const admin = await adminFromRequest();
  if (!admin) return { response: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  if (!hasPermission(admin.role, permission)) {
    return { response: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  if (request.method !== "GET" && !(await adminCsrfOk(request))) {
    return { response: NextResponse.json({ error: "Bad origin" }, { status: 403 }) };
  }
  return { admin };
}

export interface LiveRoomView {
  roomId: string;
  kind: string;
  actorIds: string[];
  aliases: string[];
  startedAt: string;
  messageCount: number;
  mediaCount: number;
  callActive: boolean;
  conversationId?: string;
  messages?: Array<Record<string, unknown>>;
}

/** Read the socket server's live registry (Backend A publishes it on
 *  globalThis). Defensive about shape; empty when absent (e.g. API-only). */
export function liveRooms(): LiveRoomView[] {
  const registry = (globalThis as Record<string, unknown>).nextrandoLive as
    | { rooms?: unknown; metrics?: unknown }
    | undefined;
  const raw = registry?.rooms;
  const list: Array<Record<string, unknown>> = Array.isArray(raw)
    ? (raw as Array<Record<string, unknown>>)
    : raw instanceof Map
      ? [...raw.values()] as Array<Record<string, unknown>>
      : raw && typeof raw === "object"
        ? Object.values(raw as Record<string, Record<string, unknown>>)
        : [];
  return list.map((room) => ({
    roomId: String(room.id ?? room.roomId ?? ""),
    kind: String(room.kind ?? "stranger"),
    actorIds: Array.isArray(room.actorIds) ? room.actorIds.map(String) : [],
    aliases: Array.isArray(room.aliases) ? room.aliases.map(String) : [],
    startedAt: String(room.startedAt ?? room.createdAt ?? new Date().toISOString()),
    messageCount: Number(room.messageCount ?? 0),
    mediaCount: Number(room.mediaCount ?? 0),
    callActive: Boolean(room.callActive ?? room.inCall),
    conversationId: room.conversationId ? String(room.conversationId) : undefined,
    messages: Array.isArray(room.messages) ? (room.messages as Array<Record<string, unknown>>) : Array.isArray(room.recentMessages) ? (room.recentMessages as Array<Record<string, unknown>>) : undefined
  })).filter((room) => room.roomId);
}

export function liveMetrics(): Record<string, unknown> {
  const registry = (globalThis as Record<string, unknown>).nextrandoLive as
    | { metrics?: Record<string, unknown>; onlineCount?: () => number; queueLength?: () => number; matchesTotal?: () => number; messagesTotal?: () => number }
    | undefined;
  if (!registry) return {};
  return {
    ...(registry.metrics ?? {}),
    online: registry.onlineCount?.() ?? 0,
    queueLength: registry.queueLength?.() ?? 0,
    matchesTotal: registry.matchesTotal?.() ?? 0,
    messagesTotal: registry.messagesTotal?.() ?? 0
  };
}

// -------------------------------------------------------- system config ----
export interface SystemConfig {
  maintenanceMode: boolean;
  queuePaused: boolean;
  announcement: string;
  bannedWords: string[];
  /** AI companions fill the queue until real traffic arrives; off = no new bot matches. */
  botsEnabled: boolean;
  botsFillDelayMs: number;
  /** Read-only: number of AI companion personas available. */
  botCount: number;
  /** Visibility Boost kill-switch + Pro daily allowance. */
  boostEnabled: boolean;
  boostProDaily: number;
}

const globalSystem = globalThis as unknown as { nextrandoSystemConfig?: SystemConfig };

export async function getSystemConfig(): Promise<SystemConfig> {
  if (!globalSystem.nextrandoSystemConfig) {
    const botEnv = envBotConfig();
    globalSystem.nextrandoSystemConfig = {
      maintenanceMode: false, queuePaused: false, announcement: "", bannedWords: [],
      botsEnabled: botEnv.enabled, botsFillDelayMs: botEnv.fillDelayMs, botCount: BOT_PERSONAS.length, boostEnabled: true, boostProDaily: 3
    };
  }
  try {
    const store = getStore() as unknown as Record<string, unknown>;
    const getter = store.getSystemConfig;
    if (typeof getter === "function") {
      const row = (await (getter as (key: string) => Promise<Partial<SystemConfig> | null>).call(store, "system")) as Partial<SystemConfig> | null;
      if (row) globalSystem.nextrandoSystemConfig = { ...globalSystem.nextrandoSystemConfig, ...row };
    }
  } catch { /* memory config stands */ }
  globalSystem.nextrandoSystemConfig.botCount = BOT_PERSONAS.length;
  if (typeof globalSystem.nextrandoSystemConfig.boostEnabled !== "boolean") globalSystem.nextrandoSystemConfig.boostEnabled = true;
  if (typeof globalSystem.nextrandoSystemConfig.boostProDaily !== "number") globalSystem.nextrandoSystemConfig.boostProDaily = 3;
  return globalSystem.nextrandoSystemConfig;
}

export async function setSystemConfig(update: Partial<SystemConfig>): Promise<SystemConfig> {
  const current = await getSystemConfig();
  const next: SystemConfig = {
    maintenanceMode: typeof update.maintenanceMode === "boolean" ? update.maintenanceMode : current.maintenanceMode,
    queuePaused: typeof update.queuePaused === "boolean" ? update.queuePaused : current.queuePaused,
    announcement: typeof update.announcement === "string" ? update.announcement.slice(0, 500) : current.announcement,
    bannedWords: Array.isArray(update.bannedWords)
      ? update.bannedWords.map((w) => String(w).trim().toLowerCase()).filter(Boolean).slice(0, 500)
      : current.bannedWords,
    botsEnabled: typeof update.botsEnabled === "boolean" ? update.botsEnabled : current.botsEnabled,
    botsFillDelayMs: typeof update.botsFillDelayMs === "number" && Number.isFinite(update.botsFillDelayMs)
      ? Math.max(0, Math.min(120000, Math.round(update.botsFillDelayMs))) : current.botsFillDelayMs,
    botCount: BOT_PERSONAS.length,
    boostEnabled: typeof update.boostEnabled === "boolean" ? update.boostEnabled : current.boostEnabled ?? true,
    boostProDaily: typeof update.boostProDaily === "number" && Number.isFinite(update.boostProDaily)
      ? Math.max(0, Math.min(20, Math.round(update.boostProDaily))) : current.boostProDaily ?? 3
  };
  globalSystem.nextrandoSystemConfig = next;
  try {
    const store = getStore() as unknown as Record<string, unknown>;
    const setter = store.setSystemConfig;
    if (typeof setter === "function") await (setter as (key: string, c: SystemConfig, by: string) => Promise<unknown>).call(store, "system", next, "admin");
  } catch { /* memory applies */ }
  return next;
}
