import crypto from "crypto";

export interface TokenPayload {
  sub: string; // actorId — never embed email/PII in the token
  kind: "anon" | "user" | "admin";
  role?: string;
  exp: number;
}

function secret(): string {
  const value = process.env.SESSION_SECRET;
  if (value && value.length >= 32) return value;
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_LOCAL_MODE !== "true") {
    throw new Error("SESSION_SECRET must be set to a random string of at least 32 characters in production");
  }
  return value || "vibebridge-dev-only-secret-not-for-production-use";
}

function base64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

export function signToken(payload: Omit<TokenPayload, "exp">, ttlSeconds = 60 * 60 * 24 * 30): string {
  const body: TokenPayload = { ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeconds };
  const encoded = base64url(JSON.stringify(body));
  const signature = crypto.createHmac("sha256", secret()).update(encoded).digest("base64url");
  return `${encoded}.${signature}`;
}

export function verifyToken(token: string | undefined | null): TokenPayload | null {
  if (!token || typeof token !== "string") return null;
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return null;
  const expected = crypto.createHmac("sha256", secret()).update(encoded).digest("base64url");
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as TokenPayload;
    if (!payload.sub || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

const scryptAsync = (password: string, salt: string, keylen: number) =>
  new Promise<Buffer>((resolve, reject) =>
    crypto.scrypt(password, salt, keylen, (err, derived) => (err ? reject(err) : resolve(derived)))
  );

/** Async scrypt — never block the event loop hashing passwords. */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = await scryptAsync(password, salt, 64);
  return `${salt}:${hash.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = String(stored).split(":");
  if (!salt || !hash) return false;
  const candidate = await scryptAsync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(12).toString("base64url")}`;
}

export function randomAlias(): string {
  const adjectives = ["Calm", "Bright", "Swift", "Quiet", "Bold", "Gentle", "Cosmic", "Amber", "Velvet", "North"];
  const nouns = ["Fox", "Wave", "Comet", "Harbor", "Falcon", "Willow", "Echo", "Summit", "Lantern", "Drift"];
  const pick = (list: string[]) => list[Math.floor(Math.random() * list.length)];
  return `${pick(adjectives)}${pick(nouns)}${Math.floor(10 + Math.random() * 90)}`;
}
