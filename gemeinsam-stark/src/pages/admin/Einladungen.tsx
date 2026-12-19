import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { rpc, supabase } from '../../lib/supabase';
import { fehlertext } from '../../lib/errors';
import { Laden, Meldung, Seitentitel, zeit } from '../../components/ui';
import { ZweiFaktorHinweis } from './Uebersicht';

interface Einladung { id: string; note: string | null; max_uses: number; uses: number; expires_at: string; revoked_at: string | null; created_at: string }

export default function Einladungen() {
  const [liste, setListe] = useState<Einladung[] | null>(null);
  const [stunden, setStunden] = useState(168);
  const [max, setMax] = useState(1);
  const [notiz, setNotiz] = useState('');
  const [link, setLink] = useState<{ url: string; qr: string } | null>(null);
  const [meldung, setMeldung] = useState<{ art: 'erfolg' | 'fehler'; text: string } | null>(null);

  async function laden() {
    const { data } = await supabase.from('invites').select('id,note,max_uses,uses,expires_at,revoked_at,created_at').order('created_at', { ascending: false }).limit(100);
    setListe((data as Einladung[]) ?? []);
  }
  useEffect(() => { laden(); }, []);

  async function erstellen() {
    setMeldung(null);
    try {
      const token = await rpc<string>('create_invite', { p_hours: stunden, p_max_uses: max, p_note: notiz || null });
      const url = `${window.location.origin}/einladung/${token}`;
      setLink({ url, qr: await QRCode.toDataURL(url, { margin: 1, width: 260 }) });
      setNotiz('');
      await laden();
    } catch (e) { setMeldung({ art: 'fehler', text: fehlertext(e) }); }
  }

  return (
    <>
      <Seitentitel>Einladungen</Seitentitel>
      <ZweiFaktorHinweis />
      {meldung && <Meldung art={meldung.art}>{meldung.text}</Meldung>}
      <section className="karte">
        <h2>Neuen Einladungslink erstellen</h2>
        <p className="leise klein">Eingeladene Personen registrieren sich wie alle anderen und werden trotzdem persönlich freigeschaltet. Der Link wird nur jetzt angezeigt – gespeichert wird lediglich ein Prüfwert.</p>
        <div className="feld"><label htmlFor="e-dauer">Gültig für</label>
          <select id="e-dauer" value={stunden} onChange={(e) => setStunden(Number(e.target.value))}>
            <option value={24}>1 Tag</option><option value={168}>7 Tage</option><option value={720}>30 Tage</option>
          </select></div>
        <div className="feld"><label htmlFor="e-max">Wie oft nutzbar?</label>
          <input id="e-max" type="number" min={1} max={500} value={max} onChange={(e) => setMax(Number(e.target.value))} />
          <p className="hilfe">Für eine WhatsApp-Gruppe z. B. die ungefähre Mitgliederzahl, für eine einzelne Person 1.</p></div>
        <div className="feld"><label htmlFor="e-notiz">Notiz (z. B. „Umzug WhatsApp Pacing“)</label>
          <input id="e-notiz" type="text" maxLength={200} value={notiz} onChange={(e) => setNotiz(e.target.value)} /></div>
        <button className="knopf" onClick={erstellen}>Link erstellen</button>
        {link && (
          <div style={{ marginTop: '1rem' }}>
            <Meldung art="erfolg">Link erstellt. Bitte jetzt kopieren – er wird nicht noch einmal angezeigt.</Meldung>
            <input type="text" readOnly value={link.url} aria-label="Einladungslink" onFocus={(e) => e.target.select()} />
            <div className="zeile" style={{ marginTop: '0.5rem' }}>
              <button className="knopf zweit" onClick={() => navigator.clipboard?.writeText(link.url)}>Kopieren</button>
              <a className="knopf zweit" href={link.qr} download="einladung-qr.png">QR-Code speichern</a>
            </div>
            <img src={link.qr} alt="QR-Code mit dem Einladungslink" width={220} height={220} style={{ marginTop: '0.5rem', background: '#fff', borderRadius: 8 }} />
          </div>
        )}
      </section>
      <section className="karte">
        <h2>Bisherige Einladungen</h2>
        {liste === null ? <Laden /> : liste.length === 0 ? <p className="leise">Noch keine.</p> : (
          <ul className="liste">{liste.map((e) => {
            const aktiv = !e.revoked_at && new Date(e.expires_at) > new Date() && e.uses < e.max_uses;
            return (
              <li key={e.id} className="listeneintrag">
                <div className="wachsen">
                  <strong>{e.note ?? 'Ohne Notiz'}</strong>
                  <div className="klein leise">{e.uses}/{e.max_uses} genutzt · gültig bis {zeit(e.expires_at)} · {aktiv ? 'aktiv' : e.revoked_at ? 'widerrufen' : 'abgelaufen'}</div>
                </div>
                {aktiv && <button className="knopf leise-knopf" onClick={async () => { try { await rpc('revoke_invite', { p_invite: e.id }); await laden(); } catch (err) { setMeldung({ art: 'fehler', text: fehlertext(err) }); } }}>Widerrufen</button>}
              </li>
            );
          })}</ul>
        )}
      </section>
    </>
  );
}
