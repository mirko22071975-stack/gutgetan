import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { env } from "../env";

/**
 * Geschützter Objektspeicher (lokales Dateisystem, außerhalb von /public).
 * Dateien sind nur über /api/media/[id] mit Anmeldung und Eigentümerprüfung abrufbar.
 * Für Produktion mit mehreren Servern: S3-kompatiblen Speicher (z. B. Supabase Storage, Cloudflare R2)
 * über dasselbe Interface anbinden (siehe docs/ARCHITEKTUR.md).
 * Originaldateien werden nie verändert.
 */
export interface StoredFile { storageKey: string; size: number; sha256: string }

export function storageRoot(): string {
  return path.resolve(/* turbopackIgnore: true */ env.storageDir);
}

export function pathFor(storageKey: string): string {
  if (!/^[a-z0-9/-]+(\.[a-z0-9]{1,8})?$/i.test(storageKey) || storageKey.includes("..")) throw new Error("Ungültiger Speicherschlüssel");
  return path.join(storageRoot(), storageKey);
}

export async function saveStream(userId: string, body: ReadableStream<Uint8Array>, ext: string, maxBytes: number): Promise<StoredFile> {
  const safeExt = ext.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8);
  const storageKey = `${userId}/${crypto.randomUUID()}${safeExt ? "." + safeExt : ""}`;
  const target = pathFor(storageKey);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const hash = crypto.createHash("sha256");
  let size = 0;
  const node = Readable.fromWeb(body as import("node:stream/web").ReadableStream<Uint8Array>);
  try {
    await pipeline(
      node,
      async function* (src) {
        for await (const chunk of src) {
          size += chunk.length;
          if (size > maxBytes) throw new Error(`Datei ist größer als ${Math.round(maxBytes / 1048576)} MB.`);
          hash.update(chunk);
          yield chunk;
        }
      },
      fs.createWriteStream(target, { flags: "wx", mode: 0o600 }),
    );
  } catch (e) {
    fs.rmSync(target, { force: true });
    throw e;
  }
  return { storageKey, size, sha256: hash.digest("hex") };
}

export function deleteFile(storageKey: string) {
  fs.rmSync(pathFor(storageKey), { force: true });
}

export function deleteUserFiles(userId: string) {
  if (!/^[0-9a-f-]{36}$/.test(userId)) return;
  fs.rmSync(path.join(storageRoot(), userId), { recursive: true, force: true });
}

export function kindFromMime(mime: string, name: string): "video" | "image" | "audio" | "document" | "text" | "other" {
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("audio/")) return "audio";
  if (mime === "text/plain" || mime === "text/markdown" || /\.(txt|md|srt|vtt)$/i.test(name)) return "text";
  if (mime === "application/pdf" || /officedocument|msword|opendocument/.test(mime)) return "document";
  return "other";
}

export const ALLOWED_MIME = /^(video\/(mp4|quicktime|webm|x-m4v)|image\/(jpeg|png|webp|gif|heic|heif)|audio\/(mpeg|mp4|webm|ogg|wav|x-m4a|aac)|application\/pdf|text\/(plain|markdown|vtt)|application\/x-subrip|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document|application\/vnd\.oasis\.opendocument\.text)$/;
