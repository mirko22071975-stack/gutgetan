import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getConsents, listAccounts } from "@/lib/repo";
import { PLANNED_PLATFORMS, PLATFORMS } from "@/lib/platforms/catalog";
import { oauthFor } from "@/lib/publish/registry";
import { aiConfigured, env } from "@/lib/env";
import { encryptionConfigured } from "@/lib/crypto";
import { PLANS, planOf, limitsEnforced } from "@/lib/plans";
import { deleteAccountAction, deleteAllMemoryAction, disconnectAccountAction, saveConsentsAction, saveProfileAction, setDefaultBoardAction } from "@/app/actions/settings";
import { Notice } from "@/components/Notice";
import { PlatformBadge, formatDate } from "@/components/ui";

export const metadata = { title: "Einstellungen" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ note?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const db = await getDb();
  const [accounts, consents] = await Promise.all([listAccounts(db, user.id), getConsents(db, user.id)]);
  const plan = planOf(user.plan);

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <h1 className="page-title">Einstellungen</h1>
      <Notice text={sp.note} tone="ok" />

      <section className="card space-y-4" aria-labelledby="profil">
        <h2 id="profil" className="card-title">Profil & Darstellung</h2>
        <form action={saveProfileAction} className="space-y-4">
          <div><label className="label" htmlFor="display_name">Name</label><input id="display_name" name="display_name" defaultValue={user.display_name} className="input" /></div>
          <p className="text-sm text-muted">E-Mail: {user.email}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label" htmlFor="theme">Darstellung</label><select id="theme" name="theme" defaultValue={user.theme} className="input"><option value="system">Wie Gerät</option><option value="light">Hell</option><option value="dark">Dunkel</option></select></div>
            <div><label className="label" htmlFor="locale">Sprache</label><select id="locale" name="locale" defaultValue={user.locale} className="input"><option value="de">Deutsch</option><option value="en">English (teilweise)</option></select></div>
          </div>
          <button className="btn btn-primary">Speichern</button>
        </form>
      </section>

      <section id="konten" className="card space-y-4" aria-labelledby="kont">
        <h2 id="kont" className="card-title">Plattformen & Konten</h2>
        {!encryptionConfigured() && <p className="rounded-xl bg-warn-bg p-3 text-sm font-semibold text-warn">Server-Hinweis: TOKEN_ENCRYPTION_KEY ist nicht gesetzt. Plattformen können erst verbunden werden, wenn Zugangstoken verschlüsselt gespeichert werden können.</p>}
        <ul className="space-y-3">
          {PLATFORMS.map((p) => {
            const accs = accounts.filter((a) => a.platform === p.id);
            const provider = oauthFor(p.id);
            return (
              <li key={p.id} className="rounded-xl border border-border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <PlatformBadge id={p.id} />
                  {provider ? (
                    provider.configured()
                      ? <a href={`/api/oauth/${p.id}/start`} className="btn btn-small btn-primary">{accs.length ? "Weiteres Konto verbinden" : "Verbinden"}</a>
                      : <span className="badge badge-grey">Einrichtung auf dem Server fehlt</span>
                  ) : <span className="badge badge-grey">Manuelle Übergabe</span>}
                </div>
                <p className="mt-2 text-sm text-muted">{p.requirements}</p>
                {accs.map((a) => (
                  <div key={a.id} className="mt-3 rounded-lg bg-surface-2 p-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span><strong>{a.display_name}</strong> · {a.status === "connected" ? "Verbunden" : a.status === "expired" ? "Anmeldung abgelaufen" : "Getrennt"} · seit {formatDate(a.created_at, false)}</span>
                      <form action={disconnectAccountAction.bind(null, a.id)}><button className="btn btn-small btn-danger">Trennen & Zugriff widerrufen</button></form>
                    </div>
                    {p.id === "pinterest" && Array.isArray(a.settings.boards) && (
                      <form action={setDefaultBoardAction.bind(null, a.id)} className="mt-2 flex flex-wrap gap-2">
                        <select name="board" defaultValue={String(a.settings.default_board_id ?? "")} className="input max-w-xs" aria-label="Standard-Pinnwand">
                          {(a.settings.boards as { id: string; name: string }[]).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                        </select>
                        <button className="btn btn-small">Als Standard-Pinnwand</button>
                      </form>
                    )}
                  </div>
                ))}
              </li>
            );
          })}
        </ul>
        <p className="text-sm text-muted">Geplant: {PLANNED_PLATFORMS.map((p) => p.name).join(", ")} – noch nicht angeschlossen.</p>
      </section>

      <section id="einwilligungen" className="card space-y-4" aria-labelledby="einw">
        <h2 id="einw" className="card-title">Einwilligungen</h2>
        <form action={saveConsentsAction} className="space-y-4">
          <label className="flex items-start gap-3">
            <input type="checkbox" name="ai_processing" defaultChecked={consents.ai_processing} className="mt-1 size-5" />
            <span><strong>KI-Verarbeitung</strong><span className="block text-sm text-muted">Texte, Bilder und Einzelbilder aus Videos dürfen zur Texterstellung und Analyse an den eingerichteten KI-Anbieter ({aiConfigured() ? `Anthropic, Modell ${env.anthropicModel}` : "derzeit keiner eingerichtet"}) übermittelt werden. Widerruf jederzeit möglich.</span></span>
          </label>
          <label className="flex items-start gap-3">
            <input type="checkbox" name="content_memory" defaultChecked={consents.content_memory} className="mt-1 size-5" />
            <span><strong>Content-Gedächtnis nutzen</strong><span className="block text-sm text-muted">Bestätigte Beiträge dürfen auf deinen Wunsch projektbezogen gespeichert und bei neuen Texten berücksichtigt werden.</span></span>
          </label>
          <label className="flex items-start gap-3">
            <input type="checkbox" name="model_training" defaultChecked={consents.model_training} className="mt-1 size-5" />
            <span><strong>Verwendung zum Modelltraining</strong><span className="block text-sm text-muted">PostPilot One verwendet deine Daten derzeit nicht zum Training. Diese Einstellung bleibt standardmäßig aus und wird nur für eine künftige, gesondert erklärte Funktion abgefragt.</span></span>
          </label>
          <button className="btn btn-primary">Einwilligungen speichern</button>
        </form>
      </section>

      <section className="card space-y-2" aria-labelledby="tarif">
        <h2 id="tarif" className="card-title">Tarif</h2>
        <p>Aktueller Tarif: <strong>{plan.label}</strong>. Kostenpflichtige Abonnements sind noch nicht freigeschaltet.</p>
        <p className="text-sm text-muted">Vorbereitete Tarife: {Object.values(PLANS).map((p) => `${p.label} (${p.projects} Projekte, ${p.socialAccounts} Konten)`).join(" · ")}. Grenzen werden {limitsEnforced() ? "durchgesetzt" : "derzeit nicht durchgesetzt"}.</p>
      </section>

      <section id="daten" className="card space-y-4" aria-labelledby="dat">
        <h2 id="dat" className="card-title">Deine Daten</h2>
        <div className="flex flex-wrap gap-2">
          <a href="/api/export" className="btn">Alle Daten exportieren (JSON)</a>
          <form action={deleteAllMemoryAction}><button className="btn btn-danger">Gesamtes Content-Gedächtnis löschen</button></form>
        </div>
        <form action={deleteAccountAction} className="space-y-2 rounded-xl border border-bad p-3">
          <p className="font-semibold text-bad">Konto endgültig löschen</p>
          <p className="text-sm text-muted">Löscht dein Konto, alle Projekte, Beiträge, Medien und Gedächtnis-Inhalte und widerruft Plattformverbindungen. Bereits auf Plattformen veröffentlichte Beiträge bleiben dort bestehen.</p>
          <input name="password" type="password" className="input" placeholder="Passwort" aria-label="Passwort" autoComplete="current-password" />
          <input name="confirm" className="input" placeholder="KONTO LÖSCHEN eingeben" aria-label="Bestätigung" />
          <button className="btn btn-danger">Konto löschen</button>
        </form>
        <p className="text-sm"><Link className="link" href="/legal/privacy">Datenschutzinformationen</Link> · <Link className="link" href="/legal/imprint">Impressum</Link></p>
      </section>
    </div>
  );
}
