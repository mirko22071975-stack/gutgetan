import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { fehlertext } from '../lib/errors';
import { Meldung } from '../components/ui';

type Modus = 'anmelden' | 'registrieren' | 'link' | 'vergessen';

export default function Anmelden() {
  const eingeladen = Boolean(sessionStorage.getItem('gs-einladung'));
  const [modus, setModus] = useState<Modus>(eingeladen ? 'registrieren' : 'anmelden');
  const [email, setEmail] = useState('');
  const [passwort, setPasswort] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  const [erfolg, setErfolg] = useState('');

  const redirect = `${window.location.origin}/aufnahme`;

  async function absenden(e: FormEvent) {
    e.preventDefault();
    setFehler(''); setErfolg(''); setBusy(true);
    try {
      if (modus === 'anmelden') {
        const { error } = await supabase.auth.signInWithPassword({ email, password: passwort });
        if (error) throw error;
      } else if (modus === 'registrieren') {
        if (passwort.length < 10) throw new Error('weak password');
        const { error } = await supabase.auth.signUp({
          email, password: passwort,
          options: { emailRedirectTo: redirect, data: { display_name: name.trim() || undefined } },
        });
        if (error) throw error;
        setErfolg('Fast geschafft! Wir haben dir eine E-Mail geschickt. Bitte bestätige deine Adresse über den Link darin. Danach beantwortest du ein paar kurze Aufnahmefragen.');
      } else if (modus === 'link') {
        const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: redirect, shouldCreateUser: false } });
        if (error) throw error;
        setErfolg('Wenn ein Konto zu dieser Adresse existiert, ist ein Anmeldelink unterwegs.');
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/profil/passwort` });
        if (error) throw error;
        setErfolg('Wenn ein Konto zu dieser Adresse existiert, erhältst du eine E-Mail zum Zurücksetzen.');
      }
    } catch (err) {
      setFehler(fehlertext(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="app">
      <main id="hauptinhalt" className="inhalt" style={{ maxWidth: 520, paddingBottom: '2rem' }}>
        <div style={{ textAlign: 'center', margin: '1.5rem 0' }}>
          <img src={`${import.meta.env.BASE_URL}logo.png`} alt="" className="logo" width={110} height={110} style={{ margin: '0 auto' }} />
          <h1 style={{ marginTop: '0.5rem', marginBottom: 0 }}>Gemeinsam Stark</h1>
          <p className="leise">Dein Netzwerk. Dein Wissen. Deine Gemeinschaft.</p>
        </div>

        {eingeladen && <Meldung art="erfolg">Du wurdest eingeladen. Schön, dass du da bist!</Meldung>}

        <div className="tabs" role="group" aria-label="Anmeldeart">
          <button aria-pressed={modus === 'anmelden'} onClick={() => setModus('anmelden')}>Anmelden</button>
          <button aria-pressed={modus === 'registrieren'} onClick={() => setModus('registrieren')}>Neu registrieren</button>
          <button aria-pressed={modus === 'link'} onClick={() => setModus('link')}>Ohne Passwort</button>
        </div>

        <form className="karte" onSubmit={absenden} noValidate>
          {modus === 'registrieren' && (
            <>
              <p>Gemeinsam Stark ist eine <strong>geschlossene Community</strong>. Nach der Registrierung prüft die Verwaltung deinen Aufnahmeantrag persönlich.</p>
              <div className="feld">
                <label htmlFor="name">Wie möchtest du angesprochen werden? <span className="leise">(optional)</span></label>
                <input id="name" type="text" autoComplete="nickname" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
                <p className="hilfe">Ein Vorname oder Spitzname genügt. Kein Klarname nötig.</p>
              </div>
            </>
          )}
          {modus === 'link' && <p>Du bekommst einen Anmeldelink per E-Mail – ganz ohne Passwort.</p>}
          <div className="feld">
            <label htmlFor="email">E-Mail-Adresse</label>
            <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          {(modus === 'anmelden' || modus === 'registrieren') && (
            <div className="feld">
              <label htmlFor="pw">Passwort</label>
              <input id="pw" type="password" required minLength={10}
                autoComplete={modus === 'registrieren' ? 'new-password' : 'current-password'}
                value={passwort} onChange={(e) => setPasswort(e.target.value)} />
              {modus === 'registrieren' && <p className="hilfe">Mindestens 10 Zeichen. Ein Passwort-Manager hilft.</p>}
            </div>
          )}
          {fehler && <Meldung art="fehler">{fehler}</Meldung>}
          {erfolg && <Meldung art="erfolg">{erfolg}</Meldung>}
          <button className="knopf breit" disabled={busy || !email}>
            {busy ? 'Bitte warten …' : modus === 'anmelden' ? 'Anmelden' : modus === 'registrieren' ? 'Registrieren' : modus === 'link' ? 'Anmeldelink senden' : 'Link zum Zurücksetzen senden'}
          </button>
          {modus === 'anmelden' && (
            <p style={{ marginTop: '1rem', marginBottom: 0 }}>
              <button type="button" className="knopf leise-knopf" onClick={() => setModus('vergessen')}>Passwort vergessen?</button>
            </p>
          )}
        </form>

        <p className="klein leise">
          Die Telefonnummer wird nicht benötigt. Angaben zu Diagnosen sind freiwillig.{' '}
          <Link to="/rechtliches/datenschutz">Datenschutz</Link> · <Link to="/rechtliches/nutzungsbedingungen">Nutzungsbedingungen</Link> ·{' '}
          <Link to="/rechtliches/impressum">Impressum</Link> ·{' '}
          <Link to="/rechtliches/community_regeln">Community-Regeln</Link>
        </p>
      </main>
    </div>
  );
}
