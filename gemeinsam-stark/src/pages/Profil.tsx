import { lokal } from '../lib/speicher';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { rpc, supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { fehlertext } from '../lib/errors';
import { BUNDESLAENDER, ROLLEN, type Message } from '../lib/types';
import { Laden, Meldung, Seitentitel, zeit } from '../components/ui';
import { SPRACHE_KEY } from './Suche';

export default function Profil() {
  const { profile, settings, updateSettings, signOut, reload, session, aal, hasMfaFactor } = useAuth();
  const [p, setP] = useState(profile);
  const [meldung, setMeldung] = useState<{ art: 'erfolg' | 'fehler'; text: string } | null>(null);
  const [sprache, setSprache] = useState(lokal.lesen(SPRACHE_KEY) === 'ja');
  useEffect(() => setP(profile), [profile]);
  if (!p || !settings) return <Laden />;

  async function speichern(e: FormEvent) {
    e.preventDefault();
    setMeldung(null);
    const { error } = await supabase.from('profiles').update({
      display_name: p!.display_name.trim(), bio: p!.bio || null, bundesland: p!.bundesland || null,
      show_bio: p!.show_bio, show_bundesland: p!.show_bundesland, show_online: p!.show_online,
      show_read_receipts: p!.show_read_receipts, allow_contact_requests: p!.allow_contact_requests,
    }).eq('id', p!.id);
    if (error) setMeldung({ art: 'fehler', text: fehlertext(error) });
    else { setMeldung({ art: 'erfolg', text: 'Gespeichert.' }); reload(); }
  }

  async function datenExport() {
    try {
      const daten = await rpc('export_my_data');
      const blob = new Blob([JSON.stringify(daten, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `gemeinsam-stark-meine-daten-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) { setMeldung({ art: 'fehler', text: fehlertext(e) }); }
  }

  async function kontoLoeschen() {
    if (!confirm('Konto wirklich endgültig löschen? Deine Nachrichten werden entfernt. Das kann nicht rückgängig gemacht werden.')) return;
    const { error } = await supabase.functions.invoke('konto-loeschen', { method: 'POST' });
    if (error) setMeldung({ art: 'fehler', text: 'Die Löschung konnte nicht ausgeführt werden. Bitte wende dich an die Verwaltung.' });
    else await signOut();
  }

  const s = settings;
  return (
    <>
      <Seitentitel>Profil</Seitentitel>
      <p className="leise">{session?.user.email} · {ROLLEN[p.community_role]}</p>
      {meldung && <Meldung art={meldung.art}>{meldung.text}</Meldung>}

      <section className="karte nur-normal">
        <div className="raster">
          <Link className="kachel" to="/profil/merkliste"><span className="symbol" aria-hidden="true">🔖</span>Merkliste</Link>
          <Link className="kachel" to="/profil/sicherheit"><span className="symbol" aria-hidden="true">🔐</span>Sicherheit{aal === 'aal2' ? '' : hasMfaFactor ? ' (bestätigen)' : ''}</Link>
          <Link className="kachel" to="/rechtliches/community_regeln"><span className="symbol" aria-hidden="true">📜</span>Community-Regeln</Link>
          <Link className="kachel" to="/ueberpruefung"><span className="symbol" aria-hidden="true">⚖️</span>Überprüfung beantragen</Link>
        </div>
      </section>

      <form className="karte" onSubmit={speichern}>
        <h2>Mein Profil</h2>
        <div className="feld">
          <label htmlFor="p-name">Anzeigename</label>
          <input id="p-name" type="text" maxLength={40} minLength={2} required value={p.display_name} onChange={(e) => setP({ ...p, display_name: e.target.value })} />
        </div>
        <div className="feld">
          <label htmlFor="p-bio">Über mich (freiwillig)</label>
          <textarea id="p-bio" maxLength={500} value={p.bio ?? ''} onChange={(e) => setP({ ...p, bio: e.target.value })} />
          <p className="hilfe">Bitte keine Diagnosen oder Kontaktdaten, wenn du das nicht möchtest.</p>
        </div>
        <div className="feld">
          <label htmlFor="p-land">Bundesland (freiwillig)</label>
          <select id="p-land" value={p.bundesland ?? ''} onChange={(e) => setP({ ...p, bundesland: e.target.value })}>
            <option value="">Keine Angabe</option>
            {BUNDESLAENDER.map((b) => <option key={b}>{b}</option>)}
          </select>
        </div>
        <fieldset>
          <legend>Privatsphäre – was andere Mitglieder sehen dürfen</legend>
          <label className="auswahl"><input type="checkbox" checked={p.show_bio} onChange={(e) => setP({ ...p, show_bio: e.target.checked })} /> „Über mich“ anzeigen</label>
          <label className="auswahl"><input type="checkbox" checked={p.show_bundesland} onChange={(e) => setP({ ...p, show_bundesland: e.target.checked })} /> Bundesland anzeigen</label>
          <label className="auswahl"><input type="checkbox" checked={p.show_online} onChange={(e) => setP({ ...p, show_online: e.target.checked })} /> <span>Online-Status zeigen <span className="leise klein">(Anzeige folgt in Phase 3)</span></span></label>
          <label className="auswahl"><input type="checkbox" checked={p.show_read_receipts} onChange={(e) => setP({ ...p, show_read_receipts: e.target.checked })} /> <span>Lesebestätigungen senden <span className="leise klein">(Anzeige folgt in Phase 3)</span></span></label>
          <label className="auswahl"><input type="checkbox" checked={p.allow_contact_requests} onChange={(e) => setP({ ...p, allow_contact_requests: e.target.checked })} /> <span>Kontaktanfragen erlauben <span className="leise klein">(private Nachrichten folgen in Phase 3)</span></span></label>
        </fieldset>
        <button className="knopf">Profil speichern</button>
      </form>

      <section className="karte">
        <h2>Darstellung &amp; Bedienung</h2>
        <fieldset>
          <legend>Farbschema</legend>
          {([['system', 'Wie mein Gerät'], ['light', 'Hell'], ['dark', 'Dunkel']] as const).map(([k, l]) => (
            <label className="auswahl" key={k}><input type="radio" name="theme" checked={s.theme === k} onChange={() => updateSettings({ theme: k })} /> {l}</label>
          ))}
        </fieldset>
        <div className="feld">
          <label htmlFor="schrift">Schriftgröße: {Math.round(Number(s.font_scale) * 100)} %</label>
          <input id="schrift" type="range" min={0.9} max={1.6} step={0.1} value={s.font_scale} style={{ width: '100%' }}
            onChange={(e) => updateSettings({ font_scale: Number(e.target.value) })} />
        </div>
        <label className="auswahl"><input type="checkbox" checked={s.energy_mode} onChange={(e) => updateSettings({ energy_mode: e.target.checked })} />
          <span><strong>Energiesparmodus</strong><br /><span className="klein leise">Weniger auf einmal, größere Schrift und Schaltflächen, keine Bewegung. Wird nicht ausgewertet.</span></span></label>
        <label className="auswahl"><input type="checkbox" checked={s.reduced_stimuli} onChange={(e) => updateSettings({ reduced_stimuli: e.target.checked })} /> Reizarmer Modus (gedämpfte Farben, keine Schatten)</label>
        <label className="auswahl"><input type="checkbox" checked={s.high_contrast} onChange={(e) => updateSettings({ high_contrast: e.target.checked })} /> Hoher Kontrast</label>
        <label className="auswahl"><input type="checkbox" checked={sprache} onChange={(e) => { lokal.schreiben(SPRACHE_KEY, e.target.checked ? 'ja' : 'nein'); setSprache(e.target.checked); }} />
          <span><strong>Spracheingabe in der Suche</strong><br />
            <span className="klein leise">Freiwillig. Die Spracherkennung übernimmt dein Browser. Je nach Browser wird die Aufnahme dafür an den Hersteller übertragen (z. B. Google bei Chrome, Apple bei Safari). Datenschutzfreundlicher ist die Diktierfunktion deiner Handy-Tastatur.</span></span></label>
      </section>

      <section className="karte">
        <h2>Benachrichtigungen</h2>
        <Meldung art="hinweis">Push-Benachrichtigungen sind noch nicht eingerichtet (Phase 3). Deine Auswahl wird schon gespeichert.</Meldung>
        <div className="feld">
          <label htmlFor="n-level">Ich möchte benachrichtigt werden bei</label>
          <select id="n-level" value={s.notify_level} onChange={(e) => updateSettings({ notify_level: e.target.value as typeof s.notify_level })}>
            <option value="all">allen Nachrichten</option>
            <option value="mentions">Erwähnungen</option>
            <option value="replies">Antworten auf meine Beiträge</option>
            <option value="important">nur wichtigen Ankündigungen</option>
            <option value="none">gar nicht</option>
          </select>
        </div>
        <div className="zeile">
          <div className="feld"><label htmlFor="q-von">Ruhezeit von</label><input id="q-von" type="time" value={s.quiet_from ?? ''} onChange={(e) => updateSettings({ quiet_from: e.target.value || null })} /></div>
          <div className="feld"><label htmlFor="q-bis">bis</label><input id="q-bis" type="time" value={s.quiet_to ?? ''} onChange={(e) => updateSettings({ quiet_to: e.target.value || null })} /></div>
        </div>
        <div className="feld">
          <label htmlFor="digest">Zusammenfassung</label>
          <select id="digest" value={s.digest} onChange={(e) => updateSettings({ digest: e.target.value as typeof s.digest })}>
            <option value="none">Keine</option><option value="daily">Täglich</option><option value="weekly">Wöchentlich</option>
          </select>
        </div>
        <label className="auswahl"><input type="checkbox" checked={s.lockscreen_preview} onChange={(e) => updateSettings({ lockscreen_preview: e.target.checked })} /> Nachrichteninhalt auf dem Sperrbildschirm zeigen (Standard: aus)</label>
      </section>

      <section className="karte">
        <h2>Meine Daten</h2>
        <div className="stapel">
          <button className="knopf zweit breit" onClick={datenExport}>Datenauskunft herunterladen (JSON)</button>
          <Link className="knopf zweit breit" to="/rechtliches/datenschutz">Datenschutzinformationen</Link>
          <button className="knopf gefahr breit" onClick={kontoLoeschen}>Konto löschen</button>
        </div>
      </section>

      <button className="knopf zweit breit" onClick={signOut}>Abmelden</button>
    </>
  );
}

export function Merkliste() {
  const [liste, setListe] = useState<Message[] | null>(null);
  useEffect(() => {
    supabase.from('saved_messages').select('message_id, messages(*)').order('created_at', { ascending: false })
      .then(({ data }) => setListe(((data ?? []) as unknown as { messages: Message | null }[]).map((d) => d.messages).filter((m): m is Message => !!m)));
  }, []);
  return (
    <>
      <Seitentitel>Merkliste</Seitentitel>
      {liste === null ? <Laden /> : liste.length === 0 ? <p>Noch nichts gemerkt. Tippe bei einer Nachricht auf „Merken“.</p> : (
        <ul className="liste karte">
          {liste.map((m) => (
            <li key={m.id}><Link className="listeneintrag" to={`/chats/${m.group_id}#m-${m.id}`}>
              <div className="wachsen"><strong className="abschneiden">{m.title ?? (m.body ?? '').slice(0, 80)}</strong><div className="leise klein">{zeit(m.created_at)}</div></div>
            </Link></li>
          ))}
        </ul>
      )}
    </>
  );
}
