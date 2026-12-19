import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useGroups } from '../lib/groups';
import type { Message } from '../lib/types';
import { Laden, Meldung, Seitentitel, zeit } from '../components/ui';

const BEREICHE = ['PDF-Bibliothek', 'Linksammlung', 'Bildergalerie', 'Videothek', 'Studienbibliothek', 'Formulare', 'Anlaufstellen'];

export default function Wissen() {
  const { groups } = useGroups();
  const [angeheftet, setAngeheftet] = useState<Message[] | null>(null);
  useEffect(() => {
    supabase.from('messages').select('*').eq('pinned', true).eq('status', 'published').order('created_at', { ascending: false }).limit(50)
      .then(({ data }) => setAngeheftet((data as Message[]) ?? []));
  }, []);
  const name = (id: string) => groups.find((g) => g.group_id === id)?.name ?? '';

  return (
    <>
      <Seitentitel>Wissen</Seitentitel>
      <Meldung art="info">
        Die zentrale Wissensbibliothek (PDFs, Links, Studien, Formulare, Anlaufstellen) wird in <strong>Phase 2</strong> gebaut.
        Bis dahin findest du hier alle angehefteten Beiträge aus deinen Gruppen.
      </Meldung>
      <section className="karte">
        <h2>Angeheftete Beiträge</h2>
        {angeheftet === null ? <Laden /> : angeheftet.length === 0 ? <p className="leise">Noch nichts angeheftet.</p> : (
          <ul className="liste">
            {angeheftet.map((m) => (
              <li key={m.id}>
                <Link className="listeneintrag" to={`/chats/${m.group_id}#m-${m.id}`}>
                  <div className="wachsen">
                    <div className="zeile">{m.is_official && <span className="etikett offiziell">Offiziell</span>}<strong className="abschneiden">{m.title ?? (m.body ?? '').slice(0, 70)}</strong></div>
                    <div className="leise klein">{name(m.group_id)} · {zeit(m.created_at)}</div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="karte nur-normal">
        <h2>Geplante Bereiche</h2>
        <ul>{BEREICHE.map((b) => <li key={b}>{b}</li>)}</ul>
        <p className="klein leise">Jeder Eintrag erhält Quelle, Datum, Prüfstatus und Kennzeichnung (z. B. „Wissenschaftliche Studie“ oder „Persönlicher Erfahrungsbericht“).</p>
      </section>
    </>
  );
}
