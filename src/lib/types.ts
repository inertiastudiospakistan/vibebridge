export type Gender = "MALE" | "FEMALE" | "NON_BINARY" | "ANY";
export type Tier = "FREE" | "PRO";
export type MatchKind = "stranger" | "friend" | "group";
export type QueueMode = "any" | "solo" | "rooms";
export interface GroupInfo { id:string; name:string; topic:string; open:boolean; hostActorId:string; members: PublicPartner[]; saved?: boolean; }

export interface StealthSettings {
  hideOnline: boolean;
  hideTyping: boolean;
  hideReadReceipts: boolean;
  hideLocation: boolean;
  hideMood: boolean;
  invisibleEntrance: boolean;
  ghostBrowse: boolean;
}
export const DEFAULT_STEALTH: StealthSettings = {
  hideOnline: false, hideTyping: false, hideReadReceipts: false,
  hideLocation: false, hideMood: false, invisibleEntrance: false, ghostBrowse: false
};
export function sanitizeStealth(input: Partial<StealthSettings> | undefined | null): StealthSettings {
  const v = input ?? {};
  return {
    hideOnline: v.hideOnline === true, hideTyping: v.hideTyping === true,
    hideReadReceipts: v.hideReadReceipts === true, hideLocation: v.hideLocation === true,
    hideMood: v.hideMood === true, invisibleEntrance: v.invisibleEntrance === true,
    ghostBrowse: v.ghostBrowse === true
  };
}

export interface Profile {
  alias: string;
  age: number;
  gender: Gender;
  country: string;
  city: string;
  mood?: string;
  entrance?: string;
  /** Pro Invisibility toggles; server ignores them for FREE tier. */
  stealth?: StealthSettings;
}

export interface Filters {
  minAge: number;
  maxAge: number;
  gender: Gender;
  country: string;
  city: string;
  smartWiden: boolean;
}

export interface PublicPartner {
  actorId: string;
  alias: string;
  age: number;
  gender: Gender;
  country: string;
  city: string;
  tier: Tier;
  online: boolean;
  /** True for disclosed AI companions — UI must show the AI badge. */
  isBot?: boolean;
  mood?: string;
  karma?: number;
  /** "recently" when the partner hides online status (Stealth). */
  presenceLabel?: string;
  /** Visibility Boost active (humans only, never bots/stealth). */
  boosted?: boolean;
}

export type MessageType = "text" | "image" | "voice" | "file" | "location" | "system" | "sticker" | "gif" | "poll" | "game" | "sound" | "prompt";

export interface Attachment {
  id: string;
  kind: "image" | "voice" | "file";
  url: string;
  mimeType: string;
  sizeBytes: number;
  fileName?: string;
  durationMs?: number;
}

export interface MessageReaction {
  emoji: string;
  count: number;
  actorIds: string[];
}

export interface ReplyQuote {
  messageId: string;
  senderActorId: string;
  snippet: string;
  deleted: boolean;
}

export interface ChatMessage {
  id: string;
  clientMsgId?: string;
  roomId: string;
  conversationId: string;
  senderActorId: string;
  type: MessageType;
  text: string | null;
  imageUrl: string | null;
  attachment?: Attachment | null;
  location?: { lat: number; lng: number; label?: string } | null;
  replyTo?: ReplyQuote | null;
  payload?: Record<string, unknown> | null;
  effect?: string | null;
  senderAlias?: string;
  forwarded?: boolean;
  editedAt?: string | null;
  deletedAt?: string | null;
  reactions?: MessageReaction[];
  starredByMe?: boolean;
  pinned?: boolean;
  createdAt: string;
  status: "sending" | "sent" | "delivered" | "read" | "failed";
}

export interface FriendSummary {
  actorId: string;
  alias: string;
  country: string;
  city: string;
  online: boolean;
  isBot?: boolean;
  presenceLabel?: string;
}

export interface FriendRequestSummary {
  id: string;
  fromActorId: string;
  fromAlias: string;
  toActorId: string;
  status: "PENDING" | "ACCEPTED" | "DECLINED";
  createdAt: string;
}

export const DEFAULT_PROFILE: Profile = {
  alias: "Guest",
  age: 21,
  gender: "ANY",
  country: "",
  city: ""
};

export const DEFAULT_FILTERS: Filters = {
  minAge: 18,
  maxAge: 80,
  gender: "ANY",
  country: "",
  city: "",
  smartWiden: true
};

// Country options for profile/filters. "" renders as "Anywhere" (the global
// default); every country is one equal option among many.
export const COUNTRIES = [
  "", "Argentina", "Australia", "Bangladesh", "Brazil", "Canada", "Chile", "China",
  "Colombia", "Czechia", "Denmark", "Egypt", "Finland", "France", "Germany", "Ghana",
  "Greece", "India", "Indonesia", "Ireland", "Italy", "Japan", "Kenya", "Malaysia",
  "Mexico", "Morocco", "Nepal", "Netherlands", "New Zealand", "Nigeria", "Norway",
  "Pakistan", "Philippines", "Poland", "Portugal", "Qatar", "Romania", "Saudi Arabia",
  "Singapore", "South Africa", "South Korea", "Spain", "Sri Lanka", "Sweden",
  "Switzerland", "Thailand", "Turkey", "United Arab Emirates", "United Kingdom",
  "United States", "Vietnam"
];

export function clampAge(age: unknown): number {
  const n = typeof age === "number" ? age : Number(age);
  if (!Number.isFinite(n)) return 21;
  return Math.min(99, Math.max(18, Math.round(n)));
}

export function sanitizeProfile(input: Partial<Profile> | undefined | null, fallbackAlias = "Guest"): Profile {
  const p = input ?? {};
  const genders: Gender[] = ["MALE", "FEMALE", "NON_BINARY", "ANY"];
  return {
    alias: String(p.alias ?? fallbackAlias).trim().slice(0, 32) || fallbackAlias,
    age: clampAge(p.age ?? 21),
    gender: genders.includes(p.gender as Gender) ? (p.gender as Gender) : "ANY",
    country: String(p.country ?? "").trim().slice(0, 64),
    city: String(p.city ?? "").trim().slice(0, 64),
    mood: String(p.mood ?? "").trim().slice(0, 40) || undefined,
    entrance: ["confetti","door","ninja","none"].includes(String(p.entrance)) ? String(p.entrance) : undefined,
    stealth: sanitizeStealth(p.stealth)
  };
}

export function sanitizeFilters(input: Partial<Filters> | undefined | null): Filters {
  const f = input ?? {};
  const genders: Gender[] = ["MALE", "FEMALE", "NON_BINARY", "ANY"];
  let minAge = clampAge(f.minAge ?? 18);
  let maxAge = Math.min(99, Math.max(18, Math.round(Number(f.maxAge ?? 80)) || 80));
  if (maxAge < minAge) [minAge, maxAge] = [maxAge, minAge];
  return {
    minAge,
    maxAge,
    gender: genders.includes(f.gender as Gender) ? (f.gender as Gender) : "ANY",
    country: String(f.country ?? "").trim().slice(0, 64),
    city: String(f.city ?? "").trim().slice(0, 64),
    smartWiden: f.smartWiden !== false
  };
}
