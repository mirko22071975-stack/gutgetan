import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import { SESSION_COOKIE, userFromToken } from "@/lib/auth";
import { audit } from "@/lib/audit";

export const runtime = "nodejs";

/** DSGVO-Datenexport (Art. 20): alle eigenen Daten als JSON – ohne Passwort-Hash und ohne Plattform-Token. */
export async function GET() {
  const db = await getDb();
  const user = await userFromToken(db, (await cookies()).get(SESSION_COOKIE)?.value);
  if (!user) return new Response("Nicht angemeldet", { status: 401 });
  const q = (sql: string) => db.query(sql, [user.id]);
  const data = {
    exported_at: new Date().toISOString(),
    user: (await q(`SELECT id, email, display_name, locale, theme, plan, created_at FROM users WHERE id = $1`))[0],
    consents: await q(`SELECT kind, granted, updated_at FROM user_consents WHERE user_id = $1`),
    projects: await q(`SELECT * FROM projects WHERE user_id = $1`),
    memory: await q(`SELECT * FROM memory_entries WHERE user_id = $1`),
    content: await q(`SELECT * FROM content_items WHERE user_id = $1`),
    variants: await q(`SELECT * FROM post_variants WHERE user_id = $1`),
    media: await q(`SELECT id, project_id, kind, role, original_name, mime_type, size_bytes, sha256, width, height, duration_sec, tags, created_at FROM media_assets WHERE user_id = $1`),
    social_accounts: await q(`SELECT id, platform, external_account_id, display_name, scopes, status, created_at FROM social_accounts WHERE user_id = $1`),
    publish_jobs: await q(`SELECT id, variant_id, platform, mode, status, visibility, scheduled_at, external_post_id, external_url, confirmed_manually, finished_at, created_at FROM publish_jobs WHERE user_id = $1`),
    note: "Mediendateien können in der Medienbibliothek einzeln heruntergeladen werden.",
  };
  await audit(db, user.id, "data_export");
  return new Response(JSON.stringify(data, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="postpilot-export-${new Date().toISOString().slice(0, 10)}.json"`, "Cache-Control": "no-store" },
  });
}
