import { useEffect, useState } from 'react';
import { rpc } from '../../lib/supabase';
import { useAuth, useCan } from '../../lib/auth';
import { fehlertext } from '../../lib/errors';
import { PERMISSIONS, ROLLEN, type CommunityRole } from '../../lib/types';
import { Dialog, Laden, Meldung, Seitentitel, zeit } from '../../components/ui';
import { ZweiFaktorHinweis } from './Uebersicht';

interface Mitglied { id: string; display_name: string; status: string; community_role: CommunityRole; created_at: string; approved_at: string | null; permissions: string[]; group_count: number }
const STATUS: Record<string, string> = { pending: 'Freischaltung ausstehend', needs_info: 'Rückfrage', approved: 'Freigeschaltet', rejected: 'Abgelehnt', suspicious: 'Auffällig', banned: 'Gesperrt' };

export default function Mitglieder() {
  const { profile } = useAuth();
  const can = useCan();
  const gruender = profile?.community_role === 'founder';
  const [liste, setListe] = useState<Mitglied[] | null>(null);
  const [suche, setSuche] = useState('');
  const [status, setStatus] = useState('');
  const [auswahl, setAuswahl] = useState<Mitglied | null>(null);
  const [meldung, setMeldung] = useState<{ art: 'erfolg' | 'fehler'; text: string } | null>(null);

  async function laden() {
    try { setListe(await rpc<Mitglied[]>('admin_list_members', { p_search: suche || null, p_status: status || null })); }
    catch (e) { setMeldung({ art: 'fehler', text: fehlertext(e) }); setListe([]); }
  }
  useEffect(() => { laden(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [status]);

  async function tun(fn: () => Promise<unknown>, ok: string) {
    setMeldung(null);
    try { await fn(); setMeldung({ art: 'erfolg', text: ok }); await laden(); setAuswahl(null); } catch (e) { setMeldung({ art: 'fehler', text: fehlertext(e) }); }
  }

  return (
    <>
      <Seitentitel>Mitglieder</Seitentitel>
      <ZweiFaktorHinweis />
      {meldung && <Meldung art={meldung.art}>{meldung.text}</Meldung>}
      <form className="karte zeile" onSubmit={(e) => { e.preventDefault(); laden(); }}>
        <div className="wachsen"><label htmlFor="m-suche">Name suchen</label><input id="m-suche" type="search" value={suche} onChange={(e) => setSuche(e.target.value)} /></div>
        <div><label htmlFor="m-status">Status</label>
          <select id="m-status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Alle</option>{Object.entries(STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select></div>
        <button className="knopf" style={{ alignSelf: 'flex-end' }}>Suchen</button>
      </form>
      {liste === null ? <Laden /> : (
        <ul className="liste karte">
          {liste.map((m) => (
            <li key={m.id}>
              <button className="listeneintrag" style={{ width: '100%', background: 'none', border: 0, font: 'inherit', textAlign: 'left', cursor: 'pointer' }} onClick={() => setAuswahl(m)}>
                <div className="wachsen">
                  <strong>{m.display_name}</strong>
                  <div className="klein leise">{ROLLEN[m.community_role]} · {STATUS[m.status]} · {m.group_count} Gruppen · seit {zeit(m.created_at)}</div>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      {auswahl && (
        <Dialog titel={auswahl.display_name} onClose={() => setAuswahl(null)}>
          <p className="leise">{ROLLEN[auswahl.community_role]} · {STATUS[auswahl.status]}</p>
          {auswahl.community_role === 'founder' ? <Meldung art="info">Der Gründer-Account ist geschützt.</Meldung> : (
            <>
              {gruender && auswahl.status === 'approved' && (
                <fieldset>
                  <legend>Rolle (nur Gründer)</legend>
                  <select aria-label="Rolle" value={auswahl.community_role}
                    onChange={(e) => tun(() => rpc('set_community_role', { p_user: auswahl.id, p_role: e.target.value }), 'Rolle geändert.')}>
                    {(['community_admin', 'moderator', 'member', 'new_member'] as CommunityRole[]).map((r) => <option key={r} value={r}>{ROLLEN[r]}</option>)}
                  </select>
                  {['community_admin', 'moderator'].includes(auswahl.community_role) && (
                    <div style={{ marginTop: '0.5rem' }}>
                      <p className="klein leise">Individuelle Berechtigungen:</p>
                      {Object.entries(PERMISSIONS).map(([k, l]) => (
                        <label className="auswahl" key={k}>
                          <input type="checkbox" checked={auswahl.permissions.includes(k)}
                            onChange={(e) => tun(() => rpc('set_permission', { p_user: auswahl.id, p_perm: k, p_grant: e.target.checked }), 'Berechtigung gespeichert.')} />
                          {l}
                        </label>
                      ))}
                    </div>
                  )}
                  {auswahl.community_role === 'community_admin' && (
                    <button className="knopf zweit" style={{ marginTop: '0.5rem' }} onClick={() => confirm('Übertragung der Gründerrolle an diese Person starten? Sie wird erst nach der Sicherheits-Wartezeit wirksam und kann bis dahin abgebrochen werden.') &&
                      tun(() => rpc('initiate_founder_transfer', { p_to: auswahl.id }), 'Übertragung gestartet. Die Person kann sie nach Ablauf der Wartezeit annehmen.')}>
                      Gründerrolle übertragen …
                    </button>
                  )}
                </fieldset>
              )}
              <Sanktion m={auswahl} darfSperren={can('members.ban')} onDone={(t) => tun(async () => {}, t)} />
            </>
          )}
        </Dialog>
      )}
    </>
  );
}

function Sanktion({ m, darfSperren, onDone }: { m: Mitglied; darfSperren: boolean; onDone: (t: string) => void }) {
  const [art, setArt] = useState('warning');
  const [grund, setGrund] = useState('');
  const [stunden, setStunden] = useState('');
  const [fehler, setFehler] = useState('');
  return (
    <fieldset>
      <legend>Moderationsmaßnahme (communityweit)</legend>
      <select aria-label="Maßnahme" value={art} onChange={(e) => setArt(e.target.value)}>
        <option value="warning">Verwarnung</option>
        <option value="mute">Stummschalten</option>
        {darfSperren && <option value="community_ban">Für die gesamte Community sperren</option>}
      </select>
      <div className="feld" style={{ marginTop: '0.5rem' }}>
        <label htmlFor="s-grund">Begründung (für Nachvollziehbarkeit)</label>
        <textarea id="s-grund" value={grund} onChange={(e) => setGrund(e.target.value)} />
      </div>
      {art !== 'warning' && (
        <div className="feld"><label htmlFor="s-dauer">Dauer in Stunden (leer = unbefristet)</label>
          <input id="s-dauer" type="number" min={1} value={stunden} onChange={(e) => setStunden(e.target.value)} /></div>
      )}
      <p className="klein leise">Bitte keine dauerhafte Sperre allein aufgrund einer automatischen Bewertung. Die Person kann eine Überprüfung beantragen.</p>
      {fehler && <Meldung art="fehler">{fehler}</Meldung>}
      <button className={`knopf${art === 'community_ban' ? ' gefahr' : ''}`} disabled={grund.trim().length < 3} onClick={async () => {
        try {
          await rpc('issue_sanction', { p_user: m.id, p_type: art, p_group: null, p_reason: grund, p_hours: stunden ? Number(stunden) : null });
          onDone('Maßnahme gespeichert.');
        } catch (e) { setFehler(fehlertext(e)); }
      }}>Maßnahme ausführen</button>
    </fieldset>
  );
}
