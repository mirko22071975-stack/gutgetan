import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { rpc, supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { fehlertext } from '../lib/errors';
import { Laden, Meldung, Seitentitel, zeit } from '../components/ui';

/** Zwei-Faktor-Anmeldung (TOTP) einrichten bzw. für diese Sitzung bestätigen. */
export function ZweiFaktor() {
  const { aal, hasMfaFactor, reload } = useAuth();
  const [qr, setQr] = useState<{ id: string; svg: string; secret: string } | null>(null);
  const [code, setCode] = useState('');
  const [fehler, setFehler] = useState('');
  const [ok, setOk] = useState('');

  async function einrichten() {
    setFehler('');
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Authenticator-App' });
    if (error) { setFehler(fehlertext(error)); return; }
    setQr({ id: data.id, svg: data.totp.qr_code, secret: data.totp.secret });
  }

  async function bestaetigen(e: FormEvent) {
    e.preventDefault();
    setFehler('');
    try {
      let factorId = qr?.id;
      if (!factorId) {
        const { data } = await supabase.auth.mfa.listFactors();
        factorId = data?.totp.find((f) => f.status === 'verified')?.id;
      }
      if (!factorId) throw new Error('Kein Faktor');
      const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.trim() });
      if (error) throw error;
      setOk('Zwei-Faktor-Anmeldung bestätigt.'); setQr(null); setCode('');
      await reload();
    } catch { setFehler('Der Code stimmt nicht. Bitte prüfe die Uhrzeit deines Geräts und versuche es erneut.'); }
  }

  return (
    <>
      <Seitentitel>Sicherheit</Seitentitel>
      <section className="karte">
        <h2>Zwei-Faktor-Anmeldung</h2>
        <p>Für alle Verwaltungsfunktionen ist eine zweite Bestätigung mit einer Authenticator-App (z. B. Aegis, 2FAS, Google oder Microsoft Authenticator) erforderlich.</p>
        <p><strong>Status:</strong> {aal === 'aal2' ? 'In dieser Sitzung bestätigt ✓' : hasMfaFactor ? 'Eingerichtet – für diese Sitzung noch nicht bestätigt' : 'Nicht eingerichtet'}</p>
        {ok && <Meldung art="erfolg">{ok}</Meldung>}
        {fehler && <Meldung art="fehler">{fehler}</Meldung>}
        {!hasMfaFactor && !qr && <button className="knopf" onClick={einrichten}>Jetzt einrichten</button>}
        {qr && (
          <>
            <p>Scanne den QR-Code mit deiner Authenticator-App:</p>
            <img src={qr.svg} alt="QR-Code für die Authenticator-App" width={200} height={200} style={{ background: '#fff', padding: 8, borderRadius: 8 }} />
            <p className="klein leise">Alternativ diesen Schlüssel eingeben: <code>{qr.secret}</code></p>
          </>
        )}
        {(qr || (hasMfaFactor && aal !== 'aal2')) && (
          <form onSubmit={bestaetigen}>
            <div className="feld">
              <label htmlFor="code">6-stelliger Code aus der App</label>
              <input id="code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} />
            </div>
            <button className="knopf" disabled={code.length !== 6}>Bestätigen</button>
          </form>
        )}
      </section>
      <Gruenderuebertragung />
      <Passwort />
    </>
  );
}

