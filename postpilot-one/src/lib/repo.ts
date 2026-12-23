import type { Db } from "./db";

/** Datenzugriff. Jede Funktion erhält die user_id und filtert danach – nie über IDs allein. */

export interface Project {
  id: string; user_id: string; name: string; description: string; audience: string;
  logo_media_id: string | null; color_primary: string; color_accent: string; writing_style: string;
  preferred_terms: string[]; avoided_terms: string[]; hashtags: string[]; signature: string;
  website_links: string[]; affiliate_links: string[]; partners: string; expert_sources: string;
  recurring_topics: string[]; default_platforms: string[]; archived: boolean; created_at: string; updated_at: string;
}
export interface MemoryEntry { id: string; project_id: string; kind: string; content: string; source_type: string; source_ref: string; created_at: string; updated_at: string }
export interface MediaAsset {
  id: string; user_id: string; project_id: string | null; kind: string; role: string; original_name: string; mime_type: string;
  size_bytes: number; sha256: string; storage_key: string; width: number | null; height: number | null; duration_sec: number | null;
  video_codec: string | null; audio_codec: string | null; tags: string[]; created_at: string;
}
export interface ContentItem {
  id: string; user_id: string; project_id: string; title: string; body: string; notes: string; style: string;
  source_links: string[]; platforms: string[]; analysis: unknown; status: string; created_at: string; updated_at: string;
}
export interface Variant { id: string; content_id: string; platform: string; format: string; title: string; caption: string; hashtags: string[]; generated_by: string; check_acknowledged: string[]; updated_at: string }
export interface SocialAccount { id: string; user_id: string; platform: string; external_account_id: string; display_name: string; access_token_enc: string; refresh_token_enc: string | null; token_expires_at: string | null; scopes: string; settings: Record<string, unknown>; status: string; created_at: string }
export interface PublishJob {
  id: string; user_id: string; variant_id: string; account_id: string | null; platform: string; mode: "api" | "manual"; idempotency_key: string;
  status: JobStatus; visibility: string; options: Record<string, unknown>; scheduled_at: string | null; attempts: number; last_error: string | null;
  external_post_id: string | null; external_url: string | null; confirmed_manually: boolean; started_at: string | null; finished_at: string | null; created_at: string; updated_at: string;
}
export type JobStatus = "ready" | "scheduled" | "uploading" | "processing" | "published" | "manual_action_required" | "failed" | "cancelled";

// ---------- Projekte ----------
export async function listProjects(db: Db, userId: string) {
  return db.query<Project>(`SELECT * FROM projects WHERE user_id = $1 AND NOT archived ORDER BY created_at`, [userId]);
}
export async function getProject(db: Db, userId: string, id: string) {
  if (!isUuid(id)) return null;
  return (await db.query<Project>(`SELECT * FROM projects WHERE user_id = $1 AND id = $2`, [userId, id]))[0] ?? null;
}
export type ProjectInput = Omit<Project, "id" | "user_id" | "created_at" | "updated_at" | "archived" | "logo_media_id">;
const PROJECT_FIELDS = ["name","description","audience","color_primary","color_accent","writing_style","preferred_terms","avoided_terms","hashtags","signature","website_links","affiliate_links","partners","expert_sources","recurring_topics","default_platforms"] as const;
export async function createProject(db: Db, userId: string, p: ProjectInput) {
  const cols = PROJECT_FIELDS.join(", ");
  const ph = PROJECT_FIELDS.map((_, i) => `$${i + 2}`).join(", ");
  return (await db.query<Project>(`INSERT INTO projects(user_id, ${cols}) VALUES ($1, ${ph}) RETURNING *`, [userId, ...PROJECT_FIELDS.map((f) => p[f])]))[0];
}
export async function updateProject(db: Db, userId: string, id: string, p: ProjectInput) {
  const sets = PROJECT_FIELDS.map((f, i) => `${f} = $${i + 3}`).join(", ");
  await db.query(`UPDATE projects SET ${sets}, updated_at = now() WHERE user_id = $1 AND id = $2`, [userId, id, ...PROJECT_FIELDS.map((f) => p[f])]);
}
export async function setProjectLogo(db: Db, userId: string, id: string, mediaId: string | null) {
  await db.query(`UPDATE projects SET logo_media_id = $3, updated_at = now() WHERE user_id = $1 AND id = $2`, [userId, id, mediaId]);
}
export async function deleteProject(db: Db, userId: string, id: string) {
  await db.query(`DELETE FROM projects WHERE user_id = $1 AND id = $2`, [userId, id]);
}

