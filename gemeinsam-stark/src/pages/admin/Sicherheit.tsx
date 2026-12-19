import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { rpc, supabase } from '../../lib/supabase';
import { useCan } from '../../lib/auth';
import { fehlertext } from '../../lib/errors';
import { Laden, Meldung, Seitentitel, zeit } from '../../components/ui';
import { ZweiFaktorHinweis } from './Uebersicht';

type Bereich = 'faelle' | 'zurueck' | 'sanktionen' | 'ereignisse' | 'regeln' | 'protokoll';
interface Fall { id: string; kind: string; status: string; severity: string; group_id: string | null; message_id: string | null; subject_user_id: string | null; summary: string; created_at: string; resolution: string | null }
interface Nachricht { id: string; group_id: string; author_id: string | null; body: string | null; moderation_reasons: string[]; moderation_score: number; created_at: string }

const ART: Record<string, string> = {
  held_message: 'Zurückgehaltener Beitrag', review_message: 'Beitrag zur Sichtung', report: 'Meldung', spam: 'Spamverdacht',
  suspicious_signup: 'Auffällige Registrierung', link_review: 'Link eines neuen Mitglieds', appeal: 'Antrag auf Überprüfung',
};
const SCHWERE: Record<string, string> = { low: 'niedrig', medium: 'mittel', high: 'hoch' };

