import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { PLATFORMS } from "@/lib/platforms/catalog";

export const metadata = { title: "Statistiken" };

const METRICS = ["Aufrufe", "Reichweite", "Likes", "Kommentare", "Geteilte Inhalte", "Gespeicherte Beiträge", "Follower-Entwicklung", "Link-Klicks"];

export default async function StatsPage() {
  const user = await requireUser();
  const db = await getDb();
  const rows = await db.query<{ platform: string; published: number; manual: number; failed: number }>(
    `SELECT platform, count(*) FILTER (WHERE status = 'published')::int AS published,
            count(*) FILTER (WHERE status = 'published' AND confirmed_manually)::int AS manual,
            count(*) FILTER (WHERE status = 'failed')::int AS failed
       FROM publish_jobs WHERE user_id = $1 GROUP BY platform`, [user.id]);
  return (
    <div className="space-y-6">
      <h1 className="page-title">Statistiken</h1>
      <section className="card">
        <h2 className="section-title">Veröffentlichungen über PostPilot</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr className="border-b border-border text-muted"><th className="py-2">Plattform</th><th>Veröffentlicht</th><th>davon manuell bestätigt</th><th>Fehlgeschlagen</th></tr></thead>
            <tbody>
              {PLATFORMS.map((p) => { const r = rows.find((x) => x.platform === p.id); return (
                <tr key={p.id} className="border-b border-border"><td className="py-2 font-semibold">{p.name}</td><td>{r?.published ?? 0}</td><td>{r?.manual ?? 0}</td><td>{r?.failed ?? 0}</td></tr>
              ); })}
            </tbody>
          </table>
        </div>
      </section>
      <section className="card">
        <h2 className="section-title">Plattform-Kennzahlen</h2>
        <p className="mb-3 text-muted">Diese Kennzahlen sind <strong>nicht verfügbar</strong>: Die Statistik-Schnittstellen der Plattformen sind noch nicht angebunden (geplant für Phase 3). Es werden keine Schätzwerte angezeigt.</p>
        <ul className="flex flex-wrap gap-2">{METRICS.map((m) => <li key={m} className="badge badge-grey">{m}: nicht verfügbar</li>)}</ul>
        <p className="hint mt-3">Verglichen werden später nur gleichartige Kennzahlen (z. B. „Aufrufe“ zählen YouTube und TikTok unterschiedlich).</p>
      </section>
    </div>
  );
}