// ---------- Content-Gedächtnis ----------
export async function listMemory(db: Db, userId: string, projectId: string) {
  return db.query<MemoryEntry>(`SELECT * FROM memory_entries WHERE user_id = $1 AND project_id = $2 ORDER BY kind, created_at DESC`, [userId, projectId]);
}
export async function addMemory(db: Db, userId: string, projectId: string, e: { kind: string; content: string; source_type: string; source_ref: string }) {
  if (!(await getProject(db, userId, projectId))) throw new Error("Projekt nicht gefunden");
  if (!e.content.trim()) throw new Error("Inhalt fehlt");
  if (!e.source_type) throw new Error("Herkunft fehlt");
  return (await db.query<MemoryEntry>(
    `INSERT INTO memory_entries(user_id, project_id, kind, content, source_type, source_ref) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [userId, projectId, e.kind, e.content.trim(), e.source_type, e.source_ref],
  ))[0];
}
export async function updateMemory(db: Db, userId: string, id: string, content: string, kind: string) {
  await db.query(`UPDATE memory_entries SET content = $3, kind = $4, updated_at = now() WHERE user_id = $1 AND id = $2`, [userId, id, content.trim(), kind]);
}
export async function deleteMemory(db: Db, userId: string, id: string) {
  await db.query(`DELETE FROM memory_entries WHERE user_id = $1 AND id = $2`, [userId, id]);
}
export async function deleteAllMemory(db: Db, userId: string, projectId?: string) {
  if (projectId) await db.query(`DELETE FROM memory_entries WHERE user_id = $1 AND project_id = $2`, [userId, projectId]);
  else await db.query(`DELETE FROM memory_entries WHERE user_id = $1`, [userId]);
}

// ---------- Medien ----------
export async function insertMedia(db: Db, userId: string, m: Omit<MediaAsset, "id" | "user_id" | "created_at">) {
  return (await db.query<MediaAsset>(
    `INSERT INTO media_assets(user_id, project_id, kind, role, original_name, mime_type, size_bytes, sha256, storage_key, width, height, duration_sec, video_codec, audio_codec, tags)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *`,
    [userId, m.project_id, m.kind, m.role, m.original_name, m.mime_type, m.size_bytes, m.sha256, m.storage_key, m.width, m.height, m.duration_sec, m.video_codec, m.audio_codec, m.tags],
  ))[0];
}
export async function getMedia(db: Db, userId: string, id: string) {
  if (!isUuid(id)) return null;
  return (await db.query<MediaAsset>(`SELECT * FROM media_assets WHERE user_id = $1 AND id = $2`, [userId, id]))[0] ?? null;
}
export async function listMedia(db: Db, userId: string, f: { q?: string; kind?: string; projectId?: string; tag?: string; limit?: number } = {}) {
  const where = ["user_id = $1"]; const params: unknown[] = [userId];
  if (f.q) { params.push(`%${f.q.toLowerCase()}%`); where.push(`(lower(original_name) LIKE $${params.length} OR EXISTS (SELECT 1 FROM unnest(tags) t WHERE lower(t) LIKE $${params.length}))`); }
  if (f.kind) { params.push(f.kind); where.push(`kind = $${params.length}`); }
  if (f.projectId) { params.push(f.projectId); where.push(`project_id = $${params.length}`); }
  if (f.tag) { params.push(f.tag); where.push(`$${params.length} = ANY(tags)`); }
  params.push(f.limit ?? 200);
  return db.query<MediaAsset>(`SELECT * FROM media_assets WHERE ${where.join(" AND ")} ORDER BY created_at DESC LIMIT $${params.length}`, params);
}
export async function updateMediaMeta(db: Db, userId: string, id: string, m: { tags: string[]; project_id: string | null; role: string }) {
  await db.query(`UPDATE media_assets SET tags = $3, project_id = $4, role = $5 WHERE user_id = $1 AND id = $2`, [userId, id, m.tags, m.project_id, m.role]);
}
export async function deleteMediaRow(db: Db, userId: string, id: string) {
  return (await db.query<MediaAsset>(`DELETE FROM media_assets WHERE user_id = $1 AND id = $2 RETURNING *`, [userId, id]))[0] ?? null;
}
export async function findMediaBySha(db: Db, userId: string, sha: string) {
  return (await db.query<MediaAsset>(`SELECT * FROM media_assets WHERE user_id = $1 AND sha256 = $2 ORDER BY created_at LIMIT 1`, [userId, sha]))[0] ?? null;
}

// ---------- Inhalte & Varianten ----------
export async function createContent(db: Db, userId: string, c: { project_id: string; title: string; body: string; notes?: string; style?: string; source_links?: string[]; platforms?: string[] }) {
  if (!(await getProject(db, userId, c.project_id))) throw new Error("Projekt nicht gefunden");
  return (await db.query<ContentItem>(
    `INSERT INTO content_items(user_id, project_id, title, body, notes, style, source_links, platforms) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [userId, c.project_id, c.title, c.body, c.notes ?? "", c.style ?? "project", c.source_links ?? [], c.platforms ?? []],
  ))[0];
}
export async function getContent(db: Db, userId: string, id: string) {
  if (!isUuid(id)) return null;
  return (await db.query<ContentItem>(`SELECT * FROM content_items WHERE user_id = $1 AND id = $2`, [userId, id]))[0] ?? null;
}
export async function updateContent(db: Db, userId: string, id: string, c: { project_id: string; title: string; body: string; notes: string; style: string; source_links: string[]; platforms: string[] }) {
  if (!(await getProject(db, userId, c.project_id))) throw new Error("Projekt nicht gefunden");
  await db.query(
    `UPDATE content_items SET project_id=$3, title=$4, body=$5, notes=$6, style=$7, source_links=$8, platforms=$9, updated_at=now() WHERE user_id=$1 AND id=$2`,
    [userId, id, c.project_id, c.title, c.body, c.notes, c.style, c.source_links, c.platforms],
  );
}
export async function setContentAnalysis(db: Db, userId: string, id: string, analysis: unknown) {
  await db.query(`UPDATE content_items SET analysis = $3, updated_at = now() WHERE user_id = $1 AND id = $2`, [userId, id, JSON.stringify(analysis)]);
}
export async function deleteContent(db: Db, userId: string, id: string) {
  await db.query(`DELETE FROM content_items WHERE user_id = $1 AND id = $2`, [userId, id]);
}
export async function listContent(db: Db, userId: string, opts: { status?: string; projectId?: string; limit?: number } = {}) {
  const where = ["c.user_id = $1"]; const params: unknown[] = [userId];
  if (opts.status) { params.push(opts.status); where.push(`c.status = $${params.length}`); }
  if (opts.projectId) { params.push(opts.projectId); where.push(`c.project_id = $${params.length}`); }
  params.push(opts.limit ?? 100);
  return db.query<ContentItem & { project_name: string }>(
    `SELECT c.*, p.name AS project_name FROM content_items c JOIN projects p ON p.id = c.project_id WHERE ${where.join(" AND ")} ORDER BY c.updated_at DESC LIMIT $${params.length}`, params);
}
export async function attachMedia(db: Db, userId: string, contentId: string, mediaIds: string[]) {
  const content = await getContent(db, userId, contentId);
  if (!content) throw new Error("Inhalt nicht gefunden");
  let pos = Number((await db.query<{ n: number }>(`SELECT COALESCE(MAX(position), -1) + 1 AS n FROM content_media WHERE content_id = $1`, [contentId]))[0].n);
  for (const mid of mediaIds) {
    if (!(await getMedia(db, userId, mid))) continue; // fremde Medien werden ignoriert
    await db.query(`INSERT INTO content_media(content_id, media_id, position) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, [contentId, mid, pos++]);
  }
}
export async function detachMedia(db: Db, userId: string, contentId: string, mediaId: string) {
  if (!(await getContent(db, userId, contentId))) return;
  await db.query(`DELETE FROM content_media WHERE content_id = $1 AND media_id = $2`, [contentId, mediaId]);
}
export async function contentMedia(db: Db, userId: string, contentId: string) {
  return db.query<MediaAsset>(
    `SELECT m.* FROM content_media cm JOIN media_assets m ON m.id = cm.media_id WHERE cm.content_id = $1 AND m.user_id = $2 ORDER BY cm.position`, [contentId, userId]);
}
export async function listVariants(db: Db, userId: string, contentId: string) {
  return db.query<Variant>(`SELECT * FROM post_variants WHERE user_id = $1 AND content_id = $2 ORDER BY platform, format`, [userId, contentId]);
}
export async function getVariant(db: Db, userId: string, id: string) {
  if (!isUuid(id)) return null;
  return (await db.query<Variant>(`SELECT * FROM post_variants WHERE user_id = $1 AND id = $2`, [userId, id]))[0] ?? null;
}
export async function upsertVariant(db: Db, userId: string, contentId: string, v: { platform: string; format: string; title: string; caption: string; hashtags: string[]; generated_by: string }) {
  return (await db.query<Variant>(
    `INSERT INTO post_variants(content_id, user_id, platform, format, title, caption, hashtags, generated_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT (content_id, platform, format) DO UPDATE SET title = EXCLUDED.title, caption = EXCLUDED.caption, hashtags = EXCLUDED.hashtags,
       generated_by = EXCLUDED.generated_by, check_acknowledged = '{}', updated_at = now()
     RETURNING *`, [contentId, userId, v.platform, v.format, v.title, v.caption, v.hashtags, v.generated_by]))[0];
}
export async function updateVariantText(db: Db, userId: string, id: string, v: { title: string; caption: string; hashtags: string[] }) {
  // Jede Textänderung setzt bestätigte Prüfhinweise zurück.
  await db.query(`UPDATE post_variants SET title=$3, caption=$4, hashtags=$5, check_acknowledged='{}', updated_at=now() WHERE user_id=$1 AND id=$2`, [userId, id, v.title, v.caption, v.hashtags]);
}
export async function setAcknowledged(db: Db, userId: string, id: string, ids: string[]) {
  await db.query(`UPDATE post_variants SET check_acknowledged = $3 WHERE user_id = $1 AND id = $2`, [userId, id, ids]);
}
export async function deleteVariant(db: Db, userId: string, id: string) {
  await db.query(`DELETE FROM post_variants WHERE user_id = $1 AND id = $2`, [userId, id]);
}

// ---------- Konten ----------
export async function listAccounts(db: Db, userId: string) {
  return db.query<SocialAccount>(`SELECT * FROM social_accounts WHERE user_id = $1 ORDER BY platform, created_at`, [userId]);
}
export async function getAccount(db: Db, userId: string, id: string) {
  if (!isUuid(id)) return null;
  return (await db.query<SocialAccount>(`SELECT * FROM social_accounts WHERE user_id = $1 AND id = $2`, [userId, id]))[0] ?? null;
}

// ---------- Einwilligungen ----------
export async function getConsents(db: Db, userId: string) {
  const rows = await db.query<{ kind: string; granted: boolean }>(`SELECT kind, granted FROM user_consents WHERE user_id = $1`, [userId]);
  return Object.fromEntries(rows.map((r) => [r.kind, r.granted])) as Partial<Record<"ai_processing" | "model_training" | "content_memory", boolean>>;
}
export async function setConsent(db: Db, userId: string, kind: string, granted: boolean) {
  await db.query(`INSERT INTO user_consents(user_id, kind, granted) VALUES ($1,$2,$3) ON CONFLICT (user_id, kind) DO UPDATE SET granted = EXCLUDED.granted, updated_at = now()`, [userId, kind, granted]);
}

// ---------- Hilfen ----------
export function isUuid(s: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
}
export function splitList(s: string | null | undefined): string[] {
  return (s ?? "").split(/[\n,]+/).map((x) => x.trim()).filter(Boolean);
}
