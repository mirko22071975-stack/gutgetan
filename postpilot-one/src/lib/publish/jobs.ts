import type { Db } from "../db";
import { contentMedia, getAccount, type JobStatus, type PublishJob, type Variant } from "../repo";
import { pathFor } from "../media/storage";
import { adapterFor } from "./registry";
import { validAccessToken } from "./accounts";
import { PlatformError } from "./http";

/** Eindeutiger Schlüssel: dieselbe Variante kann pro Zielkonto nur einmal veröffentlicht werden. */
export function idempotencyKey(variantId: string, accountId: string | null): string {
  return `${variantId}:${accountId ?? "manual"}`;
}

export interface JobRequest {
  variantId: string;
  accountId: string | null;
  visibility: string;
  scheduledAt: string | null;
  options: Record<string, unknown>;
}

export type CreateOutcome = { job: PublishJob; created: boolean; note?: string };

/** Legt Aufträge an. Bereits existierende Aufträge werden NICHT dupliziert. */
export async function createJob(db: Db, userId: string, req: JobRequest): Promise<CreateOutcome> {
  const variant = (await db.query<Variant>(`SELECT * FROM post_variants WHERE user_id = $1 AND id = $2`, [userId, req.variantId]))[0];
  if (!variant) throw new Error("Variante nicht gefunden");
  let mode: "api" | "manual" = "manual";
  if (req.accountId) {
    const acc = await getAccount(db, userId, req.accountId);
    if (!acc || acc.platform !== variant.platform) throw new Error("Zielkonto passt nicht zur Plattform");
    if (!adapterFor(variant.platform)) throw new Error("Für diese Plattform gibt es noch keinen API-Adapter");
    mode = "api";
  }
  const status: JobStatus = req.scheduledAt ? "scheduled" : mode === "api" ? "ready" : "manual_action_required";
  const key = idempotencyKey(variant.id, req.accountId);
  const inserted = await db.query<PublishJob>(
    `INSERT INTO publish_jobs(user_id, variant_id, account_id, platform, mode, idempotency_key, status, visibility, options, scheduled_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT (idempotency_key) DO NOTHING RETURNING *`,
    [userId, variant.id, req.accountId, variant.platform, mode, key, status, req.visibility, JSON.stringify(req.options), req.scheduledAt],
  );
  if (inserted[0]) return { job: inserted[0], created: true };
  const existing = (await db.query<PublishJob>(`SELECT * FROM publish_jobs WHERE idempotency_key = $1 AND user_id = $2`, [key, userId]))[0];
  if (!existing) throw new Error("Auftrag konnte nicht angelegt werden");
  return { job: existing, created: false, note: existing.status === "published" ? "Bereits veröffentlicht – kein zweiter Beitrag." : "Auftrag existiert bereits." };
}

/**
 * Führt einen API-Auftrag aus. Das atomare UPDATE … WHERE status IN (…) sorgt dafür,
 * dass parallele Aufrufe denselben Auftrag nicht doppelt hochladen.
 */
export async function runJob(db: Db, jobId: string, deps = { adapterFor, validAccessToken }): Promise<PublishJob> {
  const claimed = (await db.query<PublishJob>(
    `UPDATE publish_jobs SET status = 'uploading', attempts = attempts + 1, started_at = now(), last_error = NULL, updated_at = now()
      WHERE id = $1 AND mode = 'api' AND status IN ('ready','scheduled','failed') RETURNING *`, [jobId]))[0];
  if (!claimed) {
    return (await db.query<PublishJob>(`SELECT * FROM publish_jobs WHERE id = $1`, [jobId]))[0];
  }
  try {
    const variant = (await db.query<Variant>(`SELECT * FROM post_variants WHERE id = $1 AND user_id = $2`, [claimed.variant_id, claimed.user_id]))[0];
    if (!variant) throw new PlatformError("Variante wurde gelöscht.");
    const account = claimed.account_id ? await getAccount(db, claimed.user_id, claimed.account_id) : null;
    if (!account) throw new PlatformError("Zielkonto ist nicht mehr verbunden.");
    const adapter = deps.adapterFor(claimed.platform);
    if (!adapter) throw new PlatformError("Kein Adapter für diese Plattform.");
    const media = await contentMedia(db, claimed.user_id, variant.content_id);
    const accessToken = await deps.validAccessToken(db, account);
    const result = await adapter.publish({ job: claimed, variant, media, account, accessToken, filePath: (m) => pathFor(m.storage_key) });
    if (!result.externalId) throw new PlatformError("Die Plattform hat keine Beitrags-ID geliefert.");
    const done = (await db.query<PublishJob>(
      `UPDATE publish_jobs SET status = 'published', external_post_id = $2, external_url = $3, finished_at = now(), updated_at = now() WHERE id = $1 RETURNING *`,
      [jobId, result.externalId, result.url],
    ))[0];
    await refreshContentStatus(db, variant.content_id);
    return done;
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unbekannter Fehler";
    const failed = (await db.query<PublishJob>(
      `UPDATE publish_jobs SET status = 'failed', last_error = $2, finished_at = now(), updated_at = now() WHERE id = $1 RETURNING *`,
      [jobId, msg.slice(0, 500)],
    ))[0];
    return failed;
  }
}

