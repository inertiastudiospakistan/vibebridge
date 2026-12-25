import type { Filters, Profile, PublicPartner, StealthSettings, Tier } from "./types";
import { DEFAULT_STEALTH, sanitizeStealth } from "./types";

/**
 * Monetisation entitlements — Invisibility (Stealth) + gender-filter pricing.
 * Rules (finance + UX, war-room 03):
 * - Own gender selection is ALWAYS free. Filtering matches BY gender is Pro,
 *   with 1 free gender-filtered match/day so activation is never blocked.
 * - Age filter stays free (quality/safety). Location filtering (country or
 *   city) is Pro with its OWN 1 free match/day trial — separate from the
 *   gender trial (friendlier: trying one never burns the other).
 *   Own location sharing stays free; hiding it is Stealth Pro.
 * - Stealth is Pro-only and server-enforced: free payloads are ignored here,
 *   never merely hidden in the UI.
 * - Safety (block/report/skip/blur) is never paywalled; no paid unban,
 *   no "see who skipped you".
 */
export const FREE_GENDER_MATCHES_PER_DAY = 1;
export const FREE_LOCATION_MATCHES_PER_DAY = 1;

export function effectiveStealth(profile: Profile | undefined, tier: Tier): StealthSettings {
  if (tier !== "PRO") return { ...DEFAULT_STEALTH };
  return sanitizeStealth(profile?.stealth);
}

export interface FilterEntitlement {
  filters: Filters;
  /** True when this queue entry may use its gender filter via the free trial. */
  genderTrial: boolean;
  genderTrialRemaining: number;
  locationTrial: boolean;
  locationTrialRemaining: number;
  notices: string[];
}

export function applyFilterEntitlements(
  input: Filters, tier: Tier, genderTrialUsedToday: number, locationTrialUsedToday = 0
): FilterEntitlement {
  const filters = { ...input };
  const notices: string[] = [];
  let genderTrial = false;
  let locationTrial = false;
  const remaining = Math.max(0, FREE_GENDER_MATCHES_PER_DAY - genderTrialUsedToday);
  const locRemaining = Math.max(0, FREE_LOCATION_MATCHES_PER_DAY - locationTrialUsedToday);
  if (tier !== "PRO") {
    if (filters.gender !== "ANY") {
      if (remaining > 0) {
        genderTrial = true;
        notices.push("Using your 1 free gender-filtered match today — Pro makes it unlimited.");
      } else {
        filters.gender = "ANY";
        notices.push("Free gender-filtered match used today — matched with anyone. Pro unlocks unlimited gender filtering.");
      }
    }
    if (filters.country || filters.city) {
      if (locRemaining > 0) {
        locationTrial = true;
        notices.push("Using your 1 free location-filtered match today — Pro makes it unlimited.");
      } else {
        filters.country = "";
        filters.city = "";
        notices.push("Free location-filtered match used today — matched anywhere. Pro unlocks unlimited location filtering.");
      }
    }
  }
  return { filters, genderTrial, genderTrialRemaining: remaining,
    locationTrial, locationTrialRemaining: locRemaining, notices };
}

/** Apply a partner's stealth settings to what others may see. Server-side. */
export function stealthPartnerView(
  base: PublicPartner, stealth: StealthSettings
): PublicPartner {
  const view = { ...base };
  if (stealth.hideOnline) { view.online = false; view.presenceLabel = "recently"; }
  if (stealth.hideLocation) { view.country = ""; view.city = "Somewhere"; }
  if (stealth.hideMood) { delete view.mood; }
  return view;
}

export function stealthFriendView<T extends { country: string; city: string; online: boolean; presenceLabel?: string }>(
  base: T, stealth: StealthSettings
): T {
  const view = { ...base };
  if (stealth.hideOnline) { view.online = false; view.presenceLabel = "recently"; }
  if (stealth.hideLocation) { view.country = ""; view.city = "Somewhere"; }
  return view;
}

/** Ghost browse = quiet entrance + no typing/read signals in group rooms.
 *  The member still appears in the members list/count — honest presence,
 *  no fake-empty rooms. */
export function isQuietEntrance(stealth: StealthSettings): boolean {
  return stealth.invisibleEntrance || stealth.ghostBrowse;
}
export function hidesTyping(stealth: StealthSettings): boolean {
  return stealth.hideTyping || stealth.ghostBrowse;
}
export function hidesRead(stealth: StealthSettings): boolean {
  return stealth.hideReadReceipts || stealth.ghostBrowse;
}
