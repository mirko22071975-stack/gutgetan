import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listContent, listProjects } from "@/lib/repo";
import { PLATFORMS } from "@/lib/platforms/catalog";
import { rescheduleJobAction } from "@/app/actions/publish";
import { JobStatus, PlatformBadge } from "@/components/ui";
import { ScheduleInput } from "@/components/ClientBits";
import { Notice } from "@/components/Notice";

export const metadata = { title: "Redaktionskalender" };

interface Row { id: string; status: string; platform: string; at: string; content_id: string; title: string; project_id: string }
type View = "month" | "week" | "day";
const TZ = "Europe/Berlin";
const dayKey = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: TZ }).format(d);

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ view?: string; date?: string; platform?: string; project?: string; note?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const view: View = sp.view === "week" || sp.view === "day" ? sp.view : "month";
  const base = sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? new Date(`${sp.date}T12:00:00`) : new Date();
  const db = await getDb();
  const projects = await listProjects(db, user.id);

  let start: Date, end: Date;
  if (view === "month") { start = new Date(base.getFullYear(), base.getMonth(), 1); end = new Date(base.getFullYear(), base.getMonth() + 1, 1); }
  else if (view === "week") { const wd = (base.getDay() + 6) % 7; start = new Date(base.getFullYear(), base.getMonth(), base.getDate() - wd); end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7); }
  else { start = new Date(base.getFullYear(), base.getMonth(), base.getDate()); end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1); }

  const params: unknown[] = [user.id, start.toISOString(), end.toISOString()];
  let filter = "";
  if (sp.platform && PLATFORMS.some((p) => p.id === sp.platform)) { params.push(sp.platform); filter += ` AND j.platform = $${params.length}`; }
  if (sp.project && projects.some((p) => p.id === sp.project)) { params.push(sp.project); filter += ` AND c.project_id = $${params.length}`; }
  const rows = await db.query<Row>(
    `SELECT j.id, j.status, j.platform, COALESCE(j.scheduled_at, j.finished_at, j.created_at) AS at, c.id AS content_id, c.project_id,
            COALESCE(NULLIF(c.title,''), left(c.body, 50)) AS title
       FROM publish_jobs j JOIN post_variants v ON v.id = j.variant_id JOIN content_items c ON c.id = v.content_id
      WHERE j.user_id = $1 AND COALESCE(j.scheduled_at, j.finished_at, j.created_at) >= $2 AND COALESCE(j.scheduled_at, j.finished_at, j.created_at) < $3 ${filter}
      ORDER BY at`, params);
  const drafts = await listContent(db, user.id, { status: "draft", limit: 10, projectId: projects.find((p) => p.id === sp.project)?.id });

  const byDay = new Map<string, Row[]>();
  rows.forEach((r) => { const k = dayKey(new Date(r.at)); byDay.set(k, [...(byDay.get(k) ?? []), r]); });
  const days: Date[] = [];
  const gridStart = view === "month" ? new Date(start.getFullYear(), start.getMonth(), start.getDate() - ((start.getDay() + 6) % 7)) : start;
  const count = view === "month" ? Math.ceil((((start.getDay() + 6) % 7) + new Date(end.getTime() - 1).getDate()) / 7) * 7 : view === "week" ? 7 : 1;
  for (let i = 0; i < count; i++) days.push(new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i));

  const shift = (n: number) => { const d = new Date(base); if (view === "month") d.setMonth(d.getMonth() + n); else d.setDate(d.getDate() + n * (view === "week" ? 7 : 1)); return dayKey(d); };
  const qs = (o: Record<string, string | undefined>) => "?" + new URLSearchParams(Object.entries({ view, date: dayKey(base), platform: sp.platform, project: sp.project, ...o }).filter(([, v]) => v) as [string, string][]).toString();
  const title = view === "month" ? new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric" }).format(base) : view === "week" ? `Woche ab ${new Intl.DateTimeFormat("de-DE", { dateStyle: "medium" }).format(start)}` : new Intl.DateTimeFormat("de-DE", { dateStyle: "full" }).format(base);
  const today = dayKey(new Date());

  return (
    <div className="space-y-5">
      <h1 className="page-title">Redaktionskalender</h1>
      <Notice text={sp.note} tone="warn" />
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-2xl bg-surface-2 p-1">
          {(["day", "week", "month"] as View[]).map((v) => <Link key={v} href={qs({ view: v })} className={`rounded-xl px-4 py-2 text-sm font-semibold ${view === v ? "bg-surface shadow-sm" : "text-muted"}`}>{v === "day" ? "Tag" : v === "week" ? "Woche" : "Monat"}</Link>)}
        </div>
        <Link className="btn btn-small" href={qs({ date: shift(-1) })} aria-label="Zurück">‹</Link>
        <Link className="btn btn-small" href={qs({ date: dayKey(new Date()) })}>Heute</Link>
        <Link className="btn btn-small" href={qs({ date: shift(1) })} aria-label="Weiter">›</Link>
        <span className="font-semibold">{title}</span>
      </div>
      <form className="flex flex-wrap gap-2">
        <input type="hidden" name="view" value={view} /><input type="hidden" name="date" value={dayKey(base)} />
        <select name="platform" defaultValue={sp.platform ?? ""} className="input max-w-48" aria-label="Plattform"><option value="">Alle Plattformen</option>{PLATFORMS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <select name="project" defaultValue={sp.project ?? ""} className="input max-w-56" aria-label="Projekt"><option value="">Alle Projekte</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <button className="btn btn-small">Filtern</button>
      </form>

      {view === "month" && (
        <div className="overflow-x-auto">
          <div className="grid min-w-[42rem] grid-cols-7 gap-1 text-sm">
            {["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((d) => <div key={d} className="p-1 text-center font-semibold text-muted">{d}</div>)}
            {days.map((d) => {
              const k = dayKey(d); const items = byDay.get(k) ?? []; const other = d.getMonth() !== base.getMonth();
              return (
                <Link key={k} href={qs({ view: "day", date: k })} className={`min-h-24 rounded-xl border p-1.5 ${k === today ? "border-accent" : "border-border"} ${other ? "opacity-50" : "bg-surface"}`}>
                  <span className="text-xs font-semibold">{d.getDate()}</span>
                  <ul className="mt-1 space-y-0.5">
                    {items.slice(0, 3).map((r) => <li key={r.id} className="flex items-center gap-1 truncate text-xs"><span className="inline-block size-2 shrink-0 rounded-full" style={{ background: PLATFORMS.find((p) => p.id === r.platform)?.color }} />{r.title}</li>)}
                    {items.length > 3 && <li className="text-xs text-muted">+{items.length - 3} weitere</li>}
                  </ul>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {view !== "month" && (
        <div className="space-y-3">
          {days.map((d) => {
            const k = dayKey(d); const items = byDay.get(k) ?? [];
            return (
              <section key={k} className="card">
                <h2 className="mb-2 font-semibold">{new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "long" }).format(d)}</h2>
                {items.length === 0 ? <p className="text-sm text-muted">Keine Einträge.</p> : (
                  <ul className="divide-y divide-border">
                    {items.map((r) => (
                      <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                        <div className="flex items-center gap-2"><span className="text-sm text-muted">{new Intl.DateTimeFormat("de-DE", { timeStyle: "short", timeZone: TZ }).format(new Date(r.at))}</span><Link className="font-semibold hover:underline" href={`/content/${r.content_id}/publish`}>{r.title}</Link></div>
                        <div className="flex items-center gap-2"><PlatformBadge id={r.platform} /><JobStatus status={r.status} /></div>
                        {r.status === "scheduled" && (
                          <form action={rescheduleJobAction.bind(null, r.id)} className="flex w-full flex-wrap items-end gap-2">
                            <input type="hidden" name="back" value={`/calendar${qs({})}`} />
                            <div className="min-w-56"><ScheduleInput name="when" /></div>
                            <button className="btn btn-small">Verschieben</button>
                          </form>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      <section className="card">
        <h2 className="section-title">Entwürfe ohne Termin</h2>
        {drafts.length === 0 ? <p className="text-sm text-muted">Keine Entwürfe.</p> : (
          <ul className="space-y-1">{drafts.map((c) => <li key={c.id}><Link className="link" href={`/content/${c.id}`}>{c.title || c.body.slice(0, 60) || "Ohne Titel"}</Link> <span className="text-sm text-muted">· {c.project_name}</span></li>)}</ul>
        )}
        <p className="hint mt-3">Wiederkehrende Erinnerungen und die Kampagnenübersicht folgen in Phase 2.</p>
      </section>
    </div>
  );
}
