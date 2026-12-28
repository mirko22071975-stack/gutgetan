import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import * as repo from "@/lib/repo";
import { CATEGORY_LABELS, overallLevel } from "@/lib/check/contentCheck";
import { variantChecks } from "@/lib/content";
import { formatDef, platform } from "@/lib/platforms/catalog";
import { adapterFor } from "@/lib/publish/registry";
import { jobsForContent } from "@/lib/publish/jobs";
import { cancelJobAction, confirmManualAction, markStuckAction, publishSelectedAction, retryJobAction } from "@/app/actions/publish";
import { rememberVariantAction } from "@/app/actions/content";
import { AutoRefresh, CopyButton, ScheduleInput, ShareButton } from "@/components/ClientBits";
import { MediaPreview } from "@/components/MediaPreview";
import { Notice } from "@/components/Notice";
import { JobStatus, LevelBadge, LevelDot, PlatformBadge, formatDate } from "@/components/ui";
import { Icon } from "@/components/Icon";

export const metadata = { title: "Prüfen & veröffentlichen" };

const OPEN_URL: Record<string, string> = {
  facebook: "https://www.facebook.com/", instagram: "https://www.instagram.com/", tiktok: "https://www.tiktok.com/upload",
  youtube: "https://studio.youtube.com/", pinterest: "https://www.pinterest.com/pin-creation-tool/", whatsapp: "",
};

