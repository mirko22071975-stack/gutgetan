import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listMedia, listProjects } from "@/lib/repo";
import { MediaMeta, MediaPreview } from "@/components/MediaPreview";
import { MediaLibraryUpload } from "@/components/MediaLibraryUpload";
import { EmptyState, formatDate } from "@/components/ui";
import { deleteMediaAction, updateMediaAction } from "@/app/actions/media";
import { Icon } from "@/components/Icon";

export const metadata = { title: "Medienbibliothek" };

const KINDS: Record<string, string> = { video: "Videos", image: "Bilder", audio: "Audio", document: "Dokumente", text: "Texte/Untertitel", other: "Sonstiges" };
const ROLES: Record<string, string> = { original: "Original", edited: "Bearbeitet", thumbnail: "Vorschaubild", logo: "Logo", subtitle: "Untertitel", recipe_card: "Rezeptkarte", template: "Vorlage", source: "Quelle", other: "Sonstiges" };

export default async function MediaPage({ searchParams }: { searchParams: Promise<{ q?: string; kind?: string; project?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const db = await getDb();
  const [media, projects] = await Promise.all([
    listMedia(db, user.id, { q: sp.q?.slice(0, 100), kind: sp.kind && KINDS[sp.kind] ? sp.kind : undefined, projectId: projects_valid(sp.project) }),
    listProjects(db, user.id),
  ]);
  const projectName = (id: string | null) => projects.find((p) => p.id === id)?.name;

  return (
    <div className="space-y-6">
      <h1 className="page-title">Medienbibliothek</h1>
      <MediaLibraryUpload />
      <form className="card grid gap-3 sm:grid-cols-[1fr_12rem_14rem_auto]" role="search">
        <input name="q" defaultValue={sp.q} className="input" placeholder="Suche nach Name oder Tag" aria-label="Suche" />
        <select name="kind" defaultValue={sp.kind ?? ""} className="input" aria-label="Medientyp"><option value="">Alle Typen</option>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select name="project" defaultValue={sp.project ?? ""} className="input" aria-label="Projekt"><option value="">Alle Projekte</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <button className="btn">Filtern</button>
      </form>
      {media.length === 0 ? <EmptyState title="Keine Medien gefunden" /> : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {media.map((m) => (
            <li key={m.id} className="card flex flex-col gap-3 p-3">
              <div className="aspect-video overflow-hidden rounded-xl bg-surface-2"><MediaPreview m={m} controls={m.kind === "video" || m.kind === "audio"} /></div>
              <div>
                <p className="truncate font-semibold" title={m.original_name}>{m.original_name}</p>
                <MediaMeta m={m} />
                <p className="text-xs text-muted">{formatDate(m.created_at)}{projectName(m.project_id) ? ` · ${projectName(m.project_id)}` : ""}</p>
              </div>
              <details>
                <summary className="cursor-pointer text-sm font-semibold text-accent">Bearbeiten</summary>
                <form action={updateMediaAction.bind(null, m.id)} className="mt-2 space-y-2">
                  <input name="tags" defaultValue={m.tags.join(", ")} className="input" placeholder="Tags, mit Komma getrennt" aria-label="Tags" />
                  <select name="project_id" defaultValue={m.project_id ?? ""} className="input" aria-label="Projekt"><option value="">Kein Projekt</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
                  <select name="role" defaultValue={m.role} className="input" aria-label="Verwendung">{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                  <div className="flex flex-wrap gap-2">
                    <button className="btn btn-small">Speichern</button>
                    <a href={`/api/media/${m.id}?download=1`} className="btn btn-small">Herunterladen</a>
                    <button formAction={deleteMediaAction.bind(null, m.id)} className="btn btn-small btn-danger"><Icon name="trash" size={16} />Löschen</button>
                  </div>
                </form>
              </details>
              {m.tags.length > 0 && <p className="flex flex-wrap gap-1">{m.tags.map((t) => <span key={t} className="badge badge-grey">{t}</span>)}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function projects_valid(id?: string) {
  return id && /^[0-9a-f-]{36}$/i.test(id) ? id : undefined;
}
