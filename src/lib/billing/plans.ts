import { getStore } from "../store";

// Price book. Pakistan: prepaid passes (JazzCash/Easypaisa/Raast are push
// payments, no mass-market auto-renew — docs/11). International: USD plans.
// Admin edits amounts live via /api/admin/pricing; purchases snapshot price.

export interface PricePlan {
  id: string;
  name: string;
  currency: "PKR" | "USD";
  amountMinor: number; // paisa / cents
  days: number;
  kind: "pass" | "subscription";
  region: "PK" | "INTL";
}

export const DEFAULT_PLANS: PricePlan[] = [
  { id: "pkr_7d", name: "Pro 7 days", currency: "PKR", amountMinor: 19900, days: 7, kind: "pass", region: "PK" },
  { id: "pkr_30d", name: "Pro 30 days", currency: "PKR", amountMinor: 39900, days: 30, kind: "pass", region: "PK" },
  { id: "pkr_90d", name: "Pro 90 days", currency: "PKR", amountMinor: 99900, days: 90, kind: "pass", region: "PK" },
  { id: "usd_monthly", name: "Pro monthly", currency: "USD", amountMinor: 699, days: 30, kind: "subscription", region: "INTL" },
  { id: "usd_yearly", name: "Pro yearly", currency: "USD", amountMinor: 4999, days: 365, kind: "subscription", region: "INTL" }
];

const globalPlans = globalThis as unknown as { vibebridgePlans?: PricePlan[] };

function memoryPlans(): PricePlan[] {
  if (!globalPlans.vibebridgePlans) globalPlans.vibebridgePlans = DEFAULT_PLANS.map((p) => ({ ...p }));
  return globalPlans.vibebridgePlans;
}

export async function listPlans(): Promise<PricePlan[]> {
  try {
    const store = getStore() as unknown as Record<string, unknown>;
    const getter = store.listPricePlans ?? store.getPricePlans;
    if (typeof getter === "function") {
      const rows = (await (getter as () => Promise<PricePlan[]>).call(store)) as PricePlan[];
      if (Array.isArray(rows) && rows.length > 0) return rows;
    }
  } catch {
    // memory/defaults below
  }
  return memoryPlans().map((p) => ({ ...p }));
}

export async function getPlan(planId: string): Promise<PricePlan | null> {
  const plans = await listPlans();
  return plans.find((p) => p.id === planId) ?? null;
}

export async function updatePlans(updates: Array<Partial<PricePlan> & { id: string }>): Promise<PricePlan[]> {
  const plans = memoryPlans();
  for (const update of updates) {
    const plan = plans.find((p) => p.id === update.id);
    if (!plan) continue;
    if (typeof update.amountMinor === "number" && update.amountMinor > 0) plan.amountMinor = Math.round(update.amountMinor);
    if (typeof update.days === "number" && update.days > 0) plan.days = Math.round(update.days);
    if (typeof update.name === "string" && update.name.trim()) plan.name = update.name.trim().slice(0, 64);
  }
  try {
    const store = getStore() as unknown as Record<string, unknown>;
    const setter = store.upsertPricePlans ?? store.savePricePlans;
    if (typeof setter === "function") await (setter as (p: PricePlan[]) => Promise<unknown>).call(store, plans);
  } catch {
    // memory copy applies
  }
  return listPlans();
}

export function formatPrice(plan: PricePlan): string {
  const major = plan.amountMinor / 100;
  return plan.currency === "PKR" ? `Rs ${major.toLocaleString("en-PK")}` : `$${major.toFixed(2)}`;
}