/** Abgesicherte Übertragung der Gründerrolle: Wartezeit, jederzeit abbrechbar. */
function Gruenderuebertragung() {
  const { session, reload } = useAuth();
  const [t, setT] = useState<{ id: string; from_user: string; to_user: string; accept_after: string } | null>(null);
  const [msg, setMsg] = useState<{ art: 'erfolg' | 'fehler'; text: string } | null>(null);
  useEffect(() => {
    supabase.from('founder_transfers').select('id,from_user,to_user,accept_after').eq('status', 'pending').maybeSingle().then(({ data }) => setT(data));
  }, []);
  if (!t) return null;
  const empfaenger = t.to_user === session?.user.id;
  return (
    <section className="karte wichtig">
      <h2>Übertragung der Gründerrolle</h2>
      <p>{empfaenger ? 'Dir soll die Gründerrolle übertragen werden.' : 'Du hast die Übertragung deiner Gründerrolle gestartet.'} Annahme frühestens am {zeit(t.accept_after)}.</p>
      {msg && <Meldung art={msg.art}>{msg.text}</Meldung>}
      <div className="zeile">
        {empfaenger && <button className="knopf" onClick={async () => {
          try { await rpc('accept_founder_transfer'); setMsg({ art: 'erfolg', text: 'Du bist jetzt Community-Gründer.' }); setT(null); await reload(); }
          catch (e) { setMsg({ art: 'fehler', text: fehlertext(e) }); }
        }}>Gründerrolle annehmen</button>}
        <button className="knopf gefahr" onClick={async () => {
          try { await rpc('cancel_founder_transfer'); setT(null); } catch (e) { setMsg({ art: 'fehler', text: fehlertext(e) }); }
        }}>Übertragung abbrechen</button>
      </div>
    </section>
  );
}

export function Passwort() {
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState<{ art: 'erfolg' | 'fehler'; text: string } | null>(null);
  return (
    <form className="karte" onSubmit={async (e) => {
      e.preventDefault();
      if (pw.length < 10) { setMsg({ art: 'fehler', text: 'Mindestens 10 Zeichen.' }); return; }
      const { error } = await supabase.auth.updateUser({ password: pw });
      setMsg(error ? { art: 'fehler', text: fehlertext(error) } : { art: 'erfolg', text: 'Passwort geändert.' });
      setPw('');
    }}>
      <h2>Passwort ändern</h2>
      <div className="feld"><label htmlFor="neu-pw">Neues Passwort</label>
        <input id="neu-pw" type="password" autoComplete="new-password" minLength={10} value={pw} onChange={(e) => setPw(e.target.value)} /></div>
      {msg && <Meldung art={msg.art}>{msg.text}</Meldung>}
      <button className="knopf">Speichern</button>
    </form>
  );
}

export function Rechtliches() {
  const { key = 'impressum' } = useParams();
  const [doc, setDoc] = useState<{ title: string; body: string; is_draft: boolean; version: number; updated_at: string } | null | undefined>(undefined);
  useEffect(() => {
    supabase.from('legal_documents').select('title,body,is_draft,version,updated_at').eq('key', key).maybeSingle().then(({ data }) => setDoc(data));
  }, [key]);
  return (
    <div className="inhalt" style={{ paddingBottom: '2rem' }}>
      <p><Link to="/">← Zurück</Link></p>
      {doc === undefined ? <Laden /> : doc === null ? <p>Nicht gefunden.</p> : (
        <article className="karte">
          <h1>{doc.title}</h1>
          {doc.is_draft && <Meldung art="hinweis">Entwurf – noch nicht rechtlich geprüft.</Meldung>}
          <p style={{ whiteSpace: 'pre-wrap' }}>{doc.body}</p>
          <p className="klein leise">Version {doc.version}, Stand {zeit(doc.updated_at)}</p>
        </article>
      )}
      <nav aria-label="Rechtliches" className="klein">
        {['impressum', 'datenschutz', 'nutzungsbedingungen', 'community_regeln', 'moderationsrichtlinien', 'jugendschutz', 'kontakt'].map((k, i) => (
          <span key={k}>{i > 0 && ' · '}<Link to={`/rechtliches/${k}`}>{k.replace('_', '-').replace(/^./, (c) => c.toUpperCase())}</Link></span>
        ))}
      </nav>
    </div>
  );
}

export function Bald() {
  const { was = '' } = useParams();
  const texte: Record<string, [string, string]> = {
    buddy: ['Buddy-Suche', 'Die freiwillige Buddy-Vermittlung mit gegenseitiger Zustimmung entsteht in Phase 3. Bis dahin gibt es die Gruppe „Buddy-Suche“.'],
    veranstaltungen: ['Veranstaltungen', 'Der gemeinsame Veranstaltungskalender entsteht in Phase 3.'],
  };
  const [t, b] = texte[was] ?? ['In Vorbereitung', 'Diese Funktion ist noch in Arbeit.'];
  return (<><Seitentitel>{t}</Seitentitel><Meldung art="info">{b}</Meldung><Link to="/chats?ansicht=alle" className="knopf zweit">Zu den Gruppen</Link></>);
}

