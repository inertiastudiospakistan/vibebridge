import type { Filters, Profile, QueueMode, Tier } from "./types";

export interface QueueEntry {
  actorId: string;
  socketId: string;
  profile: Profile;
  filters: Filters;
  tier: Tier;
  joinedAt: number;
  blockedActorIds: Set<string>;
  mode?: QueueMode;
  /** Free-tier gender-filter trial entry; consumed on actual match. */
  genderTrial?: boolean;
  locationTrial?: boolean;
  /** Visibility Boost active at queue time (server-set, never client-claimed). */
  boosted?: boolean;
}

/**
 * Smart-widen stages based on how long an entry has waited:
 * 0 = exact filters, 1 = drop city, 2 = drop country + widen age by 10,
 * 3 = any adult (gender preference still honoured unless stage 3 + smartWiden).
 * Without smartWiden the stage never advances.
 */
export function widenStage(entry: Pick<QueueEntry, "joinedAt" | "filters">, now = Date.now()): 0 | 1 | 2 | 3 {
  if (!entry.filters.smartWiden) return 0;
  const waitedMs = now - entry.joinedAt;
  if (waitedMs >= 30000) return 3;
  if (waitedMs >= 18000) return 2;
  if (waitedMs >= 8000) return 1;
  return 0;
}

function accepts(seeker: QueueEntry, candidate: QueueEntry, now: number): boolean {
  const stage = widenStage(seeker, now);
  const f = seeker.filters;
  const p = candidate.profile;
  if (p.age < 18) return false;
  const ageSlack = stage >= 2 ? 10 : 0;
  if (p.age < f.minAge - ageSlack || p.age > f.maxAge + ageSlack) {
    if (stage < 3) return false;
  }
  if (f.gender !== "ANY" && p.gender !== "ANY" && p.gender !== f.gender) {
    if (stage < 3) return false;
  }
  if (stage === 0 && f.city && p.city.toLowerCase() !== f.city.toLowerCase()) return false;
  if (stage <= 1 && f.country && p.country.toLowerCase() !== f.country.toLowerCase()) return false;
  return true;
}

export function isCompatible(a: QueueEntry, b: QueueEntry, now = Date.now()): boolean {
  if (a.actorId === b.actorId) return false;
  if (a.blockedActorIds.has(b.actorId) || b.blockedActorIds.has(a.actorId)) return false;
  return accepts(a, b, now) && accepts(b, a, now);
}

/** Higher is better. Pro priority + filter precision + wait time. */
export function matchScore(seeker: QueueEntry, candidate: QueueEntry, now = Date.now()): number {
  let score = 0;
  if (candidate.boosted) score += 60; // Boost: matched first, still filter/block-bound
  if (candidate.tier === "PRO") score += 25;
  if (seeker.tier === "PRO") score += 10;
  if (seeker.filters.country && candidate.profile.country.toLowerCase() === seeker.filters.country.toLowerCase()) score += 20;
  if (seeker.filters.city && candidate.profile.city.toLowerCase() === seeker.filters.city.toLowerCase()) score += 20;
  if (seeker.filters.gender !== "ANY" && candidate.profile.gender === seeker.filters.gender) score += 10;
  score += Math.min(30, Math.floor((now - candidate.joinedAt) / 1000));
  return score;
}

/**
 * Find the best partner for `seeker` in `queue`. Pro seekers are served
 * first by the caller sorting the queue; here we pick their best match.
 */
export function findMatch(queue: QueueEntry[], seeker: QueueEntry, now = Date.now()): QueueEntry | null {
  let best: QueueEntry | null = null;
  let bestScore = -Infinity;
  for (const candidate of queue) {
    if (candidate.actorId === seeker.actorId) continue;
    if (!isCompatible(seeker, candidate, now)) continue;
    const score = matchScore(seeker, candidate, now);
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  return best;
}

/** Order seekers: Boosted first, then Pro, then longest-waiting. */
export function orderSeekers(queue: QueueEntry[]): QueueEntry[] {
  return [...queue].sort((a, b) => {
    const boostDiff = (b.boosted ? 1 : 0) - (a.boosted ? 1 : 0);
    if (boostDiff !== 0) return boostDiff;
    const tierDiff = (b.tier === "PRO" ? 1 : 0) - (a.tier === "PRO" ? 1 : 0);
    if (tierDiff !== 0) return tierDiff;
    return a.joinedAt - b.joinedAt;
  });
}
