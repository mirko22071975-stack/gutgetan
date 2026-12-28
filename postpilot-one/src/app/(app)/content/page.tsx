import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listContent, listProjects } from "@/lib/repo";
import { ContentStatus, EmptyState, PlatformBadge, formatDate } from "@/components/ui";
import { Icon } from "@/components/Icon";

export const metadata = { title: "Beiträge" };
const STATUSES: Record<string, string> = { draft: "Entwürfe", ready: "Bereit", scheduled: "Geplant", partially_published: "Teilweise veröffentlicht", published: "Veröffentlicht" };

export default async function ContentList({ searchParams }: { searchParams: Promise<{ status?: string; project?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const db = await getDb();
  const projects = await listProjects(db, user.id);
  const items = await listContent(db, user.id, { status: sp.status && STATUSES[sp.status] ? sp.status : undefined, projectId: projects.find((p) => p.id === sp.project)?.id });
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3"><h1 className="page-title">Beiträge</h1><Link className="btn btn-primary" href="/create"><Icon name="plus" />Neu</Link></div>
      <form className="card grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <select name="status" defaultValue={sp.status ?? ""} className="input" aria-label="Status"><option value="">Alle Status</option>{Object.entries(STATUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select name="project" defaultValue={sp.project ?? ""} className="input" aria-label="Projekt"><option value="">Alle Projekte</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <button className="btn">Filtern</button>
      </form>
      {items.length === 0 ? <EmptyState title="Keine Beiträge" /> : (
        <ul className="card divide-y divide-border">
          {items.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <Link href={`/content/${c.id}`} className="block truncate font-semibold hover:underline">{c.title || c.body.slice(0, 80) || "Ohne Titel"}</Link>
                <p className="text-sm text-muted">{c.project_name} · {formatDate(c.updated_at)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">{c.platforms.map((p) => <PlatformBadge key={p} id={p} />)}<ContentStatus status={c.status} /></div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
