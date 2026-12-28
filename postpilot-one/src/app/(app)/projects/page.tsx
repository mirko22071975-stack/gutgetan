import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listProjects } from "@/lib/repo";
import { Icon } from "@/components/Icon";
import { EmptyState } from "@/components/ui";

export const metadata = { title: "Projekte" };

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ limit?: string }> }) {
  const user = await requireUser();
  const db = await getDb();
  const projects = await listProjects(db, user.id);
  const sp = await searchParams;
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="page-title">Projekte</h1>
        <Link href="/projects/new" className="btn btn-primary"><Icon name="plus" />Neues Projekt</Link>
      </div>
      {sp.limit && <p role="alert" className="rounded-xl bg-warn-bg p-3 text-warn">Dein Tarif erlaubt keine weiteren Projekte.</p>}
      <p className="text-muted">Jedes Projekt hat eigenen Stil, eigene Hashtags, eigenes Content-Gedächtnis. Inhalte verschiedener Projekte werden nicht vermischt.</p>
      {projects.length === 0 ? <EmptyState title="Noch kein Projekt" text="Lege z. B. „Sir Gärt – Sauerteig und Backen“ oder „Gesundheitscoaching“ an."><Link href="/projects/new" className="btn btn-primary">Projekt anlegen</Link></EmptyState> : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => (
            <li key={p.id}>
              <Link href={`/projects/${p.id}`} className="card block h-full hover:border-accent">
                <span className="mb-3 block h-2 w-16 rounded-full" style={{ background: `linear-gradient(90deg, ${p.color_primary}, ${p.color_accent})` }} />
                <h2 className="card-title">{p.name}</h2>
                {p.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{p.description}</p>}
                {p.hashtags.length > 0 && <p className="mt-2 truncate text-sm text-accent">{p.hashtags.slice(0, 5).map((h) => `#${h}`).join(" ")}</p>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
