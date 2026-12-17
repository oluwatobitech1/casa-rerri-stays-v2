import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "./config/server-env";
import { randomToken, sha256 } from "./security/crypto";
import { createHash } from "node:crypto";

/**
 * Image storage for property photos. Cloudinary when configured (required
 * on serverless hosts); otherwise local disk under public/uploads, which is
 * only suitable for local development or a single persistent server.
 */
const ALLOWED = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function sniff(buf: Buffer): string | null {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") return "image/webp";
  return null;
}

export async function storeImage(file: File, folder: string): Promise<string> {
  if (file.size > MAX_IMAGE_BYTES) throw new Error("Images must be 5 MB or smaller.");
  const buf = Buffer.from(await file.arrayBuffer());
  const type = sniff(buf);
  if (!type || !ALLOWED.has(type)) throw new Error("Upload a JPEG, PNG or WebP image.");
  const e = env();
  if (e.CLOUDINARY_CLOUD_NAME && e.CLOUDINARY_API_KEY && e.CLOUDINARY_API_SECRET) {
    const timestamp = Math.floor(Date.now() / 1000);
    const params = `folder=casa-rerri/${folder}&timestamp=${timestamp}`;
    const signature = createHash("sha1").update(params + e.CLOUDINARY_API_SECRET).digest("hex");
    const fd = new FormData();
    fd.append("file", new Blob([new Uint8Array(buf)], { type }));
    fd.append("api_key", e.CLOUDINARY_API_KEY);
    fd.append("timestamp", String(timestamp));
    fd.append("folder", `casa-rerri/${folder}`);
    fd.append("signature", signature);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${e.CLOUDINARY_CLOUD_NAME}/image/upload`, { method: "POST", body: fd, signal: AbortSignal.timeout(30_000) });
    const body = (await res.json()) as { secure_url?: string; error?: { message: string } };
    if (!res.ok || !body.secure_url) throw new Error(`Image upload failed: ${body.error?.message ?? res.status}`);
    return body.secure_url;
  }
  if (e.NEXT_PUBLIC_APP_ENV === "production") throw new Error("Image storage is not configured (set the CLOUDINARY_* variables).");
  const name = `${sha256(randomToken()).slice(0, 16)}.${ALLOWED.get(type)}`;
  const dir = path.join(process.cwd(), "public", "uploads", folder);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), buf);
  return `/uploads/${folder}/${name}`;
}
