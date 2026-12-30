import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { rpc, supabase } from '../lib/supabase';
import { useAuth, useCan } from '../lib/auth';
import { useGroups } from '../lib/groups';
import { fehlertext } from '../lib/errors';
import type { Message } from '../lib/types';
import { Dialog, Initialen, Laden, Meldung, zeit } from '../components/ui';
import { useGruppenbilder } from '../lib/gruppenbilder';

const EMOJIS = ['👍', '❤️', '🤗', '💪', '🙏', '😊', '😢', '💡'];
const GRUENDE: [string, string][] = [
  ['spam', 'Spam'], ['werbung', 'Unerwünschte Werbung'], ['betrug', 'Betrug / Abzocke'],
  ['beleidigung', 'Beleidigung'], ['belaestigung', 'Belästigung'], ['bedrohung', 'Bedrohung'],
  ['heilversprechen', 'Irreführendes Heilversprechen'], ['persoenliche_daten', 'Persönliche Daten'], ['sonstiges', 'Sonstiges'],
];
const SEITE = 60;

interface Gruppe { id: string; name: string; short_description: string; info_text: string; rules: string; posting: string; status: string; texts_are_placeholders: boolean; is_announcement_channel: boolean }
interface Reaktion { message_id: string; user_id: string; emoji: string }

