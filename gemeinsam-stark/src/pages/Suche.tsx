import { lokal } from '../lib/speicher';
import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { rpc } from '../lib/supabase';
import { fehlertext } from '../lib/errors';
import { useGroups } from '../lib/groups';
import { Meldung, Seitentitel, zeit } from '../components/ui';

interface Treffer { kind: 'nachricht' | 'gruppe'; id: string; group_id: string; group_name: string; title: string | null; snippet: string; created_at: string; is_official: boolean }

// Web Speech API (nicht in allen Browsern vorhanden)
type Erkennung = { lang: string; interimResults: boolean; start: () => void; stop: () => void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };
const SR = (window as unknown as { SpeechRecognition?: new () => Erkennung; webkitSpeechRecognition?: new () => Erkennung }).SpeechRecognition
  ?? (window as unknown as { webkitSpeechRecognition?: new () => Erkennung }).webkitSpeechRecognition;
export const SPRACHE_KEY = 'gs-spracheingabe-erlaubt';

export default function Suche() {
  const { groups } = useGroups();
  const [q, setQ] = useState('');
  const [gruppe, setGruppe] = useState('');
  const [zeitraum, setZeitraum] = useState('');
  const [typ, setTyp] = useState<'alle' | 'nachricht' | 'gruppe' | 'offiziell'>('alle');
  const [treffer, setTreffer] = useState<Treffer[] | null>(null);
  const [fehler, setFehler] = useState('');
  const [hoert, setHoert] = useState(false);
  const rec = useRef<Erkennung | null>(null);
  const spracheErlaubt = lokal.lesen(SPRACHE_KEY) === 'ja';

  async function suchen(e?: FormEvent) {
    e?.preventDefault();
    if (!q.trim()) return;
    setFehler('');
    try {
      const seit = zeitraum ? new Date(Date.now() - Number(zeitraum) * 86400000).toISOString() : null;
      setTreffer(await rpc<Treffer[]>('search_content', { p_query: q, p_group: gruppe || null, p_since: seit, p_limit: 50 }));
    } catch (err) { setFehler(fehlertext(err)); }
  }

  function zuhoeren() {
    if (!SR) return;
    if (hoert) { rec.current?.stop(); return; }
    const r = new SR();
    r.lang = 'de-DE';
    r.interimResults = true;
    r.onresult = (ev) => {
      // Erkannter Text landet im Suchfeld und kann vor dem Absenden korrigiert werden
      setQ(Array.from(ev.results).map((x) => x[0].transcript).join(' '));
    };
    r.onend = () => setHoert(false);
    r.onerror = () => { setHoert(false); setFehler('Spracheingabe nicht verfügbar. Bitte tippe deine Frage ein.'); };
    rec.current = r;
    setHoert(true);
    r.start();
  }

  const gefiltert = (treffer ?? []).filter((t) => typ === 'alle' || (typ === 'offiziell' ? t.is_official : t.kind === typ));

  return (
    <>
      <Seitentitel>Suche</Seitentitel>
      <form role="search" className="karte" onSubmit={suchen}>
        <label htmlFor="suchfeld">Wonach suchst du?</label>
        <div className="zeile" style={{ flexWrap: 'nowrap' }}>
          <input id="suchfeld" type="search" className="wachsen" placeholder="z. B. Pflegegrad, Pacing, Rehaklinik" value={q} onChange={(e) => setQ(e.target.value)} />
          {SR && spracheErlaubt && (
            <button type="button" className="knopf zweit" onClick={zuhoeren} aria-pressed={hoert} aria-label={hoert ? 'Spracheingabe beenden' : 'Frage einsprechen'}>
              {hoert ? '■' : '🎤'}
            </button>
          )}
        </div>
        {hoert && <p className="klein" role="status">Ich höre zu … Der erkannte Text erscheint im Suchfeld und kann vor dem Suchen korrigiert werden.</p>}
        {!spracheErlaubt && SR && <p className="klein leise">Spracheingabe kannst du im Profil unter „Darstellung & Bedienung“ einschalten.</p>}
        <details style={{ marginTop: '0.75rem' }}>
          <summary><strong>Filter</strong></summary>
          <div className="feld" style={{ marginTop: '0.5rem' }}>
            <label htmlFor="f-gruppe">Gruppe</label>
            <select id="f-gruppe" value={gruppe} onChange={(e) => setGruppe(e.target.value)}>
              <option value="">Alle meine Gruppen</option>
              {groups.map((g) => <option key={g.group_id} value={g.group_id}>{g.name}</option>)}
            </select>
          </div>
          <div className="feld">
            <label htmlFor="f-zeit">Zeitraum</label>
            <select id="f-zeit" value={zeitraum} onChange={(e) => setZeitraum(e.target.value)}>
              <option value="">Gesamter Zeitraum</option>
              <option value="7">Letzte 7 Tage</option>
              <option value="30">Letzte 30 Tage</option>
              <option value="365">Letztes Jahr</option>
            </select>
          </div>
          <div className="tabs" role="group" aria-label="Inhaltstyp">
            {([['alle', 'Alles'], ['nachricht', 'Nachrichten'], ['offiziell', 'Offizielle Beiträge'], ['gruppe', 'Gruppen']] as const).map(([k, l]) => (
              <button type="button" key={k} aria-pressed={typ === k} onClick={() => setTyp(k)}>{l}</button>
            ))}
          </div>
          <p className="klein leise">PDFs, Bilder, Videos, Links und Studien werden ab Phase 2 (Wissensbibliothek) durchsuchbar.</p>
        </details>
        <button className="knopf" style={{ marginTop: '0.75rem' }} disabled={!q.trim()}>Suchen</button>
      </form>

      {fehler && <Meldung art="fehler">{fehler}</Meldung>}
      <p className="klein leise">Durchsucht werden nur Gruppen, in denen du Mitglied bist. Private Nachrichten werden nie durchsucht. Suchanfragen werden nicht gespeichert.</p>

      {treffer && (
        <section aria-live="polite">
          <h2>{gefiltert.length} {gefiltert.length === 1 ? 'Ergebnis' : 'Ergebnisse'}</h2>
          {gefiltert.length === 0 && <p>Dazu wurde nichts gefunden. Versuche ein anderes Wort.</p>}
          {gefiltert.map((t) => (
            <Link key={t.kind + t.id} className="karte" style={{ display: 'block', textDecoration: 'none', color: 'inherit' }}
              to={t.kind === 'gruppe' ? '/chats?ansicht=alle' : `/chats/${t.group_id}#m-${t.id}`}>
              <div className="zeile klein leise">
                <span className="etikett">{t.kind === 'gruppe' ? 'Gruppe' : t.is_official ? 'Offizielle Ankündigung' : 'Nachricht'}</span>
                <span>{t.group_name}</span>
                {t.kind !== 'gruppe' && <time dateTime={t.created_at}>{zeit(t.created_at)}</time>}
              </div>
              {t.title && <strong>{t.title}</strong>}
              <p style={{ margin: '0.3em 0 0' }}>{t.snippet}</p>
            </Link>
          ))}
        </section>
      )}
    </>
  );
}
