import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getConsents, listAccounts, listProjects } from "@/lib/repo";
import { PLATFORMS } from "@/lib/platforms/catalog";
import { aiConfigured } from "@/lib/env";
import { QuickMode } from "@/components/QuickMode";
import { createEmptyContentAction } from "@/app/actions/content";
import { Icon } from "@/components/Icon";

export const metadata = { title: "Content erstellen" };

export default async function CreatePage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const db = await getDb();
  const [projects, accounts, consents] = await Promise.all([listProjects(db, user.id), listAccounts(db, user.id), getConsents(db, user.id)]);
  const editor = sp.mode === "editor";
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="page-title">Content erstellen</h1>
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-surface-2 p-1.5" role="tablist">
        <Link href="/create?mode=quick" role="tab" aria-selected={!editor} className={`flex min-h-12 items-center justify-center gap-2 rounded-xl font-semibold ${!editor ? "bg-surface shadow-sm" : "text-muted"}`}><Icon name="bolt" size={18} />Schnellmodus</Link>
        <Link href="/create?mode=editor" role="tab" aria-selected={editor} className={`flex min-h-12 items-center justify-center gap-2 rounded-xl font-semibold ${editor ? "bg-surface shadow-sm" : "text-muted"}`}><Icon name="list" size={18} />Ausführlicher Editor</Link>
      </div>
      {!editor ? (
        <QuickMode
          projects={projects.map((p) => ({ id: p.id, name: p.name, default_platforms: p.default_platforms }))}
          platforms={PLATFORMS.map((p) => ({ id: p.id, name: p.name, color: p.color, publishing: p.publishing, connected: accounts.some((a) => a.platform === p.id && a.status === "connected") }))}
          aiAvailable={aiConfigured()}
          aiConsent={Boolean(consents.ai_processing)}
        />
      ) : projects.length === 0 ? (
        <div className="card"><p>Bitte zuerst ein Projekt anlegen.</p><Link className="btn btn-primary mt-3" href="/projects/new">Projekt anlegen</Link></div>
      ) : (
        <form action={createEmptyContentAction} className="card space-y-4">
          <p className="text-muted">Im Editor kombinierst du Videos, Bilder, Texte, Sprachnachrichten, Dokumente und Quellen, erstellst Plattform-Varianten und speicherst Entwürfe.</p>
          <div>
            <label className="label" htmlFor="project_id">Projekt</label>
            <select id="project_id" name="project_id" className="input">{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          </div>
          <button className="btn btn-primary">Neuen Entwurf anlegen</button>
        </form>
      )}
    </div>
  );
}
