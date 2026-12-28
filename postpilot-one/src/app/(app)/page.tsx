import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listAccounts, listContent, listProjects } from "@/lib/repo";
import { PLATFORMS } from "@/lib/platforms/catalog";
import { Icon } from "@/components/Icon";
import { ContentStatus, EmptyState, JobStatus, PlatformBadge, formatDate } from "@/components/ui";

export const metadata = { title: "Übersicht" };

interface JobRow { id: string; status: string; platform: string; scheduled_at: string | null; updated_at: string; content_id: string; content_title: string; last_error: string | null; external_url: string | null }

export default async function Dashboard() {
  const user = await requireUser();
  const db = await getDb();
  const [projects, drafts, accounts] = await Promise.all([
    listProjects(db, user.id),
    listContent(db, user.id, { status: "draft", limit: 5 }),
    listAccounts(db, user.id),
  ]);
  const jobs = await db.query<JobRow>(
    `SELECT j.id, j.status, j.platform, j.scheduled_at, j.updated_at, j.last_error, j.external_url, c.id AS content_id, COALESCE(NULLIF(c.title,''), left(c.body, 60)) AS content_title
       FROM publish_jobs j JOIN post_variants v ON v.id = j.variant_id JOIN content_items c ON c.id = v.content_id
      WHERE j.user_id = $1 ORDER BY j.updated_at DESC LIMIT 40`, [user.id]);
  const scheduled = jobs.filter((j) => j.status === "scheduled").sort((a, b) => (a.scheduled_at ?? "").localeCompare(b.scheduled_at ?? ""));
  const recent = jobs.filter((j) => j.status !== "scheduled").slice(0, 6);
  const published30 = (await db.query<{ platform: string; n: number }>(
    `SELECT platform, count(*)::int AS n FROM publish_jobs WHERE user_id = $1 AND status = 'published' AND finished_at > now() - interval '30 days' GROUP BY platform`, [user.id]));

  const tasks: { text: string; href: string; tone: "red" | "yellow" }[] = [];
  if (projects.length === 0) tasks.push({ text: "Lege dein erstes Projekt an – es speichert Stil, Hashtags und Signatur.", href: "/projects/new", tone: "yellow" });
  jobs.filter((j) => j.status === "failed").forEach((j) => tasks.push({ text: `Fehlgeschlagen auf ${PLATFORMS.find((p) => p.id === j.platform)?.name}: „${j.content_title}“`, href: `/content/${j.content_id}/publish`, tone: "red" }));
  jobs.filter((j) => j.status === "manual_action_required").forEach((j) => tasks.push({ text: `Manuell veröffentlichen auf ${PLATFORMS.find((p) => p.id === j.platform)?.name}: „${j.content_title}“`, href: `/content/${j.content_id}/publish`, tone: "yellow" }));
  accounts.filter((a) => a.status !== "connected").forEach((a) => tasks.push({ text: `Verbindung zu ${a.display_name} erneuern`, href: "/settings#konten", tone: "yellow" }));

  const hour = Number(new Intl.DateTimeFormat("de-DE", { hour: "numeric", timeZone: "Europe/Berlin" }).format(new Date()));
  const greet = hour < 11 ? "Guten Morgen" : hour < 18 ? "Hallo" : "Guten Abend";

  return (
    <div className="space-y-6">
      <section className="rounded-[var(--radius-card)] bg-gradient-to-br from-[#0b2545] to-[#0f4c5c] p-6 text-white sm:p-8">
        <p className="text-sm font-semibold text-teal-200">Einmal erstellen. Überall veröffentlichen.</p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{greet}{user.display_name ? `, ${user.display_name}` : ""}!</h1>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/create?mode=quick" className="btn border-transparent bg-teal-300 text-[#062029] hover:bg-teal-200"><Icon name="bolt" />Schnellmodus</Link>
          <Link href="/create?mode=editor" className="btn border-white/30 bg-white/10 text-white hover:bg-white/20"><Icon name="plus" />Neuen Beitrag erstellen</Link>
        </div>
      </section>

      {tasks.length > 0 && (
        <section className="card" aria-labelledby="tasks">
          <h2 id="tasks" className="section-title">Offene Aufgaben</h2>
          <ul className="space-y-2">
            {tasks.slice(0, 8).map((t, i) => (
              <li key={i}>
                <Link href={t.href} className="flex items-center gap-3 rounded-xl p-2 hover:bg-surface-2">
                  <Icon name="alert" className={t.tone === "red" ? "text-bad" : "text-warn"} />
                  <span>{t.text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <section className="card" aria-labelledby="planned">
          <h2 id="planned" className="section-title">Geplante Beiträge</h2>
          {scheduled.length === 0 ? <EmptyState title="Nichts geplant" text="Geplante Veröffentlichungen erscheinen hier." /> : (
            <ul className="divide-y divide-border">
              {scheduled.slice(0, 6).map((j) => (
                <li key={j.id} className="flex items-center justify-between gap-3 py-2.5">
                  <Link className="min-w-0 truncate font-semibold hover:underline" href={`/content/${j.content_id}/publish`}>{j.content_title || "Ohne Titel"}</Link>
                  <span className="flex shrink-0 items-center gap-2 text-sm text-muted"><PlatformBadge id={j.platform} />{formatDate(j.scheduled_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card" aria-labelledby="status">
          <h2 id="status" className="section-title">Veröffentlichungsstatus</h2>
          {recent.length === 0 ? <EmptyState title="Noch keine Veröffentlichungen" /> : (
            <ul className="divide-y divide-border">
              {recent.map((j) => (
                <li key={j.id} className="flex items-center justify-between gap-3 py-2.5">
                  <Link className="min-w-0 truncate font-semibold hover:underline" href={`/content/${j.content_id}/publish`}>{j.content_title || "Ohne Titel"}</Link>
                  <span className="flex shrink-0 items-center gap-2"><PlatformBadge id={j.platform} /><JobStatus status={j.status} /></span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card" aria-labelledby="drafts">
          <div className="flex items-center justify-between"><h2 id="drafts" className="section-title">Entwürfe</h2><Link className="link text-sm" href="/content">Alle Beiträge</Link></div>
          {drafts.length === 0 ? <EmptyState title="Keine Entwürfe" /> : (
            <ul className="divide-y divide-border">
              {drafts.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                  <Link className="min-w-0 truncate font-semibold hover:underline" href={`/content/${c.id}`}>{c.title || c.body.slice(0, 60) || "Ohne Titel"}</Link>
                  <span className="flex shrink-0 items-center gap-2 text-sm text-muted">{c.project_name}<ContentStatus status={c.status} /></span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card" aria-labelledby="accounts">
          <div className="flex items-center justify-between"><h2 id="accounts" className="section-title">Verbundene Konten</h2><Link className="link text-sm" href="/settings#konten">Verwalten</Link></div>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {PLATFORMS.map((p) => {
              const acc = accounts.filter((a) => a.platform === p.id);
              return (
                <li key={p.id} className="rounded-xl border border-border p-3">
                  <PlatformBadge id={p.id} />
                  <p className="mt-1.5 text-sm text-muted">
                    {acc.length ? acc.map((a) => a.display_name).join(", ") : p.publishing === "manual" ? "Manuelle Übergabe" : "Nicht verbunden"}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <section className="card" aria-labelledby="kpi">
        <h2 id="kpi" className="section-title">Veröffentlichungen der letzten 30 Tage</h2>
        <p className="mb-3 text-sm text-muted">Gezählt werden nur Veröffentlichungen über PostPilot. Reichweiten und Interaktionen der Plattformen sind noch nicht angebunden.</p>
        {published30.length === 0 ? <p className="text-muted">Noch keine Veröffentlichungen.</p> : (
          <ul className="flex flex-wrap gap-3">
            {published30.map((r) => <li key={r.platform} className="rounded-xl bg-surface-2 px-4 py-3"><PlatformBadge id={r.platform} /><p className="mt-1 text-2xl font-bold">{r.n}</p></li>)}
          </ul>
        )}
      </section>
    </div>
  );
}