/** Überprüfung einer Moderationsentscheidung beantragen (auch für gesperrte Konten). */
export function Ueberpruefung() {
  const nav = useNavigate();
  const [sanktionen, setSanktionen] = useState<{ id: string; type: string; reason: string; starts_at: string; ends_at: string | null; lifted_at: string | null }[] | null>(null);
  const [wahl, setWahl] = useState('');
  const [text, setText] = useState('');
  const [msg, setMsg] = useState<{ art: 'erfolg' | 'fehler'; text: string } | null>(null);
  useEffect(() => {
    supabase.from('sanctions').select('id,type,reason,starts_at,ends_at,lifted_at').order('starts_at', { ascending: false })
      .then(({ data }) => setSanktionen(data ?? []));
  }, []);
  const ART: Record<string, string> = { warning: 'Verwarnung', mute: 'Stummschaltung', group_removal: 'Entfernung aus Gruppe', community_ban: 'Sperre' };
  return (
    <div className="inhalt" style={{ paddingBottom: '2rem' }}>
      <p><button className="knopf leise-knopf" onClick={() => nav(-1)}>← Zurück</button></p>
      <Seitentitel>Überprüfung beantragen</Seitentitel>
      <p>Wenn du eine Moderationsentscheidung für falsch hältst, kannst du eine erneute Prüfung durch einen Menschen beantragen.</p>
      {sanktionen === null ? <Laden /> : (
        <form className="karte" onSubmit={async (e) => {
          e.preventDefault();
          try { await rpc('request_review', { p_sanction: wahl || null, p_message: null, p_text: text }); setMsg({ art: 'erfolg', text: 'Dein Antrag ist eingegangen.' }); setText(''); }
          catch (err) { setMsg({ art: 'fehler', text: fehlertext(err) }); }
        }}>
          <div className="feld">
            <label htmlFor="sank">Welche Entscheidung?</label>
            <select id="sank" value={wahl} onChange={(e) => setWahl(e.target.value)}>
              <option value="">Allgemein / ein entfernter Beitrag</option>
              {sanktionen.map((s) => <option key={s.id} value={s.id}>{ART[s.type]} vom {zeit(s.starts_at)}{s.lifted_at ? ' (aufgehoben)' : ''}</option>)}
            </select>
          </div>
          <div className="feld">
            <label htmlFor="begr">Begründung</label>
            <textarea id="begr" minLength={5} maxLength={2000} required value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          {msg && <Meldung art={msg.art}>{msg.text}</Meldung>}
          <button className="knopf" disabled={text.trim().length < 5}>Antrag senden</button>
        </form>
      )}
    </div>
  );
}

/** Erneute Bestätigung nach wesentlicher Änderung der Community-Regeln. */
export function RegelnBestaetigen({ onDone }: { onDone: () => void }) {
  const [regeln, setRegeln] = useState('');
  const [ok, setOk] = useState(false);
  useEffect(() => {
    supabase.from('legal_documents').select('body').eq('key', 'community_regeln').maybeSingle().then(({ data }) => setRegeln(data?.body ?? ''));
  }, []);
  return (
    <div className="inhalt" style={{ paddingBottom: '2rem' }}>
      <h1>Die Community-Regeln wurden aktualisiert</h1>
      <div className="karte"><p style={{ whiteSpace: 'pre-wrap' }}>{regeln}</p></div>
      <label className="auswahl"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> Ich habe die aktualisierten Regeln gelesen und akzeptiere sie.</label>
      <button className="knopf" disabled={!ok} onClick={async () => { await rpc('accept_current_rules'); onDone(); }}>Weiter</button>
    </div>
  );
}

export function Einladung() {
  const { token = '' } = useParams();
  const nav = useNavigate();
  useEffect(() => {
    if (/^[a-f0-9]{48}$/.test(token)) sessionStorage.setItem('gs-einladung', token);
    nav('/', { replace: true });
  }, [token, nav]);
  return <Laden />;
}
