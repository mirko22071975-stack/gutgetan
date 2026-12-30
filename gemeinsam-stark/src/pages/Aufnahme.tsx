import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { rpc, supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { fehlertext } from '../lib/errors';
import { Laden, Meldung } from '../components/ui';

const THEMEN = [
  'Long Covid', 'ME/CFS', 'Post-Vac', 'Pacing & Energiemanagement', 'POTS / Kreislauf', 'Ernährung',
  'Psychische Gesundheit', 'Reha & Therapie', 'Behörden & Anträge', 'Rente & Beruf', 'Angehörige',
  'Regionale Treffen', 'Entspannung & Meditation',
];

interface Antrag { id: string; status: string; admin_question: string | null; applicant_answer: string | null; created_at: string }
interface Wahl { id: string; name: string; category: string }

export default function Aufnahme() {
  const { profile, session, reload, signOut } = useAuth();
  const [antrag, setAntrag] = useState<Antrag | null | undefined>(undefined);
  const [regeln, setRegeln] = useState('');
  const [gruppen, setGruppen] = useState<Wahl[]>([]);
  const [f, setF] = useState({ name: profile?.display_name === 'Neues Mitglied' ? '' : profile?.display_name ?? '', woher: '', warum: '', themen: [] as string[], gruppen: [] as string[], regeln: false, gesundheit: false, volljaehrig: false, hp: '' });
  const [antwort, setAntwort] = useState('');
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  const bestaetigt = Boolean(session?.user.email_confirmed_at);

  async function laden() {
    const { data } = await supabase.from('membership_applications').select('id,status,admin_question,applicant_answer,created_at')
      .order('created_at', { ascending: false }).limit(1);
    setAntrag((data?.[0] as Antrag) ?? null);
  }
  useEffect(() => {
    laden();
    supabase.from('legal_documents').select('body').eq('key', 'community_regeln').maybeSingle().then(({ data }) => setRegeln(data?.body ?? ''));
    rpc<Wahl[]>('signup_group_choices').then(setGruppen).catch(() => setGruppen([]));
  }, []);

  function umschalten(liste: 'themen' | 'gruppen', wert: string) {
    setF((x) => ({ ...x, [liste]: x[liste].includes(wert) ? x[liste].filter((v) => v !== wert) : [...x[liste], wert] }));
  }

  async function absenden(e: FormEvent) {
    e.preventDefault();
    setFehler(''); setBusy(true);
    try {
      await rpc('submit_application', {
        p_preferred_name: f.name.trim(), p_heard_from: f.woher.trim(), p_motivation: f.warum.trim(),
        p_interests: f.themen, p_rules_accepted: f.regeln, p_requested_groups: f.gruppen,
        p_invite_token: sessionStorage.getItem('gs-einladung'), p_honeypot: f.hp,
        p_health_consent: f.gesundheit, p_adult: f.volljaehrig,
      });
      sessionStorage.removeItem('gs-einladung');
      await Promise.all([laden(), reload()]);
    } catch (err) {
      setFehler(fehlertext(err));
    } finally {
      setBusy(false);
    }
  }

  async function antworten(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setFehler('');
    try {
      await rpc('answer_application_question', { p_answer: antwort });
      await Promise.all([laden(), reload()]);
    } catch (err) { setFehler(fehlertext(err)); } finally { setBusy(false); }
  }

  let inhalt;
  if (antrag === undefined) inhalt = <Laden />;
  else if (profile?.status === 'banned') {
    inhalt = (
      <Meldung art="fehler">
        Dein Konto ist derzeit gesperrt. Wenn du die Entscheidung für falsch hältst, kannst du unter{' '}
        <Link to="/ueberpruefung">Überprüfung beantragen</Link> eine erneute Prüfung anfragen.
      </Meldung>
    );
  } else if (profile?.status === 'rejected') {
    inhalt = <Meldung art="hinweis">Dein Aufnahmeantrag wurde leider nicht angenommen. Bei Fragen wende dich bitte an die im Impressum genannte Kontaktmöglichkeit.</Meldung>;
  } else if (antrag && antrag.status === 'needs_info') {
    inhalt = (
      <form className="karte" onSubmit={antworten}>
        <h2>Rückfrage der Verwaltung</h2>
        <p style={{ whiteSpace: 'pre-wrap' }}>{antrag.admin_question}</p>
        <div className="feld">
          <label htmlFor="antwort">Deine Antwort</label>
          <textarea id="antwort" maxLength={1500} required value={antwort} onChange={(e) => setAntwort(e.target.value)} />
        </div>
        {fehler && <Meldung art="fehler">{fehler}</Meldung>}
        <button className="knopf" disabled={busy || !antwort.trim()}>Antwort senden</button>
      </form>
    );
  } else if (antrag && ['pending', 'suspicious'].includes(antrag.status)) {
    inhalt = (
      <div className="karte">
        <h2>Freischaltung ausstehend</h2>
        <p>Danke für deinen Antrag! Ein Mensch aus der Verwaltung schaut ihn sich persönlich an. Das kann ein bis zwei Tage dauern.</p>
        <p className="leise">Du musst nichts weiter tun. Schau einfach später wieder vorbei.</p>
        <button className="knopf zweit" onClick={() => reload()}>Status aktualisieren</button>
      </div>
    );
  } else if (!bestaetigt) {
    inhalt = <Meldung art="hinweis">Bitte bestätige zuerst deine E-Mail-Adresse über den Link in der Bestätigungs-Mail.</Meldung>;
  } else {
    inhalt = (
      <form className="karte" onSubmit={absenden}>
        <h2>Ein paar kurze Fragen zur Aufnahme</h2>
        <p className="leise">Alle Angaben sieht nur die Verwaltung. Diagnosen oder medizinische Details musst du <strong>nicht</strong> angeben.</p>
        <div className="feld">
          <label htmlFor="a-name">Wie möchtest du angesprochen werden?</label>
          <input id="a-name" type="text" maxLength={40} required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </div>
        <div className="feld">
          <label htmlFor="a-woher">Wie bist du auf Gemeinsam Stark aufmerksam geworden?</label>
          <textarea id="a-woher" maxLength={500} required value={f.woher} onChange={(e) => setF({ ...f, woher: e.target.value })} />
        </div>
        <div className="feld">
          <label htmlFor="a-warum">Warum möchtest du der Community beitreten?</label>
          <textarea id="a-warum" maxLength={1500} required value={f.warum} onChange={(e) => setF({ ...f, warum: e.target.value })} />
        </div>
        <fieldset>
          <legend>Welche Themen interessieren dich? (optional)</legend>
          {THEMEN.map((t) => (
            <label className="auswahl" key={t}>
              <input type="checkbox" checked={f.themen.includes(t)} onChange={() => umschalten('themen', t)} /> {t}
            </label>
          ))}
        </fieldset>
        {gruppen.length > 0 && (
          <details className="feld">
            <summary><strong>Gewünschte Gruppen auswählen (optional)</strong></summary>
            <p className="hilfe">Ankündigungen, „Gemeinsam Stark“ und die Vorstellungsrunde erhältst du automatisch.</p>
            {gruppen.map((g) => (
              <label className="auswahl" key={g.id}>
                <input type="checkbox" checked={f.gruppen.includes(g.id)} onChange={() => umschalten('gruppen', g.id)} />
                <span>{g.name} <span className="leise klein">({g.category})</span></span>
              </label>
            ))}
          </details>
        )}
        <details className="feld" open>
          <summary><strong>Community-Regeln</strong></summary>
          <p style={{ whiteSpace: 'pre-wrap' }} className="klein">{regeln}</p>
        </details>
        <label className="auswahl">
          <input type="checkbox" checked={f.regeln} onChange={(e) => setF({ ...f, regeln: e.target.checked })} required />
          <span>
            Ich akzeptiere die <Link to="/rechtliches/nutzungsbedingungen" target="_blank">Nutzungsbedingungen</Link> und
            die Community-Regeln.
          </span>
        </label>
        <label className="auswahl">
          <input type="checkbox" checked={f.volljaehrig} onChange={(e) => setF({ ...f, volljaehrig: e.target.checked })} required />
          Ich bin mindestens 18 Jahre alt.
        </label>
        <label className="auswahl">
          <input type="checkbox" checked={f.gesundheit} onChange={(e) => setF({ ...f, gesundheit: e.target.checked })} required />
          <span>
            Ich willige ausdrücklich ein, dass Angaben zu meiner Gesundheit, die ich in Gruppen freiwillig mache, für den Austausch
            in der Community verarbeitet werden (Art. 9 Abs. 2 lit. a DSGVO). Ich kann die Einwilligung jederzeit widerrufen,
            z. B. indem ich mein Konto lösche. Mehr dazu in der <Link to="/rechtliches/datenschutz" target="_blank">Datenschutzerklärung</Link>.
          </span>
        </label>
        {/* Unsichtbares Feld zur Erkennung automatisierter Formulare */}
        <div aria-hidden="true" style={{ position: 'absolute', left: '-5000px' }}>
          <label htmlFor="webseite">Webseite</label>
          <input id="webseite" type="text" tabIndex={-1} autoComplete="off" value={f.hp} onChange={(e) => setF({ ...f, hp: e.target.value })} />
        </div>
        {fehler && <Meldung art="fehler">{fehler}</Meldung>}
        <button className="knopf breit" disabled={busy || !f.regeln || !f.gesundheit || !f.volljaehrig || !f.name.trim() || !f.woher.trim() || !f.warum.trim()}>
          {busy ? 'Wird gesendet …' : 'Antrag senden'}
        </button>
      </form>
    );
  }

  return (
    <div className="app">
      <header className="kopf">
        <img src={`${import.meta.env.BASE_URL}logo.png`} alt="" className="logo" width={40} height={40} />
        <p className="titel">Gemeinsam Stark – Aufnahme</p>
        <button className="knopf leise-knopf" onClick={signOut}>Abmelden</button>
      </header>
      <main id="hauptinhalt" className="inhalt" style={{ paddingBottom: '2rem' }}>
        <h1>Willkommen{profile && profile.display_name !== 'Neues Mitglied' ? `, ${profile.display_name}` : ''}!</h1>
        {inhalt}
        <p className="klein leise">
          <Link to="/rechtliches/datenschutz">Datenschutz</Link> · <Link to="/rechtliches/nutzungsbedingungen">Nutzungsbedingungen</Link> · <Link to="/rechtliches/impressum">Impressum</Link>
        </p>
      </main>
    </div>
  );
}
