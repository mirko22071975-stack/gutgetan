import crypto from "node:crypto";
import { getDb } from "@/lib/db";
import { env } from "@/lib/env";
import { processDueJobs, refreshContentStatus } from "@/lib/publish/jobs";

export const runtime = "nodejs";

/**
 * Zeitplaner-Endpunkt: führt fällige geplante Veröffentlichungen serverseitig aus – auch wenn die App geschlossen ist.
 * Aufruf z. B. jede Minute per System-Cron oder Hosting-Cron:  curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://…/api/cron/publish
 */
export async function POST(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${env.cronSecret}`;
  if (!env.cronSecret || auth.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(auth), Buffer.from(expected))) {
    return new Response("Nicht autorisiert", { status: 401 });
  }
  const db = await getDb();
  const results = await processDueJobs(db, 5);
  for (const r of results) {
    const v = (await db.query<{ content_id: string }>(`SELECT content_id FROM post_variants WHERE id = $1`, [r.variant_id]))[0];
    if (v) await refreshContentStatus(db, v.content_id);
  }
  return Response.json({ processed: results.length, statuses: results.map((r) => r.status) });
}