export default async function PublishPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ note?: string; done?: string; quick?: string; saved?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser();
  const db = await getDb();
  const content = await repo.getContent(db, user.id, id);
  if (!content) notFound();
  const [variants, media, accounts, jobs] = await Promise.all([
    repo.listVariants(db, user.id, id), repo.contentMedia(db, user.id, id), repo.listAccounts(db, user.id), jobsForContent(db, user.id, id),
  ]);
  const checks = Object.fromEntries(await Promise.all(variants.map(async (v) => [v.id, await variantChecks(db, user.id, id, v)] as const)));
  const busy = jobs.some((j) => j.status === "uploading" || j.status === "processing");
  const visual = media.filter((m) => m.kind === "video" || m.kind === "image");
  const shareMedia = visual.map((m) => ({ id: m.id, name: m.original_name, type: m.mime_type }));
  const fullText = (v: repo.Variant) => [v.caption, v.hashtags.map((h) => `#${h}`).join(" ")].filter(Boolean).join("\n\n");
  const stuck = (j: (typeof jobs)[number]) => (j.status === "uploading" || j.status === "processing") && j.started_at && Date.now() - new Date(j.started_at).getTime() > 30 * 60_000;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <AutoRefresh active={busy} />
      <div>
        <Link href={`/content/${id}`} className="link text-sm">← Zurück zum Editor</Link>
        <h1 className="page-title mt-1">Prüfen & veröffentlichen</h1>
        <p className="text-muted">{content.title || content.body.slice(0, 100)}</p>
      </div>
      {sp.quick && <Notice text="Deine Beiträge sind vorbereitet. Prüfe Vorschau und Hinweise – veröffentlicht wird erst nach deiner Bestätigung." tone="ok" />}
      <Notice text={sp.note} tone="warn" />
      {sp.saved && <Notice text="Variante gespeichert." tone="ok" />}

      {jobs.length > 0 && (
        <section className="card space-y-3" aria-labelledby="st">
          <h2 id="st" className="card-title">Status je Plattform</h2>
          <ul className="divide-y divide-border">
            {jobs.map((j) => {
              const v = variants.find((x) => x.id === j.variant_id);
              return (
                <li key={j.id} className="space-y-2 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-2"><PlatformBadge id={j.platform} /><span className="text-sm text-muted">{j.mode === "api" ? (j.account_name ?? "Konto") : "Manuelle Übergabe"}{j.scheduled_at && j.status === "scheduled" ? ` · ${formatDate(j.scheduled_at)}` : ""}</span></span>
                    <JobStatus status={j.status} />
                  </div>
                  {j.status === "published" && (
                    <p className="text-sm">
                      {j.external_url ? <a className="link" href={j.external_url} target="_blank" rel="noopener noreferrer">Beitrag öffnen</a> : "Kein Link verfügbar"}
                      {j.external_post_id && <span className="text-muted"> · ID {j.external_post_id}</span>}
                      {j.confirmed_manually && <span className="text-muted"> · manuell bestätigt</span>}
                      {j.mode === "api" && j.visibility === "private" && <span className="text-muted"> · Sichtbarkeit: privat</span>}
                    </p>
                  )}
                  {j.status === "failed" && <p className="rounded-lg bg-bad-bg p-2 text-sm text-bad">{j.last_error}</p>}
                  <div className="flex flex-wrap gap-2">
                    {j.status === "failed" && j.mode === "api" && <form action={retryJobAction.bind(null, id, j.id)}><button className="btn btn-small">Erneut versuchen</button></form>}
                    {stuck(j) && <form action={markStuckAction.bind(null, id, j.id)}><button className="btn btn-small">Status unklar – nach Prüfung als fehlgeschlagen markieren</button></form>}
                    {["ready", "scheduled", "manual_action_required", "failed"].includes(j.status) && <form action={cancelJobAction.bind(null, id, j.id)}><button className="btn btn-small">Auftrag entfernen</button></form>}
                    {j.status === "published" && v && <form action={rememberVariantAction.bind(null, id, v.id)}><button className="btn btn-small"><Icon name="brain" size={16} />Ins Content-Gedächtnis</button></form>}
                  </div>
                  {j.mode === "manual" && j.status === "manual_action_required" && v && (
                    <div className="space-y-3 rounded-xl bg-surface-2 p-3">
                      <p className="text-sm font-semibold">So geht&apos;s: Text kopieren bzw. teilen, Medium in der {platform(j.platform)?.name}-App auswählen und veröffentlichen. Danach hier bestätigen.</p>
                      <div className="flex flex-wrap gap-2">
                        <CopyButton text={[v.title, fullText(v)].filter(Boolean).join("\n\n")} />
                        {visual.map((m) => <a key={m.id} className="btn btn-small" href={`/api/media/${m.id}?download=1`}>{m.kind === "video" ? "Video" : "Bild"} herunterladen</a>)}
                        {OPEN_URL[j.platform] && <a className="btn btn-small" href={OPEN_URL[j.platform]} target="_blank" rel="noopener noreferrer">{platform(j.platform)?.name} öffnen</a>}
                      </div>
                      <ShareButton text={fullText(v)} media={shareMedia} />
                      <form action={confirmManualAction.bind(null, id, j.id)} className="space-y-2">
                        <input name="url" className="input" placeholder="Link zum Beitrag (optional, https://…)" aria-label="Link zum Beitrag" />
                        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="really" className="size-5" />Der Beitrag ist tatsächlich online.</label>
                        <button className="btn btn-small btn-primary">Als veröffentlicht bestätigen</button>
                      </form>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {variants.length === 0 ? <p>Noch keine Varianten. <Link className="link" href={`/content/${id}`}>Zum Editor</Link></p> : (
        <form action={publishSelectedAction.bind(null, id)} className="space-y-5">
          {variants.map((v) => {
            const p = platform(v.platform)!;
            const f = formatDef(v.platform, v.format);
            const items = checks[v.id];
            const level = overallLevel(items, v.check_acknowledged);
            const accs = accounts.filter((a) => a.platform === v.platform && a.status === "connected");
            const hasAdapter = Boolean(adapterFor(v.platform));
            const existing = jobs.find((j) => j.variant_id === v.id);
            const boards = (accs[0]?.settings?.boards as { id: string; name: string }[] | undefined) ?? [];
            return (
              <details key={v.id} open={!existing} className="card space-y-4 [&[open]>summary]:mb-4" aria-label={`${p.name} ${f?.label}`}>
                <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-3 text-lg font-semibold">
                    <input type="checkbox" name={`include_${v.id}`} defaultChecked={!existing} disabled={Boolean(existing)} className="size-5" />
                    <PlatformBadge id={v.platform} /> {f?.label}
                  </label>
                  <LevelBadge level={level} />
                </div>
                {existing && <p className="text-sm text-muted">Auftrag existiert bereits (siehe Status oben) – doppelte Veröffentlichungen werden verhindert. Antippen für Vorschau und Prüfung.</p>}
                </summary>

                {/* Vorschau */}
                <div className="grid gap-4 sm:grid-cols-[14rem_1fr]">
                  <div className={`overflow-hidden rounded-xl bg-black ${v.format === "reel" || v.format === "short" || v.format === "video" && v.platform === "tiktok" || v.format === "story" || v.format === "status" || v.format === "pin" ? "aspect-[9/16]" : "aspect-square"}`}>
                    {visual[0] ? <MediaPreview m={visual[0]} controls={visual[0].kind === "video"} /> : <div className="flex h-full items-center justify-center p-4 text-center text-sm text-white/70">Textbeitrag ohne Medium</div>}
                  </div>
                  <div className="min-w-0 space-y-2">
                    {v.title && <p className="font-bold">{v.title}</p>}
                    <p className="whitespace-pre-wrap break-words text-sm">{v.caption || <span className="text-muted">(kein Text)</span>}</p>
                    {v.hashtags.length > 0 && <p className="text-sm text-accent">{v.hashtags.map((h) => `#${h}`).join(" ")}</p>}
                    <Link className="link text-sm" href={`/content/${id}#varianten`}>Text bearbeiten</Link>
                  </div>
                </div>

                {/* Content-Check */}
                <div>
                  <h3 className="mb-2 font-semibold">Content-Check</h3>
                  <ul className="space-y-1.5">
                    {items.map((it) => (
                      <li key={it.id} className="flex items-start gap-3 rounded-xl border border-border p-2.5 text-sm">
                        <span className="mt-1"><LevelDot level={it.level} /></span>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold">{CATEGORY_LABELS[it.category]}: {it.title}</p>
                          <p className="text-muted">{it.detail}</p>
                          {it.acknowledgeable && it.level !== "green" && it.level !== "grey" && (
                            <label className="mt-1 flex items-center gap-2 font-semibold">
                              <input type="checkbox" name={`ack_${v.id}`} value={it.id} defaultChecked={v.check_acknowledged.includes(it.id)} className="size-5" />
                              Geprüft – ich übernehme die Verantwortung
                            </label>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                  <p className="hint">Der Check unterstützt deine Prüfung. Er bietet keine rechtliche Sicherheit und garantiert keine Fehlerfreiheit.</p>
                </div>

                {/* Ziel & Einstellungen */}
                {!existing && (
                  <div className="grid gap-4 rounded-xl bg-surface-2 p-3 sm:grid-cols-2">
                    <div>
                      <label className="label" htmlFor={`account_${v.id}`}>Zielkonto</label>
                      {hasAdapter && accs.length > 0 ? (
                        <select id={`account_${v.id}`} name={`account_${v.id}`} className="input">
                          {accs.map((a) => <option key={a.id} value={a.id}>{a.display_name}</option>)}
                          <option value="">Manuell übergeben</option>
                        </select>
                      ) : (
                        <p className="text-sm">{hasAdapter ? <>Nicht verbunden – <Link className="link" href="/settings#konten">Konto verbinden</Link> oder manuell übergeben.</> : "Manuelle Übergabe (keine automatische Veröffentlichung verfügbar)."}</p>
                      )}
                    </div>
                    {hasAdapter && accs.length > 0 && (
                      <div>
                        <label className="label" htmlFor={`visibility_${v.id}`}>Sichtbarkeit</label>
                        {v.platform === "youtube" ? (
                          <select id={`visibility_${v.id}`} name={`visibility_${v.id}`} className="input" defaultValue="private">
                            <option value="private">Privat</option><option value="unlisted">Nicht gelistet</option><option value="public">Öffentlich</option>
                          </select>
                        ) : <input type="hidden" name={`visibility_${v.id}`} value="public" />}
                        <p className="hint">{p.id === "youtube" ? "Ohne Google-Prüfung erzwingt YouTube „Privat“." : "Im Pinterest-Trial-Zugang sind Pins nur für dich sichtbar."}</p>
                      </div>
                    )}
                    {v.platform === "youtube" && hasAdapter && accs.length > 0 && (
                      <fieldset className="sm:col-span-2">
                        <legend className="label">Ist das Video speziell für Kinder gemacht? (YouTube-Pflichtangabe)</legend>
                        <div className="flex gap-3">
                          <label className="chip"><input type="radio" name={`kids_${v.id}`} value="no" className="size-4" />Nein</label>
                          <label className="chip"><input type="radio" name={`kids_${v.id}`} value="yes" className="size-4" />Ja</label>
                        </div>
                      </fieldset>
                    )}
                    {v.platform === "pinterest" && hasAdapter && accs.length > 0 && (
                      <>
                        <div><label className="label" htmlFor={`board_${v.id}`}>Pinnwand</label>
                          <select id={`board_${v.id}`} name={`board_${v.id}`} className="input" defaultValue={String(accs[0].settings.default_board_id ?? "")}>{boards.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
                        <div><label className="label" htmlFor={`link_${v.id}`}>Ziel-Link</label><input id={`link_${v.id}`} name={`link_${v.id}`} className="input" placeholder="https://…" /></div>
                        <div className="sm:col-span-2"><label className="label" htmlFor={`alt_${v.id}`}>Alternativtext (Barrierefreiheit)</label><input id={`alt_${v.id}`} name={`alt_${v.id}`} className="input" /></div>
                      </>
                    )}
                    <div className="sm:col-span-2">
                      <label className="label">Zeitpunkt (optional)</label>
                      <ScheduleInput name={`schedule_${v.id}`} />
                      <p className="hint">Leer = sofort. Geplante API-Veröffentlichungen führt der Server aus; bei manueller Übergabe erhältst du zum Termin eine Aufgabe in der Übersicht.</p>
                    </div>
                  </div>
                )}
              </details>
            );
          })}
          {variants.some((v) => !jobs.find((j) => j.variant_id === v.id)) && (
            <div className="card space-y-3 border-accent">
              <label className="flex items-start gap-3">
                <input type="checkbox" name="final_confirm" required className="mt-1 size-5" />
                <span>Ich habe Zielkonten, Sichtbarkeit, Inhalte und erforderliche Einwilligungen geprüft und möchte die ausgewählten Beiträge veröffentlichen.</span>
              </label>
              <button className="btn btn-primary w-full text-lg"><Icon name="share" />Auf ausgewählten Plattformen veröffentlichen</button>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
