import { useEffect, useState } from 'react';
import { rpc, supabase } from '../../lib/supabase';
import { fehlertext } from '../../lib/errors';
import { Dialog, Laden, Meldung, Seitentitel, zeit } from '../../components/ui';
import { ZweiFaktorHinweis } from './Uebersicht';

interface Ziel { group_id: string; group_name: string; category: string; reason: string }
interface Ank { id: string; title: string; body: string; important: boolean; pin: boolean; status: string; scheduled_at: string | null; published_at: string | null; target_spec: Spec; created_at: string }
interface Spec { announcement_channel?: boolean; all?: boolean; regional?: boolean; categories?: string[]; groups?: string[] }
interface Status { group_id: string; status: string; groups: { name: string } | null }

const LEER = { id: null as string | null, title: '', body: '', important: false, pin: false, scheduled: '', spec: { announcement_channel: true } as Spec };

export default function Ankuendigungen() {
  const [liste, setListe] = useState<Ank[] | null>(null);
  const [kats, setKats] = useState<{ id: string; name: string }[]>([]);
  const [gruppen, setGruppen] = useState<{ id: string; name: string; status: string; is_youth_protected: boolean }[]>([]);
  const [f, setF] = useState(LEER);
  const [vorschau, setVorschau] = useState<Ziel[] | null>(null);
  const [status, setStatus] = useState<{ a: Ank; s: Status[] } | null>(null);
  const [meldung, setMeldung] = useState<{ art: 'erfolg' | 'fehler'; text: string } | null>(null);

  async function laden() {
    const [a, k, g] = await Promise.all([
      supabase.from('announcements').select('*').order('created_at', { ascending: false }).limit(50),
      supabase.from('group_categories').select('id,name').order('sort'),
      supabase.from('groups').select('id,name,status,is_youth_protected').order('sort'),
    ]);
    setListe((a.data as Ank[]) ?? []); setKats(k.data ?? []); setGruppen(g.data ?? []);
  }
  useEffect(() => { laden(); }, []);

  const setSpec = (s: Partial<Spec>) => setF({ ...f, spec: { ...f.spec, ...s } });
  const toggle = (liste: 'categories' | 'groups', id: string) => {
    const akt = f.spec[liste] ?? [];
    setSpec({ [liste]: akt.includes(id) ? akt.filter((x) => x !== id) : [...akt, id] });
  };

  async function speichern(): Promise<string> {
    return rpc<string>('save_announcement', {
      p_id: f.id, p_title: f.title, p_body: f.body, p_important: f.important, p_pin: f.pin, p_targets: f.spec,
      p_scheduled_at: f.scheduled ? new Date(f.scheduled).toISOString() : null,
    });
  }

  async function tun(fn: () => Promise<unknown>, ok: string) {
    setMeldung(null);
    try { await fn(); setMeldung({ art: 'erfolg', text: ok }); await laden(); } catch (e) { setMeldung({ art: 'fehler', text: fehlertext(e) }); }
  }

  return (
    <>
      <Seitentitel>Ankündigungszentrale</Seitentitel>
      <ZweiFaktorHinweis />
      {meldung && <Meldung art={meldung.art}>{meldung.text}</Meldung>}

      <section className="karte">
        <h2>{f.id ? 'Ankündigung bearbeiten' : 'Neue Ankündigung'}</h2>
        <div className="feld"><label htmlFor="a-titel">Titel</label><input id="a-titel" type="text" maxLength={200} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
        <div className="feld"><label htmlFor="a-text">Text</label><textarea id="a-text" maxLength={8000} style={{ minHeight: '10em' }} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
          <p className="hilfe">Bilder, Videos, PDFs und Umfragen folgen mit dem Datei-Upload in Phase 2. Links können als Text eingefügt werden.</p></div>
        <label className="auswahl"><input type="checkbox" checked={f.important} onChange={(e) => setF({ ...f, important: e.target.checked })} /> Als wichtig kennzeichnen</label>
        <label className="auswahl"><input type="checkbox" checked={f.pin} onChange={(e) => setF({ ...f, pin: e.target.checked })} /> In den Gruppen anheften</label>
        <div className="feld"><label htmlFor="a-plan">Veröffentlichung planen (optional)</label>
          <input id="a-plan" type="datetime-local" value={f.scheduled} onChange={(e) => setF({ ...f, scheduled: e.target.value })} /></div>

        <fieldset>
          <legend>Wo soll die Ankündigung erscheinen?</legend>
          <label className="auswahl"><input type="checkbox" checked={!!f.spec.announcement_channel} onChange={(e) => setSpec({ announcement_channel: e.target.checked })} /> Zentrale Ankündigungsgruppe</label>
          <label className="auswahl"><input type="checkbox" checked={!!f.spec.all} onChange={(e) => setSpec({ all: e.target.checked })} /> Alle Community-Gruppen</label>
          <label className="auswahl"><input type="checkbox" checked={!!f.spec.regional} onChange={(e) => setSpec({ regional: e.target.checked })} /> Alle regionalen Gruppen</label>
          <details><summary><strong>Alle Gruppen einer Kategorie</strong></summary>
            {kats.map((k) => <label className="auswahl" key={k.id}><input type="checkbox" checked={(f.spec.categories ?? []).includes(k.id)} onChange={() => toggle('categories', k.id)} /> {k.name}</label>)}
          </details>
          <details><summary><strong>Einzelne Gruppen</strong></summary>
            <p className="hilfe">Geschützte Gruppen mit „nur bei ausdrücklicher Auswahl“ erhalten Ankündigungen nur, wenn sie hier ausgewählt werden.</p>
            {gruppen.filter((g) => g.status === 'active').map((g) => <label className="auswahl" key={g.id}><input type="checkbox" checked={(f.spec.groups ?? []).includes(g.id)} onChange={() => toggle('groups', g.id)} /> {g.name}</label>)}
          </details>
        </fieldset>

        <div className="zeile">
          <button className="knopf" disabled={!f.title.trim() || !f.body.trim()} onClick={async () => {
            try { setVorschau(await rpc<Ziel[]>('resolve_announcement_targets', { p_spec: f.spec })); } catch (e) { setMeldung({ art: 'fehler', text: fehlertext(e) }); }
          }}>Vorschau &amp; Veröffentlichen …</button>
          <button className="knopf zweit" disabled={!f.title.trim() || !f.body.trim()} onClick={() => tun(async () => { const id = await speichern(); setF({ ...f, id }); }, 'Gespeichert.')}>
            {f.id ? 'Änderungen speichern' : 'Als Entwurf speichern'}
          </button>
          {f.id && <button className="knopf leise-knopf" onClick={() => setF(LEER)}>Neu beginnen</button>}
        </div>
      </section>

      <section className="karte">
        <h2>Bisherige Ankündigungen</h2>
        {liste === null ? <Laden /> : liste.length === 0 ? <p className="leise">Noch keine.</p> : (
          <ul className="liste">{liste.map((a) => (
            <li key={a.id} className="listeneintrag">
              <div className="wachsen">
                <strong>{a.title}</strong>
                <div className="klein leise">
                  {{ draft: 'Entwurf', scheduled: `Geplant für ${a.scheduled_at ? zeit(a.scheduled_at) : ''}`, published: `Veröffentlicht ${a.published_at ? zeit(a.published_at) : ''}`, withdrawn: 'Zurückgezogen' }[a.status]}
                </div>
              </div>
              {a.status !== 'withdrawn' && <button className="knopf leise-knopf" onClick={() => setF({ id: a.id, title: a.title, body: a.body, important: a.important, pin: a.pin, scheduled: a.scheduled_at?.slice(0, 16) ?? '', spec: a.target_spec })}>Bearbeiten</button>}
              {a.status === 'published' && <button className="knopf leise-knopf" onClick={async () => {
                const { data } = await supabase.from('announcement_targets').select('group_id,status,groups(name)').eq('announcement_id', a.id);
                setStatus({ a, s: (data as unknown as Status[]) ?? [] });
              }}>Status</button>}
              {a.status === 'published' && <button className="knopf leise-knopf" onClick={() => confirm('In allen Gruppen zurückziehen?') && tun(() => rpc('withdraw_announcement', { p_id: a.id }), 'Zurückgezogen.')}>Zurückziehen</button>}
            </li>
          ))}</ul>
        )}
      </section>

      {vorschau && (
        <Dialog titel="Vorschau" onClose={() => setVorschau(null)}>
          <article className="nachricht offiziell">
            <div className="kopfzeile"><span className="autor">Community-Verwaltung</span><span className="etikett offiziell">Offizieller Beitrag</span>{f.important && <span className="etikett warnung">Wichtig</span>}</div>
            <h3 style={{ margin: '0.2em 0' }}>{f.title}</h3>
            <div className="text">{f.body}</div>
          </article>
          <h3 style={{ marginTop: '1rem' }}>Erscheint in {vorschau.length} {vorschau.length === 1 ? 'Gruppe' : 'Gruppen'} (jeweils genau einmal)</h3>
          <ul className="klein">{vorschau.map((z) => <li key={z.group_id}>{z.group_name} <span className="leise">– {z.reason}</span></li>)}</ul>
          {f.scheduled && <Meldung art="info">Geplant für {new Date(f.scheduled).toLocaleString('de-DE')}.</Meldung>}
          <button className="knopf breit" disabled={vorschau.length === 0} onClick={() => tun(async () => {
            const id = await speichern();
            await rpc('publish_announcement', { p_id: id });
            setVorschau(null); setF(LEER);
          }, f.scheduled ? 'Ankündigung geplant.' : 'Ankündigung veröffentlicht.')}>
            {f.scheduled ? 'Jetzt verbindlich planen' : `Jetzt in ${vorschau.length} Gruppen veröffentlichen`}
          </button>
        </Dialog>
      )}
      {status && (
        <Dialog titel={`Status: ${status.a.title}`} onClose={() => setStatus(null)}>
          <ul>{status.s.map((s) => <li key={s.group_id}>{s.groups?.name}: {s.status === 'published' ? 'veröffentlicht' : s.status === 'withdrawn' ? 'zurückgezogen' : s.status}</li>)}</ul>
        </Dialog>
      )}
    </>
  );
}
