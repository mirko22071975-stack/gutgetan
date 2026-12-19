import { useEffect, useState } from 'react';
import { rpc, supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { fehlertext } from '../../lib/errors';
import { Laden, Meldung, Seitentitel } from '../../components/ui';
import { ZweiFaktorHinweis } from './Uebersicht';

type S = Record<string, number | string | boolean>;
const ZAHLEN: [string, string, string][] = [
  ['new_member_days', 'Anfangsbeschränkung für neue Mitglieder (Tage)', 'In dieser Zeit werden Links vor Veröffentlichung geprüft und die Nachrichtenfrequenz ist strenger begrenzt.'],
  ['rate_per_minute', 'Max. Nachrichten pro Minute', ''],
  ['rate_per_minute_new', 'Max. Nachrichten pro Minute (neu/auffällig)', ''],
  ['rate_per_hour', 'Max. Nachrichten pro Stunde', ''],
  ['review_threshold', 'Punktzahl für menschliche Sichtung', 'Beitrag wird veröffentlicht, die Moderation schaut drauf.'],
  ['hold_threshold', 'Punktzahl zum Zurückhalten', 'Beitrag erscheint erst nach Freigabe.'],
  ['duplicate_group_limit', 'Gleicher Text in so vielen Gruppen = Spamverdacht', ''],
  ['signup_burst_limit', 'Registrierungen pro 10 Minuten, ab denen neue Konten markiert werden', ''],
];
const DOKS: [string, string][] = [
  ['impressum', 'Impressum'], ['datenschutz', 'Datenschutzerklärung'], ['nutzungsbedingungen', 'Nutzungsbedingungen'],
  ['community_regeln', 'Community-Regeln'], ['moderationsrichtlinien', 'Moderationsrichtlinien'], ['jugendschutz', 'Jugendschutz'], ['kontakt', 'Kontakt'],
];

export default function Einstellungen() {
  const { profile } = useAuth();
  const gruender = profile?.community_role === 'founder';
  const [s, setS] = useState<S | null>(null);
  const [doc, setDoc] = useState({ key: 'impressum', title: '', body: '' });
  const [meldung, setMeldung] = useState<{ art: 'erfolg' | 'fehler'; text: string } | null>(null);

  useEffect(() => { supabase.from('community_settings').select('*').maybeSingle().then(({ data, error }) => { if (error) setMeldung({ art: 'fehler', text: fehlertext(error) }); setS(data as S); }); }, []);
  useEffect(() => {
    supabase.from('legal_documents').select('title,body').eq('key', doc.key).maybeSingle().then(({ data }) => setDoc((d) => ({ ...d, title: data?.title ?? '', body: data?.body ?? '' })));
  }, [doc.key]);

  async function speichern() {
    setMeldung(null);
    const p: S = { registration_mode: s!.registration_mode };
    ZAHLEN.forEach(([k]) => { p[k] = Number(s![k]); });
    if (gruender) { p.require_admin_mfa = s!.require_admin_mfa; p.youth_protection_concept_approved = s!.youth_protection_concept_approved; }
    try { await rpc('admin_update_settings', { p }); setMeldung({ art: 'erfolg', text: 'Einstellungen gespeichert.' }); } catch (e) { setMeldung({ art: 'fehler', text: fehlertext(e) }); }
  }

  if (!s) return <><Seitentitel>Einstellungen</Seitentitel><ZweiFaktorHinweis />{meldung ? <Meldung art="fehler">{meldung.text}</Meldung> : <Laden />}</>;
  return (
    <>
      <Seitentitel>Einstellungen</Seitentitel>
      <ZweiFaktorHinweis />
      {meldung && <Meldung art={meldung.art}>{meldung.text}</Meldung>}
      <section className="karte">
        <h2>Aufnahme &amp; Schutz</h2>
        <div className="feld"><label htmlFor="reg">Registrierung</label>
          <select id="reg" value={String(s.registration_mode)} onChange={(e) => setS({ ...s, registration_mode: e.target.value })}>
            <option value="open_with_approval">Offen – mit persönlicher Freischaltung</option>
            <option value="invite_only">Nur mit Einladungslink – mit persönlicher Freischaltung</option>
          </select></div>
        {ZAHLEN.map(([k, l, h]) => (
          <div className="feld" key={k}><label htmlFor={k}>{l}</label>
            <input id={k} type="number" min={0} value={Number(s[k])} onChange={(e) => setS({ ...s, [k]: e.target.value })} />
            {h && <p className="hilfe">{h}</p>}</div>
        ))}
        {gruender && (
          <fieldset>
            <legend>Nur für den Gründer</legend>
            <label className="auswahl"><input type="checkbox" checked={Boolean(s.require_admin_mfa)} onChange={(e) => setS({ ...s, require_admin_mfa: e.target.checked })} /> Zwei-Faktor-Anmeldung für Verwaltung verpflichtend (dringend empfohlen)</label>
            <label className="auswahl"><input type="checkbox" checked={Boolean(s.youth_protection_concept_approved)} onChange={(e) => setS({ ...s, youth_protection_concept_approved: e.target.checked })} />
              <span>Jugendschutzkonzept ist geprüft und freigegeben<br /><span className="klein leise">Erst danach lassen sich U18-Angebote aktivieren. Nur nach rechtlicher Prüfung setzen.</span></span></label>
          </fieldset>
        )}
        <button className="knopf" onClick={speichern}>Speichern</button>
      </section>
      <section className="karte">
        <h2>Rechtliche Texte</h2>
        <Meldung art="hinweis">Alle Texte sind Entwürfe und müssen vor dem öffentlichen Start rechtlich geprüft werden. Wesentliche Änderungen der Community-Regeln lösen eine erneute Bestätigung durch alle Mitglieder aus.</Meldung>
        <div className="feld"><label htmlFor="doc">Dokument</label>
          <select id="doc" value={doc.key} onChange={(e) => setDoc({ ...doc, key: e.target.value })}>{DOKS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        <div className="feld"><label htmlFor="doc-titel">Titel</label><input id="doc-titel" type="text" value={doc.title} onChange={(e) => setDoc({ ...doc, title: e.target.value })} /></div>
        <div className="feld"><label htmlFor="doc-text">Text</label><textarea id="doc-text" style={{ minHeight: '14em' }} value={doc.body} onChange={(e) => setDoc({ ...doc, body: e.target.value })} /></div>
        <button className="knopf" onClick={async () => {
          try { await rpc('admin_save_legal', { p_key: doc.key, p_title: doc.title, p_body: doc.body }); setMeldung({ art: 'erfolg', text: 'Text gespeichert (neue Version).' }); }
          catch (e) { setMeldung({ art: 'fehler', text: fehlertext(e) }); }
        }}>Neue Version speichern</button>
      </section>
    </>
  );
}
