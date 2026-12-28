import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import * as repo from "@/lib/repo";
import { PLATFORMS, STYLES, formatDef, platform } from "@/lib/platforms/catalog";
import { aiConfigured } from "@/lib/env";
import { analyzeMediaAction, attachExistingMediaAction, deleteContentAction, detachMediaAction, saveContentAction, saveVariantAction } from "@/app/actions/content";
import { MediaMeta, MediaPreview } from "@/components/MediaPreview";
import { ContentMediaAdd } from "@/components/ContentMediaAdd";
import { VariantFields } from "@/components/VariantEditor";
import { Notice } from "@/components/Notice";
import { ContentStatus, PlatformBadge } from "@/components/ui";
import { Icon } from "@/components/Icon";
import type { MediaAnalysis } from "@/lib/ai/types";

export const metadata = { title: "Content-Editor" };

export default async function Editor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ note?: string; saved?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser();
  const db = await getDb();
  const content = await repo.getContent(db, user.id, id);
  if (!content) notFound();
  const [projects, media, variants, library, consents] = await Promise.all([
    repo.listProjects(db, user.id), repo.contentMedia(db, user.id, id), repo.listVariants(db, user.id, id),
    repo.listMedia(db, user.id, { limit: 30 }), repo.getConsents(db, user.id),
  ]);
  const analysis = content.analysis as MediaAnalysis | null;
  const notAttached = library.filter((m) => !media.some((x) => x.id === m.id));
  const aiReady = aiConfigured() && consents.ai_processing;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><Link href="/content" className="link text-sm">← Beiträge</Link><h1 className="page-title mt-1">Content-Editor</h1></div>
        <div className="flex items-center gap-2"><ContentStatus status={content.status} />{variants.length > 0 && <Link href={`/content/${id}/publish`} className="btn btn-primary">Prüfen & veröffentlichen</Link>}</div>
      </div>
      <Notice text={sp.note} tone="warn" />
      {sp.saved && <Notice text="Gespeichert." tone="ok" />}

      <section className="card space-y-4" aria-labelledby="medien">
        <h2 id="medien" className="card-title">Medien</h2>
        {media.length === 0 ? <p className="text-muted">Noch keine Medien angehängt.</p> : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {media.map((m) => (
              <li key={m.id} className="rounded-xl border border-border p-2">
                <div className={`${m.kind === "audio" || m.kind === "document" || m.kind === "text" ? "" : "aspect-video"} overflow-hidden rounded-lg bg-surface-2`}><MediaPreview m={m} controls /></div>
                <div className="mt-2 flex items-start justify-between gap-2">
                  <div className="min-w-0"><p className="truncate text-sm font-semibold">{m.original_name}</p><MediaMeta m={m} /></div>
                  <form action={detachMediaAction.bind(null, id, m.id)}><button className="btn btn-small" aria-label={`${m.original_name} entfernen`}>Entfernen</button></form>
                </div>
              </li>
            ))}
          </ul>
        )}
        <ContentMediaAdd contentId={id} projectId={content.project_id} />
        {notAttached.length > 0 && (
          <details>
            <summary className="cursor-pointer font-semibold text-accent">Aus der Medienbibliothek wählen</summary>
            <form action={attachExistingMediaAction.bind(null, id)} className="mt-3 space-y-3">
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {notAttached.map((m) => (
                  <li key={m.id}>
                    <label className="block cursor-pointer overflow-hidden rounded-xl border-2 border-border has-[:checked]:border-accent">
                      <input type="checkbox" name="media" value={m.id} className="sr-only" />
                      <div className="aspect-square bg-surface-2"><MediaPreview m={m} /></div>
                      <p className="truncate p-1 text-xs">{m.original_name}</p>
                    </label>
                  </li>
                ))}
              </ul>
              <button className="btn btn-small">Ausgewählte anhängen</button>
            </form>
          </details>
        )}
      </section>

      <section className="card space-y-3" id="analyse" aria-labelledby="ana">
        <h2 id="ana" className="card-title">Intelligente Medienanalyse (optional)</h2>
        {!analysis ? (
          <p className="text-muted">Die KI beschreibt sichtbare Inhalte, erkennt Themen und schlägt Titel, Hashtags und ein Vorschaubild vor. Gesprochene Inhalte werden derzeit nicht transkribiert.</p>
        ) : (
          <div className="space-y-2 text-sm">
            <p><strong>Zusammenfassung:</strong> {analysis.summary}</p>
            <p><strong>Sichtbar:</strong> {analysis.visible_content}</p>
            {analysis.topics.length > 0 && <p><strong>Themen:</strong> {analysis.topics.join(", ")}</p>}
            {analysis.title_suggestions.length > 0 && <p><strong>Titelvorschläge:</strong> {analysis.title_suggestions.join(" · ")}</p>}
            {analysis.hashtag_suggestions.length > 0 && <p><strong>Hashtag-Vorschläge:</strong> {analysis.hashtag_suggestions.map((h) => `#${h.replace(/^#/, "")}`).join(" ")}</p>}
            {analysis.thumbnail_frame_index != null && <p><strong>Vorschaubild:</strong> Einzelbild Nr. {analysis.thumbnail_frame_index + 1} von {analysis.frames} wirkt am geeignetsten.</p>}
            {analysis.is_recipe && (
              <div><strong>Rezept – erkannte Zutaten:</strong>
                <ul className="ml-5 list-disc">{analysis.recipe_ingredients.map((i, k) => <li key={k}>{i.name}: {i.amount ?? <span className="badge badge-yellow">Menge unbekannt – bitte ergänzen</span>}</li>)}</ul>
              </div>
            )}
            {analysis.uncertain.length > 0 && <div className="rounded-xl bg-warn-bg p-3 text-warn"><strong>Nicht sicher erkennbar – bitte ergänzen:</strong><ul className="ml-5 list-disc">{analysis.uncertain.map((u, k) => <li key={k}>{u}</li>)}</ul></div>}
            <p className="text-muted">{analysis.transcript_note}</p>
          </div>
        )}
        <form action={analyzeMediaAction.bind(null, id)}>
          <button className="btn btn-small" disabled={!aiReady || media.length === 0}><Icon name="sparkle" size={18} />{analysis ? "Erneut analysieren" : "Medien analysieren"}</button>
          {!aiReady && <p className="hint">{aiConfigured() ? "Benötigt deine Einwilligung zur KI-Verarbeitung (Einstellungen)." : "KI ist nicht eingerichtet."}</p>}
        </form>
      </section>

      <form action={saveContentAction.bind(null, id)} className="card space-y-4" aria-labelledby="inhalt">
        <h2 id="inhalt" className="card-title">Zentraler Inhalt</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="project_id">Projekt</label><select id="project_id" name="project_id" defaultValue={content.project_id} className="input">{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
          <div><label className="label" htmlFor="style">Schreibstil</label><select id="style" name="style" defaultValue={content.style} className="input">{STYLES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></div>
        </div>
        <div><label className="label" htmlFor="title">Titel</label><input id="title" name="title" defaultValue={content.title} className="input" /></div>
        <div><label className="label" htmlFor="body">Beschreibung / Kernaussage</label><textarea id="body" name="body" defaultValue={content.body} className="input min-h-40" placeholder="Was möchtest du sagen? Erwähnungen (@name) und Links kannst du direkt einfügen." /></div>
        <div><label className="label" htmlFor="notes">Interne Notizen (werden nicht veröffentlicht)</label><textarea id="notes" name="notes" defaultValue={content.notes} className="input" /></div>
        <div><label className="label" htmlFor="source_links">Quellen und Links</label><textarea id="source_links" name="source_links" defaultValue={content.source_links.join("\n")} className="input" placeholder="https://… (eine pro Zeile)" /><p className="hint">Quellen werden im Content-Check berücksichtigt. Ihr Inhalt wird nicht automatisch geprüft.</p></div>
        <fieldset>
          <legend className="label">Plattformen</legend>
          <div className="flex flex-wrap gap-2">
            {PLATFORMS.map((p) => <label key={p.id} className="chip"><input type="checkbox" name="platforms" value={p.id} defaultChecked={content.platforms.includes(p.id)} className="size-4" />{p.name}</label>)}
          </div>
        </fieldset>
        <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="use_ai" defaultChecked={Boolean(aiReady)} disabled={!aiReady} className="size-5" />Texte mit KI formulieren {aiReady ? "" : "(nicht verfügbar – Vorlage ohne KI)"}</label>
        <div className="flex flex-wrap gap-2">
          <button className="btn">Entwurf speichern</button>
          <button name="then" value="generate" className="btn btn-primary"><Icon name="sparkle" size={18} />Speichern & Plattform-Texte erstellen</button>
        </div>
        {variants.length > 0 && <p className="hint">Erneutes Erstellen ersetzt die Texte der noch nicht veröffentlichten Varianten.</p>}
      </form>

      <section id="varianten" className="space-y-4" aria-labelledby="var">
        <h2 id="var" className="text-xl font-bold">Plattform-Varianten</h2>
        {variants.length === 0 ? <p className="text-muted">Noch keine Varianten. Wähle Plattformen und klicke „Speichern & Plattform-Texte erstellen“.</p> : variants.map((v) => {
          const f = formatDef(v.platform, v.format);
          return (
            <form key={v.id} action={saveVariantAction.bind(null, id, v.id)} className="card space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 font-semibold"><PlatformBadge id={v.platform} />{f?.label}</h3>
                <span className="text-xs text-muted">{v.generated_by === "anthropic" ? "KI-Vorschlag – bitte prüfen" : v.generated_by === "template" ? "Vorlage ohne KI" : "Manuell"}</span>
              </div>
              <VariantFields title={v.title} caption={v.caption} hashtags={v.hashtags} titleMax={f?.text.titleMax} captionMax={f?.text.captionMax ?? 0} unit={f?.text.captionUnit ?? "chars"} hashtagsMax={f?.text.hashtagsMax} showTitle={Boolean(f?.needsTitle || f?.text.titleMax)} />
              <button className="btn btn-small">Variante speichern</button>
              <p className="text-xs text-muted">{platform(v.platform)?.styleHint}</p>
            </form>
          );
        })}
      </section>

      <section className="card">
        <form action={deleteContentAction.bind(null, id)}><button className="btn btn-danger btn-small"><Icon name="trash" size={16} />Beitrag löschen</button></form>
        <p className="hint">Löscht Inhalt und Varianten in PostPilot. Bereits veröffentlichte Beiträge auf den Plattformen bleiben bestehen.</p>
      </section>
    </div>
  );
}
