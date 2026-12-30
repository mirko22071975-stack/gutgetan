import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { rpc } from '../lib/supabase';
import { fehlertext } from '../lib/errors';
import { useGroups } from '../lib/groups';
import { useGruppenbilder } from '../lib/gruppenbilder';
import type { DirectoryGroup } from '../lib/types';
import { Initialen, Laden, Meldung, Seitentitel, zeit } from '../components/ui';

export default function Chats() {
  const [params, setParams] = useSearchParams();
  const ansicht = params.get('ansicht') ?? 'meine';
  const { groups, loaded, reload } = useGroups();
  const [verzeichnis, setVerzeichnis] = useState<DirectoryGroup[] | null>(null);
  const [meldung, setMeldung] = useState<{ art: 'erfolg' | 'fehler'; text: string } | null>(null);

  async function ladeVerzeichnis() {
    try { setVerzeichnis(await rpc<DirectoryGroup[]>('group_directory')); } catch (e) { setMeldung({ art: 'fehler', text: fehlertext(e) }); }
  }
  useEffect(() => { if (ansicht !== 'meine') ladeVerzeichnis(); }, [ansicht]);

  const bilder = useGruppenbilder([...groups.map((g) => g.logo_path), ...(verzeichnis ?? []).map((g) => g.logo_path)]);

  const kategorien = useMemo(() => {
    const m = new Map<string, DirectoryGroup[]>();
    (verzeichnis ?? []).filter((g) => (ansicht === 'regional' ? g.is_regional : true))
      .forEach((g) => m.set(g.category, [...(m.get(g.category) ?? []), g]));
    return [...m.entries()];
  }, [verzeichnis, ansicht]);

  async function beitreten(g: DirectoryGroup) {
    setMeldung(null);
    try {
      const status = await rpc<string>('join_group', { p_group: g.id });
      setMeldung({ art: 'erfolg', text: status === 'pending' ? `Beitrittsanfrage für „${g.name}“ gesendet. Die Gruppenleitung entscheidet.` : `Du bist jetzt in „${g.name}“.` });
      await Promise.all([ladeVerzeichnis(), reload()]);
    } catch (e) { setMeldung({ art: 'fehler', text: fehlertext(e) }); }
  }

  return (
    <>
      <Seitentitel>Chats</Seitentitel>
      <div className="tabs" role="group" aria-label="Ansicht">
        <button aria-pressed={ansicht === 'meine'} onClick={() => setParams({})}>Meine Gruppen</button>
        <button aria-pressed={ansicht === 'alle'} onClick={() => setParams({ ansicht: 'alle' })}>Alle Gruppen</button>
        <button aria-pressed={ansicht === 'regional'} onClick={() => setParams({ ansicht: 'regional' })}>Regional</button>
      </div>
      {meldung && <Meldung art={meldung.art}>{meldung.text}</Meldung>}

      {ansicht === 'meine' ? (
        !loaded ? <Laden /> : (
          <ul className="liste karte" style={{ padding: '0 0.75rem' }}>
            {groups.map((g) => (
              <li key={g.group_id}>
                <Link className="listeneintrag" to={`/chats/${g.group_id}`}>
                  <Initialen name={g.name} bild={g.logo_path ? bilder[g.logo_path] : null} />
                  <div className="wachsen">
                    <div className="abschneiden"><strong>{g.name}</strong>{g.is_announcement_channel && <> <span className="etikett offiziell">Offiziell</span></>}</div>
                    <div className="leise klein abschneiden">
                      {g.category}{g.last_message_at ? ` · ${zeit(g.last_message_at)}` : ''}{g.self_muted ? ' · stumm' : ''}
                      {g.group_status === 'archived' ? ' · archiviert' : ''}
                    </div>
                  </div>
                  {Number(g.unread) > 0 && <span className="badge" aria-label={`${g.unread} ungelesen`}>{g.unread}</span>}
                </Link>
              </li>
            ))}
            {groups.length === 0 && <li className="leise" style={{ padding: '1rem 0' }}>Du bist noch in keiner Gruppe. Schau unter „Alle Gruppen“.</li>}
          </ul>
        )
      ) : verzeichnis === null ? <Laden /> : (
        kategorien.map(([kat, liste]) => (
          <section key={kat} className="karte" aria-label={kat}>
            <h2>{kat}</h2>
            <ul className="liste">
              {liste.map((g) => (
                <li key={g.id} className="listeneintrag" style={{ alignItems: 'flex-start' }}>
                  <Initialen name={g.name} bild={g.logo_path ? bilder[g.logo_path] : null} />
                  <div className="wachsen">
                    <strong>{g.name}</strong>
                    <div className="klein leise">
                      {g.texts_are_placeholders ? 'Beschreibung folgt.' : g.short_description}
                      {g.member_count !== null && ` · ${g.member_count} Mitglieder`}
                    </div>
                    <div style={{ marginTop: '0.4rem' }}>
                      {g.status === 'closed' ? <span className="etikett">Geschlossen{g.is_youth_protected ? ' – Jugendschutzkonzept in Arbeit' : ''}</span>
                        : g.my_status === 'active' ? <Link className="knopf zweit" to={`/chats/${g.id}`}>Öffnen</Link>
                        : g.my_status === 'pending' ? <span className="etikett">Anfrage gesendet</span>
                        : g.my_status === 'removed' ? <span className="etikett">Kein Zugang</span>
                        : g.access === 'invite_only' ? <span className="etikett">Nur auf Einladung</span>
                        : <button className="knopf zweit" onClick={() => beitreten(g)}>{g.access === 'approval' ? 'Beitritt anfragen' : 'Beitreten'}</button>}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </>
  );
}