/** Manuelle Übergabe: Nutzer bestätigt selbst, dass der Beitrag online ist (keine Simulation). */
export async function confirmManual(db: Db, userId: string, jobId: string, url: string | null) {
  const safeUrl = url && /^https:\/\//.test(url) ? url.slice(0, 500) : null;
  const rows = await db.query<PublishJob>(
    `UPDATE publish_jobs SET status = 'published', confirmed_manually = true, external_url = $3, finished_at = now(), updated_at = now()
      WHERE id = $1 AND user_id = $2 AND mode = 'manual' AND status IN ('manual_action_required','scheduled') RETURNING *`,
    [jobId, userId, safeUrl],
  );
  if (rows[0]) {
    const v = (await db.query<{ content_id: string }>(`SELECT content_id FROM post_variants WHERE id = $1`, [rows[0].variant_id]))[0];
    if (v) await refreshContentStatus(db, v.content_id);
  }
  return rows[0] ?? null;
}

export async function cancelJob(db: Db, userId: string, jobId: string) {
  // Nur nicht gestartete Aufträge können abgebrochen und entfernt werden.
  await db.query(`DELETE FROM publish_jobs WHERE id = $1 AND user_id = $2 AND status IN ('ready','scheduled','manual_action_required','failed')`, [jobId, userId]);
}

/** Ein hängender Upload (> 30 Min.) wird nicht automatisch wiederholt, damit kein Doppelpost entsteht. */
export async function markStuckAsFailed(db: Db, userId: string, jobId: string) {
  await db.query(
    `UPDATE publish_jobs SET status = 'failed', last_error = 'Status unklar – vom Nutzer nach Prüfung auf der Plattform als fehlgeschlagen markiert.', updated_at = now()
      WHERE id = $1 AND user_id = $2 AND status IN ('uploading','processing') AND started_at < now() - interval '30 minutes'`, [jobId, userId]);
}

/** Für den Zeitplaner (Cron): fällige Aufträge ausführen bzw. Erinnerungen auslösen. */
export async function processDueJobs(db: Db, limit = 5) {
  await db.query(`UPDATE publish_jobs SET status = 'manual_action_required', updated_at = now() WHERE mode = 'manual' AND status = 'scheduled' AND scheduled_at <= now()`);
  const due = await db.query<{ id: string }>(`SELECT id FROM publish_jobs WHERE mode = 'api' AND status = 'scheduled' AND scheduled_at <= now() ORDER BY scheduled_at LIMIT $1`, [limit]);
  const results = [];
  for (const d of due) results.push(await runJob(db, d.id));
  return results;
}

export async function refreshContentStatus(db: Db, contentId: string) {
  const rows = await db.query<{ status: string }>(`SELECT j.status FROM publish_jobs j JOIN post_variants v ON v.id = j.variant_id WHERE v.content_id = $1`, [contentId]);
  if (rows.length === 0) return;
  const published = rows.filter((r) => r.status === "published").length;
  const scheduled = rows.some((r) => r.status === "scheduled");
  const status = published === rows.length ? "published" : published > 0 ? "partially_published" : scheduled ? "scheduled" : "ready";
  await db.query(`UPDATE content_items SET status = $2, updated_at = now() WHERE id = $1 AND status <> 'archived'`, [contentId, status]);
}

export async function jobsForContent(db: Db, userId: string, contentId: string) {
  return db.query<PublishJob & { account_name: string | null }>(
    `SELECT j.*, a.display_name AS account_name FROM publish_jobs j JOIN post_variants v ON v.id = j.variant_id
       LEFT JOIN social_accounts a ON a.id = j.account_id WHERE v.content_id = $1 AND j.user_id = $2 ORDER BY j.created_at`, [contentId, userId]);
}