export default function Chat() {
  const { id = '' } = useParams();
  const ort = useLocation();
  const nav = useNavigate();
  const { session, profile } = useAuth();
  const can = useCan();
  const { groups, reload: reloadGroups } = useGroups();
  const ich = session?.user.id;
  const meine = groups.find((g) => g.group_id === id);
  const logoPfad = meine?.logo_path ?? null;
  const bilder = useGruppenbilder([logoPfad]);
  const bild = logoPfad ? bilder[logoPfad] : null;
  const verwaltet = meine?.role === 'group_admin' || can('groups.manage');
  const moderiert = verwaltet || meine?.role === 'moderator' || can('content.moderate');

  const [gruppe, setGruppe] = useState<Gruppe | null>(null);
  const [nachrichten, setNachrichten] = useState<Message[] | null>(null);
  const [mehr, setMehr] = useState(false);
  const [namen, setNamen] = useState<Record<string, string>>({});
  const [reaktionen, setReaktionen] = useState<Reaktion[]>([]);
  const [gemerkt, setGemerkt] = useState<Set<string>>(new Set());
  const [text, setText] = useState('');
  const [antwortAuf, setAntwortAuf] = useState<Message | null>(null);
  const [bearbeiten, setBearbeiten] = useState<Message | null>(null);
  const [melden, setMelden] = useState<Message | null>(null);
  /** Nur bei einer Nachricht sind die Aktionen aufgeklappt – hält den Verlauf ruhig. */
  const [offen, setOffen] = useState<string | null>(null);
  const [info, setInfo] = useState(false);
  const [hinweis, setHinweis] = useState<{ art: 'erfolg' | 'fehler' | 'hinweis'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const ende = useRef<HTMLDivElement>(null);

  const namenLaden = useCallback(async (ids: (string | null)[]) => {
    const fehlend = [...new Set(ids.filter((x): x is string => !!x))].filter((x) => !(x in namen));
    if (!fehlend.length) return;
    const { data } = await supabase.from('member_profiles').select('id,display_name').in('id', fehlend);
    setNamen((n) => {
      const neu = { ...n };
      fehlend.forEach((f) => { neu[f] = 'Ehemaliges Mitglied'; });
      (data ?? []).forEach((p: { id: string; display_name: string }) => { neu[p.id] = p.display_name; });
      return neu;
    });
  }, [namen]);

  const reaktionenLaden = useCallback(async (ids: string[]) => {
    if (!ids.length) return;
    const { data } = await supabase.from('message_reactions').select('message_id,user_id,emoji').in('message_id', ids);
    setReaktionen((r) => [...r.filter((x) => !ids.includes(x.message_id)), ...((data as Reaktion[]) ?? [])]);
  }, []);

  const laden = useCallback(async (vor?: string) => {
    let q = supabase.from('messages').select('*').eq('group_id', id).order('created_at', { ascending: false }).limit(SEITE);
    if (vor) q = q.lt('created_at', vor);
    const { data, error } = await q;
    if (error) { setHinweis({ art: 'fehler', text: fehlertext(error) }); setNachrichten([]); return; }
    const liste = ((data as Message[]) ?? []).reverse();
    setMehr(liste.length === SEITE);
    setNachrichten((alt) => (vor ? [...liste, ...(alt ?? [])] : liste));
    namenLaden(liste.map((m) => m.author_id));
    reaktionenLaden(liste.map((m) => m.id));
  }, [id, namenLaden, reaktionenLaden]);

  // Verpasste Nachrichten nachholen: nach jedem (Wieder-)Verbinden der Echtzeit-Verbindung und wenn
  // die App wieder in den Vordergrund kommt (Handys trennen Verbindungen im Hintergrund).
  const nachholen = useCallback(async () => {
    const { data, error } = await supabase.from('messages').select('*').eq('group_id', id)
      .order('created_at', { ascending: false }).limit(SEITE);
    if (error || !data?.length) return;
    const neu = (data as Message[]).reverse();
    setNachrichten((alt) => {
      if (!alt) return neu;
      const alle = new Map(alt.map((m) => [m.id, m]));
      neu.forEach((m) => alle.set(m.id, m));
      return [...alle.values()].filter((m) => !m.deleted_at)
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    });
    namenLaden(neu.map((m) => m.author_id));
    reaktionenLaden(neu.map((m) => m.id));
  }, [id, namenLaden, reaktionenLaden]);
  const nachholenRef = useRef(nachholen);
  nachholenRef.current = nachholen;

  useEffect(() => {
    const sichtbar = () => { if (document.visibilityState === 'visible') nachholenRef.current(); };
    document.addEventListener('visibilitychange', sichtbar);
    return () => document.removeEventListener('visibilitychange', sichtbar);
  }, []);

  useEffect(() => {
    setNachrichten(null); setGruppe(null); setAntwortAuf(null);
    supabase.from('groups').select('id,name,short_description,info_text,rules,posting,status,texts_are_placeholders,is_announcement_channel')
      .eq('id', id).maybeSingle().then(({ data }) => setGruppe(data as Gruppe));
    supabase.from('saved_messages').select('message_id').then(({ data }) => setGemerkt(new Set((data ?? []).map((d: { message_id: string }) => d.message_id))));
    laden();
    rpc('mark_group_read', { p_group: id }).then(reloadGroups).catch(() => {});

    // Echtzeit: Supabase liefert nur Zeilen, die diese Person laut RLS sehen darf
    const kanal = supabase.channel(`gruppe-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `group_id=eq.${id}` }, (p) => {
        const neu = p.new as Message;
        if (!neu?.id) return;
        setNachrichten((alt) => {
          if (!alt) return alt;
          const i = alt.findIndex((m) => m.id === neu.id);
          if (neu.deleted_at) return alt.filter((m) => m.id !== neu.id);
          if (i >= 0) { const k = [...alt]; k[i] = neu; return k; }
          return [...alt, neu];
        });
        namenLaden([neu.author_id]);
        if (document.visibilityState === 'visible') rpc('mark_group_read', { p_group: id }).catch(() => {});
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'message_reactions' }, (p) => {
        const mid = ((p.new as Reaktion)?.message_id ?? (p.old as Reaktion)?.message_id);
        if (mid) reaktionenLaden([mid]);
      })
      // Der Server bestätigt separat, ab wann Datenbank-Änderungen wirklich geliefert werden.
      // Erst dann nachholen – sonst könnte eine Nachricht genau in dieser Lücke verloren gehen.
      .on('system', {}, (p: { extension?: string; status?: string }) => {
        if (p?.extension === 'postgres_changes' && p?.status === 'ok') nachholenRef.current();
      })
      .subscribe((status) => { if (status === 'SUBSCRIBED') nachholenRef.current(); });
    return () => { supabase.removeChannel(kanal); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    const anker = ort.hash.slice(1);
    if (anker && nachrichten) document.getElementById(anker)?.scrollIntoView({ block: 'center' });
    else ende.current?.scrollIntoView({ block: 'end' });
  }, [nachrichten?.length]);

  const nachId = useMemo(() => new Map((nachrichten ?? []).map((m) => [m.id, m])), [nachrichten]);

  async function senden(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true); setHinweis(null);
    try {
      const [r] = await rpc<{ message_id: string; status: string; notice: string | null }[]>('send_message', {
        p_group: id, p_body: text, p_reply_to: antwortAuf?.id ?? null,
      });
      setText(''); setAntwortAuf(null);
      if (r?.notice) setHinweis({ art: 'hinweis', text: r.notice });
      await laden();
    } catch (err) {
      setHinweis({ art: 'fehler', text: fehlertext(err) });
    } finally { setBusy(false); }
  }

  async function aktion(fn: () => Promise<unknown>, erfolg?: string) {
    setHinweis(null);
    try { await fn(); if (erfolg) setHinweis({ art: 'erfolg', text: erfolg }); await laden(); } catch (err) { setHinweis({ art: 'fehler', text: fehlertext(err) }); }
  }

  function vorlesen(m: Message) {
    if (!('speechSynthesis' in window)) { setHinweis({ art: 'hinweis', text: 'Vorlesen wird von diesem Browser nicht unterstützt.' }); return; }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(`${m.title ? m.title + '. ' : ''}${m.body ?? ''}`);
    u.lang = 'de-DE';
    window.speechSynthesis.speak(u);
  }

  if (!meine && groups.length > 0 && nachrichten !== null && !moderiert) {
    return <Meldung art="hinweis">Du bist kein Mitglied dieser Gruppe. <Link to="/chats?ansicht=alle">Zu allen Gruppen</Link></Meldung>;
  }

  const darfSchreiben = gruppe?.status === 'active' && (gruppe.posting === 'all' || verwaltet);

  return (
    <>
      <div className="zeile zwischen" style={{ marginBottom: '0.5rem' }}>
        <div className="wachsen zeile" style={{ gap: '0.6rem', flexWrap: 'nowrap', alignItems: 'center' }}>
          {bild && <Initialen name={meine?.name ?? ''} bild={bild} />}
          <div className="wachsen">
            <Link to="/chats" className="klein">← Chats</Link>
            <h1 style={{ margin: 0 }} className="abschneiden">{gruppe?.name ?? meine?.name ?? 'Gruppe'}</h1>
          </div>
        </div>
        <button className="knopf zweit" onClick={() => setInfo(true)}>Info</button>
      </div>
      {gruppe?.status === 'archived' && <Meldung art="info">Diese Gruppe ist archiviert. Beiträge können gelesen, aber nicht mehr geschrieben werden.</Meldung>}
      {hinweis && <Meldung art={hinweis.art}>{hinweis.text}</Meldung>}

      {nachrichten === null ? <Laden /> : (
        <div className="chat" aria-live="polite" aria-relevant="additions">
          {mehr && <button className="knopf zweit" onClick={() => laden(nachrichten[0]?.created_at)}>Ältere Nachrichten laden</button>}
          {nachrichten.length === 0 && <p className="leise">Noch keine Nachrichten. Magst du den Anfang machen?</p>}
          {nachrichten.filter((m) => m.pinned).map((m) => (
            <div key={'pin' + m.id} className="meldung info klein">📌 Angeheftet: <a href={`#m-${m.id}`}>{m.title ?? (m.body ?? '').slice(0, 80)}</a></div>
          ))}
          {nachrichten.map((m) => {
            const eigen = m.author_id === ich;
            const zitat = m.reply_to ? nachId.get(m.reply_to) : null;
            const rs = reaktionen.filter((r) => r.message_id === m.id);
            return (
              <article key={m.id} id={`m-${m.id}`}
                className={`nachricht${eigen ? ' eigen' : ''}${m.is_official ? ' offiziell' : ''}${m.status !== 'published' ? ' zurueck' : ''}`}
                aria-label={`Nachricht von ${m.is_official ? 'Community-Verwaltung' : namen[m.author_id ?? ''] ?? '…'}`}>
                <div className="kopfzeile">
                  <span className="autor">{m.is_official ? 'Community-Verwaltung' : eigen ? 'Du' : namen[m.author_id ?? ''] ?? '…'}</span>
                  {m.is_official && <span className="etikett offiziell">Offizieller Beitrag</span>}
                  {m.important && <span className="etikett warnung">Wichtig</span>}
                  <time dateTime={m.created_at}>{zeit(m.created_at)}</time>
                  {m.edited_at && <span>(bearbeitet)</span>}
                  {m.status === 'held' && <span className="etikett warnung">Wird geprüft{moderiert && m.moderation_reasons?.length ? `: ${m.moderation_reasons.join(', ')}` : ''}</span>}
                  {m.status === 'removed' && <span className="etikett">Entfernt</span>}
                </div>
                {zitat && <div className="zitat">↪ {namen[zitat.author_id ?? ''] ?? ''}: {(zitat.body ?? '').slice(0, 140)}</div>}
                {m.title && <h3 style={{ margin: '0.2em 0' }}>{m.title}</h3>}
                <div className="text">{m.body}</div>
                {rs.length > 0 && (
                  <div className="reaktionen">
                    {EMOJIS.filter((e) => rs.some((r) => r.emoji === e)).map((e) => {
                      const anz = rs.filter((r) => r.emoji === e).length;
                      const mein = rs.some((r) => r.emoji === e && r.user_id === ich);
                      return (
                        <button key={e} aria-pressed={mein} aria-label={`${e} ${anz}`}
                          onClick={() => aktion(() => rpc('toggle_reaction', { p_message: m.id, p_emoji: e }))}>{e} {anz}</button>
                      );
                    })}
                  </div>
                )}
                {m.status === 'published' && (
                  <button type="button" className="aktionen-schalter" aria-expanded={offen === m.id}
                    aria-controls={`aktionen-${m.id}`} onClick={() => setOffen((o) => (o === m.id ? null : m.id))}>
                    <span aria-hidden="true">{offen === m.id ? '✕' : '⋯'}</span>
                    <span className="sr-only">{offen === m.id ? 'Aktionen schließen' : 'Aktionen für diese Nachricht'}</span>
                  </button>
                )}
                {m.status === 'published' && offen === m.id && (
                  <div className="aktionen" id={`aktionen-${m.id}`}>
                    {darfSchreiben && <button onClick={() => { setAntwortAuf(m); setOffen(null); }}>Antworten</button>}
                    <details>
                      <summary style={{ cursor: 'pointer', minHeight: 40, display: 'inline-flex', alignItems: 'center', padding: '0 0.5em', color: 'var(--akzent-text)', fontSize: '0.85em' }}>Reagieren</summary>
                      <div className="reaktionen">
                        {EMOJIS.map((e) => <button key={e} onClick={() => aktion(() => rpc('toggle_reaction', { p_message: m.id, p_emoji: e }))} aria-label={`Mit ${e} reagieren`}>{e}</button>)}
                      </div>
                    </details>
                    <button onClick={() => aktion(async () => {
                      const an = await rpc<boolean>('toggle_saved', { p_message: m.id });
                      setGemerkt((s) => { const n = new Set(s); if (an) n.add(m.id); else n.delete(m.id); return n; });
                    })}>{gemerkt.has(m.id) ? '🔖 Gemerkt' : 'Merken'}</button>
                    <button onClick={() => vorlesen(m)}>Vorlesen</button>
                    {eigen && !m.is_official && <button onClick={() => setBearbeiten(m)}>Bearbeiten</button>}
                    {eigen && !m.is_official && <button onClick={() => confirm('Diese Nachricht wirklich löschen?') && aktion(() => rpc('delete_own_message', { p_message: m.id }), 'Nachricht gelöscht.')}>Löschen</button>}
                    {!eigen && <button onClick={() => setMelden(m)}>Melden</button>}
                    {verwaltet && <button onClick={() => aktion(() => rpc('pin_message', { p_message: m.id, p_pinned: !m.pinned }))}>{m.pinned ? 'Loslösen' : 'Anheften'}</button>}
                    {moderiert && !eigen && <button onClick={() => confirm('Beitrag entfernen?') && aktion(() => rpc('moderate_message', { p_message: m.id, p_action: 'remove' }), 'Beitrag entfernt.')}>Entfernen</button>}
                  </div>
                )}
                {m.status === 'held' && moderiert && !eigen && (
                  <div className="aktionen">
                    <button onClick={() => aktion(() => rpc('moderate_message', { p_message: m.id, p_action: 'approve' }), 'Beitrag freigegeben.')}>Freigeben</button>
                    <button onClick={() => aktion(() => rpc('moderate_message', { p_message: m.id, p_action: 'remove' }), 'Beitrag entfernt.')}>Entfernen</button>
                  </div>
                )}
              </article>
            );
          })}
          <div ref={ende} />
        </div>
      )}

      {darfSchreiben ? (
        <form className="eingabe" onSubmit={senden}>
          {antwortAuf && (
            <div className="zeile zwischen klein leise">
              <span className="abschneiden wachsen">Antwort auf: {(antwortAuf.body ?? '').slice(0, 80)}</span>
              <button type="button" className="knopf leise-knopf" onClick={() => setAntwortAuf(null)}>Abbrechen</button>
            </div>
          )}
          <label htmlFor="nachricht" className="sr-only">Nachricht schreiben</label>
          <div className="zeile" style={{ alignItems: 'flex-end', flexWrap: 'nowrap' }}>
            <textarea id="nachricht" className="wachsen" maxLength={4000} placeholder="Nachricht schreiben …" value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) senden(e as unknown as FormEvent); }} />
            <button className="knopf" disabled={busy || !text.trim()}>Senden</button>
          </div>
        </form>
      ) : gruppe?.posting === 'admins' && gruppe.status === 'active' ? (
        <p className="leise klein">In dieser Gruppe schreibt nur die Community-Verwaltung.</p>
      ) : null}

      {info && gruppe && (
        <Dialog titel={gruppe.name} onClose={() => setInfo(false)}>
          {bild && <Initialen name={gruppe.name} bild={bild} gross />}
          {gruppe.texts_are_placeholders && <Meldung art="hinweis">Die Gruppentexte sind vorläufige Platzhalter.</Meldung>}
          <p>{gruppe.short_description}</p>
          <h3>Über die Gruppe</h3>
          <p style={{ whiteSpace: 'pre-wrap' }}>{gruppe.info_text}</p>
          <h3>Gruppenregeln</h3>
          <p style={{ whiteSpace: 'pre-wrap' }}>{gruppe.rules}</p>
          <div className="stapel">
            {meine && (
              <button className="knopf zweit breit" onClick={() => aktion(async () => {
                await rpc('set_group_notifications', { p_group: id, p_level: null, p_muted: !meine.self_muted });
                await reloadGroups();
              }, meine.self_muted ? 'Stummschaltung aufgehoben.' : 'Gruppe stummgeschaltet.')}>
                {meine.self_muted ? 'Stummschaltung aufheben' : 'Gruppe stummschalten'}
              </button>
            )}
            {meine && !gruppe.is_announcement_channel && (
              <button className="knopf gefahr breit" onClick={async () => {
                if (!confirm(`„${gruppe.name}“ wirklich verlassen? Du siehst danach die Beiträge dieser Gruppe nicht mehr.`)) return;
                try { await rpc('leave_group', { p_group: id }); await reloadGroups(); nav('/chats'); } catch (err) { setHinweis({ art: 'fehler', text: fehlertext(err) }); setInfo(false); }
              }}>Gruppe verlassen</button>
            )}
            {verwaltet && <Link className="knopf zweit breit" to={`/verwaltung/gruppe/${id}`}>Gruppe verwalten</Link>}
          </div>
        </Dialog>
      )}

      {bearbeiten && <Bearbeiten m={bearbeiten} onClose={() => setBearbeiten(null)} onSave={(t) => aktion(async () => {
        const st = await rpc<string>('edit_message', { p_message: bearbeiten.id, p_body: t });
        setBearbeiten(null);
        if (st === 'held') setHinweis({ art: 'hinweis', text: 'Die geänderte Nachricht wird kurz von der Moderation geprüft.' });
      })} />}

      {melden && <Melden m={melden} onClose={() => setMelden(null)} onSent={() => { setMelden(null); setHinweis({ art: 'erfolg', text: 'Danke! Die Moderation kümmert sich darum.' }); }} />}
      {profile?.community_role === 'new_member' && <p className="klein leise">Hinweis: Als neues Mitglied werden Beiträge mit Links in den ersten Tagen kurz geprüft.</p>}
    </>
  );
}

