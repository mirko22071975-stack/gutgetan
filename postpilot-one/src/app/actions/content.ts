"use server";
import fs from "node:fs";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import * as repo from "@/lib/repo";
import { generateVariants } from "@/lib/content";
import { isPlatformId, STYLES } from "@/lib/platforms/catalog";
import { aiConfigured } from "@/lib/env";
import { analyzeImages, AiRefusalError } from "@/lib/ai/anthropic";
import { extractFrames } from "@/lib/media/probe";
import { pathFor } from "@/lib/media/storage";
import { hitRateLimit } from "@/lib/ratelimit";
import type { MediaAnalysis } from "@/lib/ai/types";

const styleOk = (s: string) => STYLES.some((x) => x.id === s) ? s : "project";

export async function quickCreateAction(input: { projectId: string; mediaIds: string[]; text: string; platforms: string[]; useAi: boolean; style: string }): Promise<{ error?: string; id?: string; notes?: string[] }> {
  const user = await requireUser();
  const db = await getDb();
  const project = await repo.getProject(db, user.id, input.projectId);
  if (!project) return { error: "Bitte ein Projekt auswählen." };
  const platforms = input.platforms.filter(isPlatformId);
  if (platforms.length === 0) return { error: "Bitte mindestens eine Plattform auswählen." };
  if (input.useAi && (await hitRateLimit(db, `ai:${user.id}`, 60, 3600))) return { error: "KI-Limit pro Stunde erreicht. Bitte später erneut versuchen." };
  const content = await repo.createContent(db, user.id, { project_id: project.id, title: "", body: input.text.slice(0, 20000), style: styleOk(input.style), platforms });
  await repo.attachMedia(db, user.id, content.id, input.mediaIds.slice(0, 20));
  try {
    const r = await generateVariants(db, user.id, content.id, { wantAi: input.useAi });
    return { id: content.id, notes: r.notes };
  } catch (e) {
    return { id: content.id, notes: [`Texte konnten nicht erzeugt werden: ${e instanceof Error ? e.message : "Fehler"}`] };
  }
}

export async function createEmptyContentAction(form: FormData) {
  const user = await requireUser();
  const db = await getDb();
  const pid = String(form.get("project_id") ?? "");
  const c = await repo.createContent(db, user.id, { project_id: pid, title: "", body: "" });
  redirect(`/content/${c.id}`);
}