export default function Sicherheit() {
  const can = useCan();
  const [bereich, setBereich] = useState<Bereich>('faelle');
  const [meldung, setMeldung] = useState<{ art: 'erfolg' | 'fehler'; text: string } | null>(null);
  const [nurOffen, setNurOffen] = useState(true);
  const [faelle, setFaelle] = useState<Fall[] | null>(null);
  const [zurueck, setZurueck] = useState<Nachricht[] | null>(null);
  const [daten, setDaten] = useState<Record<string, unknown>[] | null>(null);
  const [gruppen, setGruppen] = useState<Record<string, string>>({});

  async function laden() {
    setMeldung(null);
    const g = await supabase.from('groups').select('id,name');
    setGruppen(Object.fromEntries((g.data ?? []).map((x: { id: string; name: string }) => [x.id, x.name])));
    if (bereich === 'faelle') {
      let q = supabase.from('moderation_cases').select('*').order('created_at', { ascending: false }).limit(200);
      if (nurOffen) q = q.in('status', ['open', 'in_progress']);
      const { data, error } = await q;
      if (error) setMeldung({ art: 'fehler', text: fehlertext(error) });
      setFaelle((data as Fall[]) ?? []);
    } else if (bereich === 'zurueck') {
      const { data } = await supabase.from('messages').select('id,group_id,author_id,body,moderation_reasons,moderation_score,created_at').eq('status', 'held').is('deleted_at', null).order('created_at').limit(200);
      setZurueck((data as Nachricht[]) ?? []);
    } else {
      const tab = { sanktionen: 'sanctions', ereignisse: 'security_events', regeln: 'moderation_rules', protokoll: 'audit_log' }[bereich];
      const order = bereich === 'regeln' ? 'category' : bereich === 'sanktionen' ? 'starts_at' : 'created_at';
      const { data, error } = await supabase.from(tab).select('*').order(order, { ascending: bereich === 'regeln' }).limit(300);
      if (error) setMeldung({ art: 'fehler', text: fehlertext(error) });
      setDaten(data ?? []);
    }
  }
  useEffect(() => { laden(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [bereich, nurOffen]);

  async function tun(fn: () => Promise<unknown>, ok: string) {
    try { await fn(); await laden(); setMeldung({ art: 'erfolg', text: ok }); } catch (e) { setMeldung({ art: 'fehler', text: fehlertext(e) }); }
  }

  const tabs: [Bereich, string, boolean][] = [
    ['faelle', 'Moderationsfälle', true], ['zurueck', 'Zurückgehaltene Beiträge', true],
    ['sanktionen', 'Maßnahmen & Sperren', true], ['ereignisse', 'Sicherheitswarnungen', can('security.view')],
    ['regeln', 'Prüfregeln', can('security.view') || can('content.moderate')], ['protokoll', 'Moderationsverlauf', can('security.view')],
  ];

  return (
    <>
      <Seitentitel>Sicherheitszentrale</Seitentitel>
      <ZweiFaktorHinweis />
      <div className="tabs" role="group" aria-label="Bereich">
        {tabs.filter((t) => t[2]).map(([k, l]) => <button key={k} aria-pressed={bereich === k} onClick={() => setBereich(k)}>{l}</button>)}
      </div>
      {meldung && <Meldung art={meldung.art}>{meldung.text}</Meldung>}

      {bereich === 'faelle' && (
        <>
          <label className="auswahl"><input type="checkbox" checked={nurOffen} onChange={(e) => setNurOffen(e.target.checked)} /> Nur offene Fälle</label>
          {faelle === null ? <Laden /> : faelle.length === 0 ? <p>Keine Fälle. 🌿</p> : faelle.map((f) => (
            <article key={f.id} className={`karte${f.severity === 'high' ? ' wichtig' : ''}`}>
              <div className="zeile zwischen">
                <strong>{ART[f.kind] ?? f.kind}</strong>
                <span className="etikett">Dringlichkeit: {SCHWERE[f.severity]}</span>
              </div>
              <p className="klein leise">{zeit(f.created_at)}{f.group_id ? ` · ${gruppen[f.group_id] ?? 'Gruppe'}` : ''} · {f.status === 'open' ? 'offen' : f.status === 'in_progress' ? 'in Bearbeitung' : f.status === 'resolved' ? 'erledigt' : 'verworfen'}</p>
              <p>{f.summary}</p>
              {f.resolution && <p className="klein">Ergebnis: {f.resolution}</p>}
              <div className="zeile">
                {f.message_id && f.group_id && <Link className="knopf zweit" to={`/chats/${f.group_id}#m-${f.message_id}`}>Beitrag ansehen</Link>}
                {f.kind === 'suspicious_signup' && <Link className="knopf zweit" to="../antraege">Zu den Anträgen</Link>}
                {['open', 'in_progress'].includes(f.status) && (
                  <>
                    {f.status === 'open' && <button className="knopf leise-knopf" onClick={() => tun(() => rpc('resolve_case', { p_case: f.id, p_status: 'in_progress', p_resolution: null }), 'Übernommen.')}>Übernehmen</button>}
                    <button className="knopf leise-knopf" onClick={() => tun(() => rpc('resolve_case', { p_case: f.id, p_status: 'resolved', p_resolution: prompt('Kurze Notiz zum Ergebnis (optional):') || 'erledigt' }), 'Fall abgeschlossen.')}>Abschließen</button>
                    <button className="knopf leise-knopf" onClick={() => tun(() => rpc('resolve_case', { p_case: f.id, p_status: 'dismissed', p_resolution: 'Fehlalarm' }), 'Als Fehlalarm verworfen.')}>Fehlalarm</button>
                  </>
                )}
              </div>
            </article>
          ))}
        </>
      )}

      {bereich === 'zurueck' && (zurueck === null ? <Laden /> : zurueck.length === 0 ? <p>Keine zurückgehaltenen Beiträge.</p> : zurueck.map((m) => (
        <article key={m.id} className="karte wichtig">
          <p className="klein leise">{gruppen[m.group_id]} · {zeit(m.created_at)} · Punktzahl {m.moderation_score} · {m.moderation_reasons.join(', ')}</p>
          <p style={{ whiteSpace: 'pre-wrap' }}>{m.body}</p>
          <div className="zeile">
            <button className="knopf" onClick={() => tun(() => rpc('moderate_message', { p_message: m.id, p_action: 'approve' }), 'Freigegeben – die automatische Einstufung war falsch.')}>Freigeben</button>
            <button className="knopf gefahr" onClick={() => tun(() => rpc('moderate_message', { p_message: m.id, p_action: 'remove' }), 'Entfernt.')}>Entfernen</button>
          </div>
        </article>
      )))}

      {!['faelle', 'zurueck'].includes(bereich) && (daten === null ? <Laden /> : (
        <div className="karte" style={{ overflowX: 'auto' }}>
          {daten.length === 0 ? <p className="leise">Keine Einträge.</p> : (
            <table className="tabelle">
              <thead><tr>{Object.keys(daten[0]).filter((k) => !['id', 'pattern'].includes(k) || bereich === 'regeln').slice(0, 7).map((k) => <th key={k}>{k}</th>)}
                {bereich === 'sanktionen' && <th>Aktion</th>}</tr></thead>
              <tbody>{daten.map((d, i) => (
                <tr key={i}>
                  {Object.entries(d).filter(([k]) => !['id', 'pattern'].includes(k) || bereich === 'regeln').slice(0, 7).map(([k, v]) => (
                    <td key={k} className="klein">{typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v ?? '–')}</td>
                  ))}
                  {bereich === 'sanktionen' && <td>{!d.lifted_at && <button className="knopf leise-knopf" onClick={() => {
                    const g = prompt('Begründung für die Aufhebung:');
                    if (g) tun(() => rpc('lift_sanction', { p_sanction: d.id, p_reason: g }), 'Maßnahme aufgehoben.');
                  }}>Aufheben</button>}</td>}
                </tr>
              ))}</tbody>
            </table>
          )}
          {bereich === 'regeln' && <p className="klein leise" style={{ marginTop: '0.75rem' }}>Ab {30} Punkten erfolgt eine menschliche Sichtung, ab {60} Punkten wird ein Beitrag vor Veröffentlichung zurückgehalten (anpassbar unter Einstellungen). Die Regeln können derzeit per SQL angepasst werden; eine Bearbeitungsmaske folgt.</p>}
        </div>
      ))}
    </>
  );
}
