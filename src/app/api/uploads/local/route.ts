import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { actorFromRequest } from "@/lib/auth";
import { ALLOWED_ATTACHMENT_TYPES, maxUploadBytes, sniffContentType } from "@/lib/uploads";

/** Local-dev upload target for presigned flow when S3 env vars are absent. */
export async function PUT(request: Request) {
  const actor = await actorFromRequest();
  if (!actor) return NextResponse.json({ error: "No session" }, { status: 401 });
  const url = new URL(request.url);
  const filename = path.basename(url.searchParams.get("filename") ?? "");
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_LOCAL_MODE !== "true") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (!/^(img|voice|file)_[A-Za-z0-9_-]+\.(jpg|png|webp|webm|ogg|m4a|mp3|pdf|txt|zip|doc|docx)$/.test(filename)) {
    return NextResponse.json({ error: "Invalid filename." }, { status: 400 });
  }
  const contentType = request.headers.get("content-type") ?? "";
  if (!ALLOWED_ATTACHMENT_TYPES[contentType]) {
    return NextResponse.json({ error: "That file type is not allowed." }, { status: 400 });
  }
  const buffer = Buffer.from(await request.arrayBuffer());
  if (buffer.length === 0 || buffer.length > maxUploadBytes(actor.tier)) {
    return NextResponse.json({ error: "File size is not allowed on your plan." }, { status: 400 });
  }
  const sniffed = sniffContentType(buffer);
  const zipFamily = sniffed === "application/zip" && contentType.includes("openxmlformats");
  if (contentType !== "text/plain" && sniffed !== contentType && !zipFamily) {
    return NextResponse.json({ error: "File contents do not match its type." }, { status: 400 });
  }
  const directory = path.join(process.cwd(), "public", "uploads");
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, filename), buffer);
  return NextResponse.json({ ok: true, imageUrl: `/uploads/${filename}` });
}