export async function saveContentAction(id: string, form: FormData) {
  const user = await requireUser();
  const db = await getDb();
  await repo.updateContent(db, user.id, id, {
    project_id: String(form.get("project_id")),
    title: String(form.get("title") ?? "").slice(0, 300),
    body: String(form.get("body") ?? "").slice(0, 20000),
    notes: String(form.get("notes") ?? "").slice(0, 5000),
    style: styleOk(String(form.get("style") ?? "project")),
    source_links: repo.splitList(String(form.get("source_links") ?? "")).filter((u) => /^https?:\/\//i.test(u)).slice(0, 30),
    platforms: form.getAll("platforms").map(String).filter(isPlatformId),
  });
  if (form.get("then") === "generate") {
    await generateFromForm(user.id, id, form.get("use_ai") === "on");
  }
  revalidatePath(`/content/${id}`);
  redirect(`/content/${id}?saved=1`);
}

async function generateFromForm(userId: string, id: string, useAi: boolean) {
  const db = await getDb();
  if (useAi && (await hitRateLimit(db, `ai:${userId}`, 60, 3600))) redirect(`/content/${id}?note=${encodeURIComponent("KI-Limit pro Stunde erreicht.")}`);
  let notes: string[] = [];
  try {
    notes = (await generateVariants(db, userId, id, { wantAi: useAi })).notes;
  } catch (e) {
    notes = [e instanceof AiRefusalError ? e.message : `Texterstellung fehlgeschlagen: ${e instanceof Error ? e.message : "Fehler"}`];
  }
  redirect(`/content/${id}?generated=1${notes.length ? `&note=${encodeURIComponent(notes.join("\n").slice(0, 1500))}` : ""}#varianten`);
}

export async function saveVariantAction(contentId: string, variantId: string, form: FormData) {
  const user = await requireUser();
  const db = await getDb();
  const jobs = await db.query<{ status: string }>(`SELECT status FROM publish_jobs WHERE variant_id = $1 AND user_id = $2`, [variantId, user.id]);
  if (jobs.some((j) => ["uploading", "processing", "published"].includes(j.status))) redirect(`/content/${contentId}?note=${encodeURIComponent("Diese Variante wird bereits veröffentlicht und kann nicht mehr geändert werden.")}`);
  await repo.updateVariantText(db, user.id, variantId, {
    title: String(form.get("title") ?? "").slice(0, 500),
    caption: String(form.get("caption") ?? "").slice(0, 70000),
    hashtags: repo.splitList(String(form.get("hashtags") ?? "").replace(/#/g, ",")).slice(0, 60),
  });
  revalidatePath(`/content/${contentId}`);
  const back = String(form.get("back") ?? "");
  redirect(back === "publish" ? `/content/${contentId}/publish?saved=1` : `/content/${contentId}?saved=1#varianten`);
}

export async function attachMediaAction(contentId: string, mediaIds: string[]) {
  const user = await requireUser();
  const db = await getDb();
  await repo.attachMedia(db, user.id, contentId, mediaIds);
  revalidatePath(`/content/${contentId}`);
}

export async function attachExistingMediaAction(contentId: string, form: FormData) {
  await attachMediaAction(contentId, form.getAll("media").map(String));
  redirect(`/content/${contentId}`);
}

export async function detachMediaAction(contentId: string, mediaId: string) {
  const user = await requireUser();
  const db = await getDb();
  await repo.detachMedia(db, user.id, contentId, mediaId);
  revalidatePath(`/content/${contentId}`);
}

export async function deleteContentAction(id: string) {
  const user = await requireUser();
  const db = await getDb();
  await repo.deleteContent(db, user.id, id);
  redirect("/content");
}

/** Optionale KI-Medienanalyse: Bilder bzw. Einzelbilder aus Videos beschreiben. Ton wird (noch) nicht transkribiert. */
export async function analyzeMediaAction(contentId: string) {
  const user = await requireUser();
  const db = await getDb();
  const content = await repo.getContent(db, user.id, contentId);
  if (!content) redirect("/content");
  const consents = await repo.getConsents(db, user.id);
  if (!aiConfigured()) redirect(`/content/${contentId}?note=${encodeURIComponent("Die KI-Analyse ist nicht eingerichtet (AI_PROVIDER/ANTHROPIC_API_KEY).")}`);
  if (!consents.ai_processing) redirect(`/content/${contentId}?note=${encodeURIComponent("Bitte zuerst in den Einstellungen der Verarbeitung durch den KI-Anbieter zustimmen.")}`);
  if (await hitRateLimit(db, `ai:${user.id}`, 60, 3600)) redirect(`/content/${contentId}?note=${encodeURIComponent("KI-Limit pro Stunde erreicht.")}`);
  const media = await repo.contentMedia(db, user.id, contentId);
  const images: { mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif"; base64: string }[] = [];
  for (const m of media) {
    if (images.length >= 8) break;
    if (m.kind === "image" && ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(m.mime_type) && m.size_bytes < 5 * 1024 * 1024) {
      images.push({ mediaType: m.mime_type as "image/jpeg", base64: fs.readFileSync(pathFor(m.storage_key)).toString("base64") });
    } else if (m.kind === "video" && m.duration_sec) {
      for (const f of await extractFrames(pathFor(m.storage_key), m.duration_sec, 4)) images.push({ mediaType: "image/jpeg", base64: f.toString("base64") });
    }
  }
  if (images.length === 0) redirect(`/content/${contentId}?note=${encodeURIComponent("Keine analysierbaren Bilder oder Videos gefunden (für Videos wird FFmpeg benötigt).")}`);
  let note = "Analyse abgeschlossen. Bitte prüfen – unsichere Angaben sind markiert.";
  try {
    const result = await analyzeImages(images, [content.title, content.body].filter(Boolean).join("\n"));
    const analysis: MediaAnalysis = { ...result, provider: "anthropic", frames: images.length, transcript: null, transcript_note: "Gesprochene Inhalte werden noch nicht transkribiert (Transkriptionsanbieter nicht angebunden)." };
    await repo.setContentAnalysis(db, user.id, contentId, analysis);
  } catch (e) {
    note = e instanceof AiRefusalError ? e.message : `Analyse fehlgeschlagen: ${e instanceof Error ? e.message : "Fehler"}`;
  }
  redirect(`/content/${contentId}?note=${encodeURIComponent(note)}#analyse`);
}

/** Bestätigten Beitrag nachvollziehbar ins Content-Gedächtnis übernehmen. */
export async function rememberVariantAction(contentId: string, variantId: string) {
  const user = await requireUser();
  const db = await getDb();
  const content = await repo.getContent(db, user.id, contentId);
  const v = await repo.getVariant(db, user.id, variantId);
  if (!content || !v) redirect("/content");
  const job = (await db.query<{ external_url: string | null }>(`SELECT external_url FROM publish_jobs WHERE variant_id = $1 AND status = 'published' LIMIT 1`, [variantId]))[0];
  if (!job) redirect(`/content/${contentId}/publish?note=${encodeURIComponent("Nur veröffentlichte Beiträge können als bestätigt übernommen werden.")}`);
  await repo.addMemory(db, user.id, content.project_id, {
    kind: "published", content: [v.title, v.caption].filter(Boolean).join("\n").slice(0, 5000),
    source_type: "confirmed_post", source_ref: job.external_url ?? `${v.platform} (manuell bestätigt)`,
  });
  redirect(`/content/${contentId}/publish?note=${encodeURIComponent("Beitrag wurde ins Content-Gedächtnis übernommen.")}`);
}
