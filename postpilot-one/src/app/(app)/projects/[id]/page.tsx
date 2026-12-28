import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getProject, listContent, listMemory } from "@/lib/repo";
import { ProjectForm } from "@/components/ProjectForm";
import { addMemoryAction, clearMemoryAction, deleteMemoryAction, deleteProjectAction, updateMemoryAction, updateProjectAction } from "@/app/actions/projects";
import { ContentStatus, EmptyState, formatDate } from "@/components/ui";
import { Icon } from "@/components/Icon";

const KIND_LABEL: Record<string, string> = { style: "Schreibstil", topic: "Thema", fact: "Fachinformation", recipe: "Rezept", source: "Verifizierte Quelle", brand: "Marke/Kooperation", phrase: "Formulierung", published: "Veröffentlichter Beitrag" };
const SOURCE_LABEL: Record<string, string> = { user_input: "Eigene Eingabe", confirmed_post: "Bestätigter Beitrag", document: "Dokument" };

export default async function ProjectDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser();
  const db = await getDb();
  const project = await getProject(db, user.id, id);
  if (!project) notFound();
  const [memory, posts] = await Promise.all([listMemory(db, user.id, id), listContent(db, user.id, { projectId: id, limit: 10 })]);

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <Link href="/projects" className="link text-sm">← Alle Projekte</Link>
        <h1 className="page-title mt-2">{project.name}</h1>
        {(sp.saved || sp.created) && <p role="status" className="mt-3 rounded-xl bg-ok-bg p-3 font-semibold text-ok">{sp.created ? "Projekt angelegt." : "Gespeichert."}</p>}
      </div>

      <section aria-labelledby="mem" className="space-y-4">
        <div className="flex items-center gap-2"><Icon name="brain" className="text-accent" /><h2 id="mem" className="text-xl font-bold">Content-Gedächtnis</h2></div>
        <p className="text-muted">Was PostPilot über dieses Projekt weiß – nur aus deinen Eingaben, bestätigten Beiträgen und Dokumenten, jeweils mit Herkunft. Du kannst alles einsehen, ändern und löschen. Die Daten werden nicht zum allgemeinen Modelltraining verwendet.</p>
        <form action={addMemoryAction.bind(null, id)} className="card space-y-3">
          <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
            <div>
              <label className="label" htmlFor="kind">Art</label>
              <select id="kind" name="kind" className="input">{Object.entries(KIND_LABEL).filter(([k]) => k !== "published").map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </div>
            <div><label className="label" htmlFor="source_ref">Herkunft / Quelle</label><input id="source_ref" name="source_ref" className="input" placeholder="z. B. Link, Buch, eigenes Rezeptheft" /></div>
          </div>
          <div><label className="label" htmlFor="content">Information</label><textarea id="content" name="content" required className="input" placeholder="z. B. „Mein Roggensauer: 100 g Roggenvollkornmehl, 100 g Wasser, 12 h bei 26 °C“" /></div>
          <button className="btn btn-primary">Ins Gedächtnis übernehmen</button>
        </form>
        {memory.length === 0 ? <EmptyState title="Das Gedächtnis ist leer" text="Ergänze Schreibstil, Rezepte, Fachinformationen oder verifizierte Quellen." /> : (
          <ul className="space-y-3">
            {memory.map((m) => (
              <li key={m.id} className="card">
                <form action={updateMemoryAction.bind(null, id, m.id)} className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <select name="kind" defaultValue={m.kind} className="rounded-lg border border-border bg-surface px-2 py-1" aria-label="Art">{Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                    <span className="badge badge-grey">Herkunft: {SOURCE_LABEL[m.source_type] ?? m.source_type}{m.source_ref ? ` – ${m.source_ref}` : ""}</span>
                    <span className="text-muted">{formatDate(m.updated_at, false)}</span>
                  </div>
                  <textarea name="content" defaultValue={m.content} className="input" aria-label="Inhalt" />
                  <div className="flex gap-2">
                    <button className="btn btn-small">Speichern</button>
                    <button formAction={deleteMemoryAction.bind(null, id, m.id)} className="btn btn-small btn-danger"><Icon name="trash" size={16} />Löschen</button>
                  </div>
                </form>
              </li>
            ))}
          </ul>
        )}
        {memory.length > 0 && (
          <form action={clearMemoryAction.bind(null, id)}>
            <button className="btn btn-danger btn-small">Gesamtes Gedächtnis dieses Projekts löschen</button>
          </form>
        )}
      </section>

      <section aria-labelledby="posts">
        <h2 id="posts" className="section-title">Bisherige Beiträge</h2>
        {posts.length === 0 ? <p className="text-muted">Noch keine Beiträge.</p> : (
          <ul className="card divide-y divide-border">
            {posts.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                <Link href={`/content/${c.id}`} className="min-w-0 truncate font-semibold hover:underline">{c.title || c.body.slice(0, 60) || "Ohne Titel"}</Link>
                <ContentStatus status={c.status} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="edit">
        <h2 id="edit" className="mb-3 text-xl font-bold">Projekt bearbeiten</h2>
        <ProjectForm project={project} action={updateProjectAction.bind(null, id)} submitLabel="Änderungen speichern" />
      </section>

      <section className="card border-bad">
        <h2 className="card-title text-bad">Projekt löschen</h2>
        <p className="mt-1 text-sm text-muted">Löscht das Projekt mit allen Beiträgen, Varianten und Gedächtnis-Einträgen. Medien bleiben in der Bibliothek.</p>
        {sp.deleteError && <p role="alert" className="mt-2 text-sm font-semibold text-bad">Bitte zur Bestätigung LÖSCHEN eingeben.</p>}
        <form action={deleteProjectAction.bind(null, id)} className="mt-3 flex flex-wrap gap-2">
          <input name="confirm" className="input max-w-52" placeholder="LÖSCHEN eingeben" aria-label="Bestätigung" />
          <button className="btn btn-danger">Endgültig löschen</button>
        </form>
      </section>
    </div>
  );
}
