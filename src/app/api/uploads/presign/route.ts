import { NextResponse } from "next/server";
import { actorFromRequest } from "@/lib/auth";
import { newId } from "@/lib/tokens";
import { validateAttachment } from "@/lib/uploads";
import { rateLimit } from "@/lib/rateLimit";
import { getStore } from "@/lib/store";

/**
 * POST { contentType, size } -> { uploadUrl, imageUrl, mode }
 * S3/R2 mode: presigned PUT URL. Local dev mode: PUT to /api/uploads/local.
 */
export async function POST(request: Request) {
  const actor = await actorFromRequest();
  if (!actor) return NextResponse.json({ error: "No session" }, { status: 401 });
  const limit = await rateLimit(`upload:actor:${actor.id}`, 60, 600);
  if (!limit.allowed) return NextResponse.json({ error: "Too many uploads. Try again later." }, { status: 429 });
  const body = (await request.json().catch(() => ({}))) as { contentType?: string; size?: number; fileName?: string; durationMs?: number };
  const contentType = String(body.contentType ?? "");
  const size = Number(body.size ?? 0);
  const validation = validateAttachment({ contentType, size, tier: actor.tier });
  if (!validation.ok) return NextResponse.json({ error: validation.error }, { status: 400 });

  const filename = `${newId(validation.kind === "image" ? "img" : validation.kind === "voice" ? "voice" : "file")}.${validation.extension}`;
  const bucket = process.env.S3_BUCKET;
  if (bucket && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY) {
    const { S3Client, PutObjectCommand } = await import("@aws-sdk/client-s3");
    const { getSignedUrl } = await import("@aws-sdk/s3-request-presigner");
    const client = new S3Client({
      region: process.env.S3_REGION || "auto",
      endpoint: process.env.S3_ENDPOINT || undefined,
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID,
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY
      }
    });
    const key = `uploads/${actor.id}/${filename}`;
    const uploadUrl = await getSignedUrl(
      client,
      new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType, ContentLength: size }),
      { expiresIn: 300 }
    );
    const publicBase = (process.env.S3_PUBLIC_BASE_URL || "").replace(/\/$/, "");
    const imageUrl = publicBase ? `${publicBase}/${key}` : `https://${bucket}.s3.${process.env.S3_REGION || "us-east-1"}.amazonaws.com/${key}`;
    const attachment = await getStore().createAttachment({
      ownerActorId: actor.id, kind: validation.kind ?? "image", url: imageUrl,
      mimeType: contentType, sizeBytes: size, fileName: body.fileName, durationMs: body.durationMs
    });
    return NextResponse.json({ uploadUrl, imageUrl, mode: "s3", attachment });
  }

  if (process.env.NODE_ENV === "production" && process.env.ALLOW_LOCAL_MODE !== "true") {
    return NextResponse.json({ error: "Uploads are not configured." }, { status: 503 });
  }
  // Local dev fallback (clearly noted): file lands in /public/uploads.
  const attachment = await getStore().createAttachment({
    ownerActorId: actor.id, kind: validation.kind ?? "image", url: `/uploads/${filename}`,
    mimeType: contentType, sizeBytes: size, fileName: body.fileName, durationMs: body.durationMs
  });
  return NextResponse.json({
    uploadUrl: `/api/uploads/local?filename=${encodeURIComponent(filename)}`,
    imageUrl: `/uploads/${filename}`,
    mode: "local",
    attachment
  });
}
