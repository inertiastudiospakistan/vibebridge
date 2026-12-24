import crypto from "crypto";

export interface IceServerConfig {
  urls: string | string[];
  username?: string;
  credential?: string;
}

/**
 * ICE servers with ephemeral coturn REST credentials:
 * username = "<expiryUnix>:<actorId>", credential = base64(HMAC-SHA1(secret, username)).
 * Set TURN_SECRET (coturn static-auth-secret) in production; static
 * TURN_USERNAME/TURN_CREDENTIAL only as a dev fallback.
 */
export function getIceServers(actorId = "guest", ttlSeconds = 3600): IceServerConfig[] {
  const servers: IceServerConfig[] = [];
  const stun = process.env.STUN_URL || "stun:stun.l.google.com:19302";
  if (stun) servers.push({ urls: stun.split(",").map((s) => s.trim()).filter(Boolean) });
  const turn = process.env.TURN_URL;
  if (turn) {
    const urls = turn.split(",").map((s) => s.trim()).filter(Boolean);
    const secret = process.env.TURN_SECRET;
    if (secret) {
      const expiry = Math.floor(Date.now() / 1000) + ttlSeconds;
      const username = `${expiry}:${actorId}`;
      const credential = crypto.createHmac("sha1", secret).update(username).digest("base64");
      servers.push({ urls, username, credential });
    } else if (process.env.NODE_ENV !== "production" || process.env.ALLOW_LOCAL_MODE === "true") {
      servers.push({
        urls,
        username: process.env.TURN_USERNAME || undefined,
        credential: process.env.TURN_CREDENTIAL || undefined
      });
    }
    // In production without TURN_SECRET we deliberately withhold TURN rather
    // than hand out static, abusable relay credentials.
  }
  return servers;
}
