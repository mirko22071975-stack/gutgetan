import { cookies } from "next/headers";
import path from "node:path";
import { getDb } from "@/lib/db";
import { SESSION_COOKIE, userFromToken } from "@/lib/auth";
import { env } from "@/lib/env";
import { json, sameOrigin } from "@/lib/http";
import { ALLOWED_MIME, deleteFile, kindFromMime, pathFor, saveStream } from "@/lib/media/storage";
import { probe } from "@/lib/media/probe";
import { findMediaBySha, getProject, insertMedia, isUuid } from "@/lib/repo";
import { hitRateLimit } from "@/lib/ratelimit";

export const runtime = "nodejs";

/**
 * Upload als Datenstrom (eine Datei pro Anfrage). Die Originaldatei wird unverändert gespeichert.
 * Kopfzeilen: Content-Type, X-File-Name (URI-kodiert), optional X-Project-Id, X-Role.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "Ungültige Herkunft" }, 403);
  const db = await getDb();
  const user = await userFromToken(db, (await cookies()).get(SESSION_COOKIE)?.value);
  if (!user) return json({ error: "Nicht angemeldet" }, 401);
  if (await hitRateLimit(db, `upload:${user.id}`, 120, 3600)) return json({ error: "Zu viele Uploads in kurzer Zeit." }, 429);
  if (!req.body) return json({ error: "Keine Datei" }, 400);

  const mime = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const name = decodeURIComponent(req.headers.get("x-file-name") ?? "datei").slice(0, 200);
  if (!ALLOWED_MIME.test(mime)) return json({ error: `Dateityp ${mime || "unbekannt"} wird nicht unterstützt.` }, 415);
  const declared = Number(req.headers.get("content-length") ?? "0");
  const max = env.maxUploadMb * 1024 * 1024;
  if (declared > max) return json({ error: `Datei ist größer als ${env.maxUploadMb} MB.` }, 413);

  const projectIdRaw = req.headers.get("x-project-id");
  const projectId = projectIdRaw && isUuid(projectIdRaw) && (await getProject(db, user.id, projectIdRaw)) ? projectIdRaw : null;
  const role = ["original", "edited", "thumbnail", "logo", "subtitle", "recipe_card", "template", "source", "other"].includes(req.headers.get("x-role") ?? "") ? req.headers.get("x-role")! : "original";

  let stored;
  try {
    stored = await saveStream(user.id, req.body, path.extname(name).slice(1), max);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Upload fehlgeschlagen" }, 400);
  }

  // Gleiche Datei schon vorhanden? Dann Duplikat verwerfen und vorhandenen Eintrag zurückgeben.
  const existing = await findMediaBySha(db, user.id, stored.sha256);
  if (existing) {
    deleteFile(stored.storageKey);
    return json({ media: existing, duplicate: true });
  }

  const kind = kindFromMime(mime, name);
  const meta = kind === "video" || kind === "image" || kind === "audio" ? await probe(pathFor(stored.storageKey)) : null;
  const media = await insertMedia(db, user.id, {
    project_id: projectId, kind, role, original_name: name, mime_type: mime, size_bytes: stored.size, sha256: stored.sha256,
    storage_key: stored.storageKey, width: meta?.width ?? null, height: meta?.height ?? null, duration_sec: meta?.durationSec ?? null,
    video_codec: meta?.videoCodec ?? null, audio_codec: meta?.audioCodec ?? null, tags: [],
  });
  return json({ media, duplicate: false });
}
