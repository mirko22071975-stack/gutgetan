import { useEffect, useState } from 'react';
import { rpc } from '../../lib/supabase';
import { fehlertext } from '../../lib/errors';
import { Laden, Meldung, Seitentitel, zeit } from '../../components/ui';
import { ZweiFaktorHinweis } from './Uebersicht';

interface Antrag {
  id: string; email: string; email_confirmed: boolean; preferred_name: string; heard_from: string; motivation: string;
  interests: string[]; status: string; suspicion_score: number; suspicion_reasons: string[]; admin_question: string | null;
  applicant_answer: string | null; created_at: string; invited: boolean;
}

const GRUND: Record<string, string> = {
  automatisiertes_formular: 'Unsichtbares Formularfeld ausgefüllt (typisch für Bots)',
  auffaellige_registrierung: 'Registrierung während einer Registrierungswelle oder mit Wegwerf-Adresse',
  identischer_antragstext: 'Gleicher Antragstext wie bei einem anderen Konto',
  link_im_antrag: 'Link im Antragstext',
};

export default function Antraege() {
  const [liste, setListe] = useState<Antrag[] | null>(null);
  const [fehler, setFehler] = useState('');
  const [notiz, setNotiz] = useState<Record<string, string>>({});

  async function laden() {
    try { setListe(await rpc<Antrag[]>('admin_list_applications', { p_status: 'open' })); } catch (e) { setFehler(fehlertext(e)); setListe([]); }
  }
  useEffect(() => { laden(); }, []);

  async function entscheiden(a: Antrag, d: 'approve' | 'reject' | 'needs_info' | 'suspicious') {
    setFehler('');
    try { await rpc('decide_application', { p_application: a.id, p_decision: d, p_note: notiz[a.id] || null }); await laden(); }
    catch (e) { setFehler(fehlertext(e)); }
  }

  return (
    <>
      <Seitentitel>Mitgliedsanträge</Seitentitel>
      <ZweiFaktorHinweis />
      {fehler && <Meldung art="fehler">{fehler}</Meldung>}
      {liste === null ? <Laden /> : liste.length === 0 ? <p>Keine offenen Anträge. 🌿</p> : liste.map((a) => (
        <article key={a.id} className={`karte${a.status === 'suspicious' ? ' wichtig' : ''}`}>
          <div className="zeile zwischen">
            <h2 style={{ margin: 0 }}>{a.preferred_name}</h2>
            <span className="etikett">{a.status === 'needs_info' ? 'Rückfrage gestellt' : a.status === 'suspicious' ? 'Auffällig' : 'Neu'}</span>
          </div>
          <p className="klein leise">{a.email} · {a.email_confirmed ? 'E-Mail bestätigt' : 'E-Mail NICHT bestätigt'} · {zeit(a.created_at)}{a.invited ? ' · mit Einladung' : ''}</p>
          {a.suspicion_reasons.length > 0 && (
            <Meldung art="hinweis">
              <strong>Hinweise der automatischen Prüfung</strong> (Punktzahl {a.suspicion_score}) – nur eine Einschätzung, keine Entscheidung:
              <ul style={{ margin: '0.3em 0 0' }}>{a.suspicion_reasons.map((r) => <li key={r}>{GRUND[r] ?? r}</li>)}</ul>
            </Meldung>
          )}
          <p><strong>Aufmerksam geworden durch:</strong><br />{a.heard_from}</p>
          <p><strong>Beweggrund:</strong><br /><span style={{ whiteSpace: 'pre-wrap' }}>{a.motivation}</span></p>
          {a.interests.length > 0 && <p><strong>Interessen:</strong> {a.interests.join(', ')}</p>}
          {a.admin_question && <p><strong>Rückfrage:</strong> {a.admin_question}<br /><strong>Antwort:</strong> {a.applicant_answer ?? '– noch keine –'}</p>}
          <div className="feld">
            <label htmlFor={`n-${a.id}`}>Rückfrage bzw. interne Notiz</label>
            <textarea id={`n-${a.id}`} value={notiz[a.id] ?? ''} onChange={(e) => setNotiz({ ...notiz, [a.id]: e.target.value })} />
          </div>
          <div className="zeile">
            <button className="knopf" onClick={() => entscheiden(a, 'approve')}>Freischalten</button>
            <button className="knopf zweit" onClick={() => entscheiden(a, 'needs_info')} disabled={!notiz[a.id]?.trim()}>Rückfrage senden</button>
            <button className="knopf zweit" onClick={() => entscheiden(a, 'suspicious')}>Als verdächtig markieren</button>
            <button className="knopf gefahr" onClick={() => confirm('Antrag ablehnen?') && entscheiden(a, 'reject')}>Ablehnen</button>
          </div>
        </article>
      ))}
    </>
  );
}