function Bearbeiten({ m, onClose, onSave }: { m: Message; onClose: () => void; onSave: (t: string) => void }) {
  const [t, setT] = useState(m.body ?? '');
  return (
    <Dialog titel="Nachricht bearbeiten" onClose={onClose}>
      <label htmlFor="bearb" className="sr-only">Text</label>
      <textarea id="bearb" maxLength={4000} value={t} onChange={(e) => setT(e.target.value)} />
      <div className="zeile" style={{ marginTop: '0.75rem' }}>
        <button className="knopf" onClick={() => onSave(t)} disabled={!t.trim()}>Speichern</button>
        <button className="knopf zweit" onClick={onClose}>Abbrechen</button>
      </div>
    </Dialog>
  );
}

function Melden({ m, onClose, onSent }: { m: Message; onClose: () => void; onSent: () => void }) {
  const [grund, setGrund] = useState('spam');
  const [notiz, setNotiz] = useState('');
  const [fehler, setFehler] = useState('');
  return (
    <Dialog titel="Beitrag melden" onClose={onClose}>
      <p className="leise klein">Die Meldung geht an die zuständige Moderation. Die gemeldete Person erfährt nicht, wer gemeldet hat.</p>
      <fieldset>
        <legend>Grund</legend>
        {GRUENDE.map(([k, l]) => (
          <label className="auswahl" key={k}><input type="radio" name="grund" checked={grund === k} onChange={() => setGrund(k)} /> {l}</label>
        ))}
      </fieldset>
      <div className="feld">
        <label htmlFor="notiz">Hinweis an die Moderation (optional)</label>
        <textarea id="notiz" maxLength={1000} value={notiz} onChange={(e) => setNotiz(e.target.value)} />
      </div>
      {fehler && <Meldung art="fehler">{fehler}</Meldung>}
      <button className="knopf" onClick={async () => {
        try { await rpc('report_message', { p_message: m.id, p_reason: grund, p_note: notiz || null }); onSent(); } catch (e) { setFehler(fehlertext(e)); }
      }}>Meldung senden</button>
    </Dialog>
  );
}
