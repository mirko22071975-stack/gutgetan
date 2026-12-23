import fs from "node:fs";
import { Readable } from "node:stream";
import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import { SESSION_COOKIE, userFromToken } from "@/lib/auth";
import { getMedia } from "@/lib/repo";
import { pathFor } from "@/lib/media/storage";

export const runtime = "nodejs";

/** Liefert eine Mediendatei nur an die Eigentümerin/den Eigentümer aus. Unterstützt Range-Anfragen (Video-Wiedergabe). */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await getDb();
  const user = await userFromToken(db, (await cookies()).get(SESSION_COOKIE)?.value);
  if (!user) return new Response("Nicht angemeldet", { status: 401 });
  const media = await getMedia(db, user.id, id);
  if (!media) return new Response("Nicht gefunden", { status: 404 });
  const file = pathFor(media.storage_key);
  if (!fs.existsSync(file)) return new Response("Datei fehlt", { status: 410 });
  const size = fs.statSync(file).size;
  const download = new URL(req.url).searchParams.get("download") === "1";
  const headers: Record<string, string> = {
    "Content-Type": media.mime_type,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(media.original_name)}`,
  };
  const range = req.headers.get("range");
  const m = range?.match(/^bytes=(\d*)-(\d*)$/);
  if (m) {
    let start = m[1] ? Number(m[1]) : size - Number(m[2]);
    let end = m[1] && m[2] ? Number(m[2]) : size - 1;
    if (!m[1]) end = size - 1;
    start = Math.max(0, start);
    end = Math.min(end, size - 1);
    if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    const stream = Readable.toWeb(fs.createReadStream(file, { start, end })) as ReadableStream;
    return new Response(stream, { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) } });
  }
  const stream = Readable.toWeb(fs.createReadStream(file)) as ReadableStream;
  return new Response(stream, { headers: { ...headers, "Content-Length": String(size) } });
}
