import { PLATFORMS } from "@/lib/platforms/catalog";
import type { Project } from "@/lib/repo";

function Field({ name, label, hint, value, area, type = "text" }: { name: string; label: string; hint?: string; value?: string; area?: boolean; type?: string }) {
  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      {area ? <textarea id={name} name={name} className="input" defaultValue={value} /> : <input id={name} name={name} type={type} className="input" defaultValue={value} />}
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export function ProjectForm({ project, action, submitLabel }: { project?: Project; action: (f: FormData) => Promise<void>; submitLabel: string }) {
  const p = project;
  return (
    <form action={action} className="space-y-6">
      <section className="card space-y-4">
        <h2 className="card-title">Grunddaten</h2>
        <Field name="name" label="Projektname *" value={p?.name} hint="z. B. „Sir Gärt – Sauerteig und Backen“" />
        <Field name="description" label="Beschreibung" area value={p?.description} />
        <Field name="audience" label="Zielgruppe" area value={p?.audience} hint="Für wen schreibst du? z. B. Hobbybäcker, Menschen mit Long COVID, Angehörige" />
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label" htmlFor="color_primary">Hauptfarbe</label><input id="color_primary" name="color_primary" type="color" className="h-12 w-full rounded-xl border border-border" defaultValue={p?.color_primary ?? "#0f4c5c"} /></div>
          <div><label className="label" htmlFor="color_accent">Akzentfarbe</label><input id="color_accent" name="color_accent" type="color" className="h-12 w-full rounded-xl border border-border" defaultValue={p?.color_accent ?? "#2dd4bf"} /></div>
        </div>
      </section>
      <section className="card space-y-4">
        <h2 className="card-title">Sprache & Stil</h2>
        <Field name="writing_style" label="Schreibstil" area value={p?.writing_style} hint="z. B. „Du-Form, warm und humorvoll, kurze Sätze, keine Anglizismen“" />
        <Field name="preferred_terms" label="Bevorzugte Begriffe" value={p?.preferred_terms.join(", ")} hint="Mit Komma trennen." />
        <Field name="avoided_terms" label="Zu vermeidende Begriffe" value={p?.avoided_terms.join(", ")} />
        <Field name="hashtags" label="Standard-Hashtags" value={p?.hashtags.join(", ")} hint="Ohne oder mit #, mit Komma trennen." />
        <Field name="signature" label="Signatur" area value={p?.signature} hint="Wird bei passenden Plattformen ans Ende gesetzt." />
        <Field name="recurring_topics" label="Wiederkehrende Themen" value={p?.recurring_topics.join(", ")} />
      </section>
      <section className="card space-y-4">
        <h2 className="card-title">Links, Partner & Quellen</h2>
        <Field name="website_links" label="Webseiten" area value={p?.website_links.join("\n")} hint="Eine Adresse pro Zeile (https://…)." />
        <Field name="affiliate_links" label="Affiliate-Links" area value={p?.affiliate_links.join("\n")} hint="Beiträge mit diesen Links werden im Content-Check auf Werbekennzeichnung geprüft." />
        <Field name="partners" label="Kooperationspartner" area value={p?.partners} />
        <Field name="expert_sources" label="Fachliche Quellen" area value={p?.expert_sources} hint="z. B. Leitlinien, Fachgesellschaften, Studien (Titel + Link)." />
      </section>
      <section className="card space-y-3">
        <h2 className="card-title">Standard-Plattformen</h2>
        <p className="hint">Im Schnellmodus vorausgewählt.</p>
        <div className="flex flex-wrap gap-2">
          {PLATFORMS.map((pl) => (
            <label key={pl.id} className="chip"><input type="checkbox" name="default_platforms" value={pl.id} defaultChecked={p?.default_platforms.includes(pl.id)} className="size-4" />{pl.name}</label>
          ))}
        </div>
      </section>
      <button className="btn btn-primary w-full sm:w-auto">{submitLabel}</button>
    </form>
  );
}
