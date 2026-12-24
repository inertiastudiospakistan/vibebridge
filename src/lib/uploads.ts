import type { Tier } from "./types";

export const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp"
};

export function maxUploadBytes(tier: Tier): number {
  return tier === "PRO" ? 15 * 1024 * 1024 : 5 * 1024 * 1024;
}

export interface UploadValidation {
  ok: boolean;
  error?: string;
  extension?: string;
}

export function validateUpload(input: { contentType: string; size: number; tier: Tier }): UploadValidation {
  const extension = ALLOWED_IMAGE_TYPES[input.contentType];
  if (!extension) return { ok: false, error: "Only JPEG, PNG or WebP images are allowed." };
  if (!Number.isFinite(input.size) || input.size <= 0) return { ok: false, error: "File is empty." };
  if (input.size > maxUploadBytes(input.tier)) {
    return { ok: false, error: `Image is too large. Limit is ${input.tier === "PRO" ? "15MB" : "5MB"} on your plan.` };
  }
  return { ok: true, extension };
}

/**
 * Only server-issued upload URLs are accepted in chat — never arbitrary
 * client-supplied http(s) URLs (tracking pixels / IP harvesting / hotlinked
 * unscanned content). Own CDN origin may be allowlisted via S3_PUBLIC_BASE_URL.
 */
export function isSafeImageUrl(url: string): boolean {
  if (typeof url !== "string" || url.length > 2048) return false;
  if (url.startsWith("/uploads/")) return /^\/uploads\/[A-Za-z0-9._-]+$/.test(url);
  const base = (process.env.S3_PUBLIC_BASE_URL || "").replace(/\/$/, "");
  if (base && url.startsWith(`${base}/uploads/`)) return true;
  const bucket = process.env.S3_BUCKET;
  if (bucket) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === "https:" && parsed.hostname.startsWith(`${bucket}.s3`) && parsed.pathname.startsWith("/uploads/")) return true;
    } catch { return false; }
  }
  return false;
}

export const ALLOWED_ATTACHMENT_TYPES: Record<string, { kind: "image" | "voice" | "file"; extension: string }> = {
  "image/jpeg": { kind: "image", extension: "jpg" },
  "image/png": { kind: "image", extension: "png" },
  "image/webp": { kind: "image", extension: "webp" },
  "audio/webm": { kind: "voice", extension: "webm" },
  "audio/ogg": { kind: "voice", extension: "ogg" },
  "audio/mp4": { kind: "voice", extension: "m4a" },
  "audio/mpeg": { kind: "voice", extension: "mp3" },
  "application/pdf": { kind: "file", extension: "pdf" },
  "text/plain": { kind: "file", extension: "txt" },
  "application/zip": { kind: "file", extension: "zip" },
  "application/msword": { kind: "file", extension: "doc" },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": { kind: "file", extension: "docx" }
};

/** Magic-byte sniffing — Content-Type headers are never trusted. */
export function sniffContentType(buffer: Buffer): string | null {
  if (buffer.length < 4) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  if (buffer.subarray(0, 4).toString("ascii") === "%PDF") return "application/pdf";
  if (buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04) return "application/zip";
  if (buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return "audio/webm";
  if (buffer.subarray(0, 4).toString("ascii") === "OggS") return "audio/ogg";
  if (buffer.subarray(4, 8).toString("ascii") === "ftyp") return "audio/mp4";
  if (buffer.subarray(0, 3).toString("ascii") === "ID3" || (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)) return "audio/mpeg";
  return null;
}

export function validateAttachment(input: { contentType: string; size: number; tier: Tier }): UploadValidation & { kind?: "image" | "voice" | "file" } {
  const spec = ALLOWED_ATTACHMENT_TYPES[input.contentType];
  if (!spec) return { ok: false, error: "That file type is not allowed." };
  if (!Number.isFinite(input.size) || input.size <= 0) return { ok: false, error: "File is empty." };
  if (input.size > maxUploadBytes(input.tier)) {
    return { ok: false, error: `File is too large. Limit is ${input.tier === "PRO" ? "15MB" : "5MB"} on your plan.` };
  }
  return { ok: true, extension: spec.extension, kind: spec.kind };
}
