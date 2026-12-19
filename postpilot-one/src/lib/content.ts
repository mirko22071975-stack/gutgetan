import type { Db } from "./db";
import * as repo from "./repo";
import { defaultFormat, isPlatformId, type FormatId, type PlatformId, type StyleId } from "./platforms/catalog";
import { pickGenerator } from "./ai";
import type { GenerationInput, MediaAnalysis } from "./ai/types";
import { normalizeForCompare, runContentCheck } from "./check/contentCheck";

export function targetsFor(platforms: string[], media: repo.MediaAsset[]): { platform: PlatformId; format: FormatId }[] {
  const videos = media.filter((m) => m.kind === "video").length;
  const images = media.filter((m) => m.kind === "image").length;
  const main = videos ? "video" : images ? "image" : "none";
  return platforms.filter(isPlatformId).map((p) => ({ platform: p, format: defaultFormat(p, main, images) }));
}

export async function generationInput(db: Db, userId: string, content: repo.ContentItem, targets: { platform: PlatformId; format: FormatId }[]): Promise<GenerationInput> {
  const project = await repo.getProject(db, userId, content.project_id);
  if (!project) throw new Error("Projekt nicht gefunden");
  const [memory, media, recent] = await Promise.all([
    repo.listMemory(db, userId, project.id),
    repo.contentMedia(db, userId, content.id),
    db.query<{ caption: string }>(
      `SELECT v.caption FROM publish_jobs j JOIN post_variants v ON v.id = j.variant_id JOIN content_items c ON c.id = v.content_id
        WHERE j.user_id = $1 AND c.project_id = $2 AND j.status = 'published' ORDER BY j.finished_at DESC LIMIT 10`, [userId, project.id]),
  ]);
  const analysis = content.analysis as MediaAnalysis | null;
  return {
    project,
    memory: memory.slice(0, 60),
    recentPublished: recent.map((r) => r.caption),
    title: content.title,
    body: content.body,
    notes: content.notes,
    style: content.style as StyleId,
    sourceLinks: content.source_links,
    analysisSummary: analysis ? `${analysis.summary}\nSichtbar: ${analysis.visible_content}\nUnsicher: ${analysis.uncertain.join("; ")}` : undefined,
    targets,
    hasVideo: media.some((m) => m.kind === "video"),
  };
}

/** Erstellt bzw. ersetzt Varianten für die gewählten Plattformen. Gibt Hinweise auf fehlende Angaben zurück. */
export async function generateVariants(db: Db, userId: string, contentId: string, opts: { wantAi: boolean }) {
  const content = await repo.getContent(db, userId, contentId);
  if (!content) throw new Error("Inhalt nicht gefunden");
  const consents = await repo.getConsents(db, userId);
  const media = await repo.contentMedia(db, userId, contentId);
  const targets = targetsFor(content.platforms, media);
  if (targets.length === 0) return { generator: "none", notes: ["Bitte mindestens eine Plattform auswählen."] };
  const gen = pickGenerator({ wantAi: opts.wantAi, consent: Boolean(consents.ai_processing) });
  const input = await generationInput(db, userId, content, targets);
  const variants = await gen.generate(input);
  const notes: string[] = [];
  if (opts.wantAi && gen.id === "template") notes.push(consents.ai_processing ? "KI ist nicht eingerichtet – es wurde die Vorlage ohne KI verwendet." : "Ohne Einwilligung zur KI-Verarbeitung wurde die Vorlage ohne KI verwendet (Einstellungen → Einwilligungen).");
  // Varianten anderer Plattformen entfernen, die nicht mehr gewählt sind (nur wenn noch nicht veröffentlicht)
  const existing = await repo.listVariants(db, userId, contentId);
  for (const v of existing) {
    if (!targets.some((t) => t.platform === v.platform && t.format === v.format)) {
      const jobs = await db.query(`SELECT 1 FROM publish_jobs WHERE variant_id = $1`, [v.id]);
      if (jobs.length === 0) await repo.deleteVariant(db, userId, v.id);
    }
  }
  for (const v of variants) {
    const old = existing.find((e) => e.platform === v.platform && e.format === v.format);
    if (old) {
      const jobs = await db.query<{ status: string }>(`SELECT status FROM publish_jobs WHERE variant_id = $1`, [old.id]);
      if (jobs.length) { notes.push(`${v.platform}: bereits in Veröffentlichung – Text nicht überschrieben.`); continue; }
    }
    await repo.upsertVariant(db, userId, contentId, { platform: v.platform, format: v.format, title: v.title, caption: v.caption, hashtags: v.hashtags.map((h) => h.replace(/^#+/, "")), generated_by: gen.id });
    v.needs_input.forEach((n) => notes.push(`${v.platform}: ${n}`));
  }
  await db.query(`UPDATE content_items SET status = CASE WHEN status = 'draft' THEN 'ready' ELSE status END, updated_at = now() WHERE id = $1`, [contentId]);
  return { generator: gen.id, notes };
}

/** Bisher über PostPilot veröffentlichte Texte/Medien einer Plattform – für die Doppelungsprüfung. */
export async function publishedFingerprints(db: Db, userId: string, platformId: string, excludeVariantId: string) {
  const caps = await db.query<{ caption: string }>(
    `SELECT v.caption FROM publish_jobs j JOIN post_variants v ON v.id = j.variant_id WHERE j.user_id = $1 AND j.platform = $2 AND j.status = 'published' AND v.id <> $3`,
    [userId, platformId, excludeVariantId]);
  const hashes = await db.query<{ sha256: string }>(
    `SELECT DISTINCT m.sha256 FROM publish_jobs j JOIN post_variants v ON v.id = j.variant_id JOIN content_media cm ON cm.content_id = v.content_id
       JOIN media_assets m ON m.id = cm.media_id WHERE j.user_id = $1 AND j.platform = $2 AND j.status = 'published' AND v.id <> $3`,
    [userId, platformId, excludeVariantId]);
  return { captions: caps.map((c) => normalizeForCompare(c.caption)), hashes: hashes.map((h) => h.sha256) };
}

/** Content-Check für eine Variante (wird bei jeder Anzeige und vor jeder Veröffentlichung neu berechnet). */
export async function variantChecks(db: Db, userId: string, contentId: string, v: repo.Variant) {
  const content = await repo.getContent(db, userId, contentId);
  const project = content ? await repo.getProject(db, userId, content.project_id) : null;
  const media = await repo.contentMedia(db, userId, contentId);
  const fp = await publishedFingerprints(db, userId, v.platform, v.id);
  return runContentCheck({
    platform: v.platform, format: v.format, title: v.title, caption: v.caption, hashtags: v.hashtags,
    media, sourceLinks: content?.source_links ?? [], affiliateLinks: project?.affiliate_links ?? [],
    hasCooperation: false, publishedCaptions: fp.captions, publishedMediaHashes: fp.hashes,
  });
}

