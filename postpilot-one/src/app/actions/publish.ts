"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import * as repo from "@/lib/repo";
import { canPublish } from "@/lib/check/contentCheck";
import { variantChecks } from "@/lib/content";
import { cancelJob, confirmManual, createJob, markStuckAsFailed, refreshContentStatus, runJob } from "@/lib/publish/jobs";
import { adapterFor } from "@/lib/publish/registry";
import { audit } from "@/lib/audit";
import { limitsEnforced, planOf } from "@/lib/plans";

/** Zentrale Schaltfläche „Auf ausgewählten Plattformen veröffentlichen“. */
export async function publishSelectedAction(contentId: string, form: FormData) {
  const user = await requireUser();
  const db = await getDb();
  const content = await repo.getContent(db, user.id, contentId);
  if (!content) redirect("/content");
  if (form.get("final_confirm") !== "on") redirect(`/content/${contentId}/publish?note=${encodeURIComponent("Bitte bestätige, dass du Zielkonten, Sichtbarkeit und Inhalte geprüft hast.")}`);
  const variants = await repo.listVariants(db, user.id, contentId);
  const included = variants.filter((v) => form.get(`include_${v.id}`) === "on");
  if (included.length === 0) redirect(`/content/${contentId}/publish?note=${encodeURIComponent("Bitte mindestens eine Plattform auswählen.")}`);
  if (limitsEnforced()) {
    const n = Number((await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM publish_jobs WHERE user_id = $1 AND created_at > date_trunc('month', now())`, [user.id]))[0].n);
    if (n + included.length > planOf(user.plan).publishesPerMonth) redirect(`/content/${contentId}/publish?note=${encodeURIComponent("Monatliches Veröffentlichungslimit deines Tarifs erreicht.")}`);
  }

  const notes: string[] = [];
  const toRun: string[] = [];
  for (const v of included) {
    const acks = form.getAll(`ack_${v.id}`).map(String);
    await repo.setAcknowledged(db, user.id, v.id, acks);
    const checks = await variantChecks(db, user.id, contentId, v);
    const verdict = canPublish(checks, acks);
    const name = v.platform;
    if (!verdict.ok) { notes.push(`${name}: zurückgestellt – ${verdict.blocking.map((b) => b.title).join(", ")}`); continue; }

    const accountId = String(form.get(`account_${v.id}`) ?? "") || null;
    const scheduledRaw = String(form.get(`schedule_${v.id}`) ?? "");
    const scheduledAt = scheduledRaw && !Number.isNaN(Date.parse(scheduledRaw)) && Date.parse(scheduledRaw) > Date.now() ? new Date(scheduledRaw).toISOString() : null;
    const options: Record<string, unknown> = {};
    if (v.platform === "youtube") {
      const kids = form.get(`kids_${v.id}`);
      if (accountId && kids !== "yes" && kids !== "no") { notes.push("YouTube: Bitte angeben, ob das Video speziell für Kinder ist."); continue; }
      options.madeForKids = kids === "yes";
    }
    if (v.platform === "pinterest") {
      options.boardId = String(form.get(`board_${v.id}`) ?? "");
      options.link = String(form.get(`link_${v.id}`) ?? "");
      options.altText = String(form.get(`alt_${v.id}`) ?? "");
    }
    const visibility = String(form.get(`visibility_${v.id}`) ?? "private");
    try {
      const r = await createJob(db, user.id, { variantId: v.id, accountId: accountId && adapterFor(v.platform) ? accountId : null, visibility, scheduledAt, options });
      if (!r.created) notes.push(`${name}: ${r.note}`);
      else if (r.job.mode === "api" && r.job.status === "ready") toRun.push(r.job.id);
      await audit(db, user.id, "publish_job_created", `${v.platform}:${r.job.id}`);
    } catch (e) {
      notes.push(`${name}: ${e instanceof Error ? e.message : "Fehler"}`);
    }
  }
  await refreshContentStatus(db, contentId);
  // Uploads im Hintergrund starten; der Status wird auf der Seite laufend aktualisiert.
  for (const id of toRun) void runJob(db, id).then(() => refreshContentStatus(db, contentId)).catch(() => undefined);
  revalidatePath(`/content/${contentId}/publish`);
  redirect(`/content/${contentId}/publish?done=1${notes.length ? `&note=${encodeURIComponent(notes.join("\n"))}` : ""}`);
}

export async function retryJobAction(contentId: string, jobId: string) {
  const user = await requireUser();
  const db = await getDb();
  const job = (await db.query<{ id: string }>(`SELECT id FROM publish_jobs WHERE id = $1 AND user_id = $2 AND status = 'failed' AND mode = 'api'`, [jobId, user.id]))[0];
  if (job) void runJob(db, job.id).then(() => refreshContentStatus(db, contentId)).catch(() => undefined);
  redirect(`/content/${contentId}/publish`);
}

export async function confirmManualAction(contentId: string, jobId: string, form: FormData) {
  const user = await requireUser();
  const db = await getDb();
  if (form.get("really") !== "on") redirect(`/content/${contentId}/publish?note=${encodeURIComponent("Bitte bestätige, dass der Beitrag tatsächlich online ist.")}`);
  await confirmManual(db, user.id, jobId, String(form.get("url") ?? "") || null);
  redirect(`/content/${contentId}/publish`);
}

export async function cancelJobAction(contentId: string, jobId: string) {
  const user = await requireUser();
  const db = await getDb();
  await cancelJob(db, user.id, jobId);
  await refreshContentStatus(db, contentId);
  redirect(`/content/${contentId}/publish`);
}

export async function markStuckAction(contentId: string, jobId: string) {
  const user = await requireUser();
  const db = await getDb();
  await markStuckAsFailed(db, user.id, jobId);
  redirect(`/content/${contentId}/publish`);
}

/** Geplanten Beitrag verschieben (nur solange er noch nicht gestartet ist). */
export async function rescheduleJobAction(jobId: string, form: FormData) {
  const user = await requireUser();
  const db = await getDb();
  const iso = String(form.get("when") ?? "");
  if (!iso || Number.isNaN(Date.parse(iso)) || Date.parse(iso) <= Date.now()) redirect(`/calendar?note=${encodeURIComponent("Bitte einen Zeitpunkt in der Zukunft wählen.")}`);
  await db.query(`UPDATE publish_jobs SET scheduled_at = $3, updated_at = now() WHERE id = $1 AND user_id = $2 AND status = 'scheduled'`, [jobId, user.id, new Date(iso).toISOString()]);
  redirect(String(form.get("back") ?? "/calendar"));
}
