import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { useGroups } from '../lib/groups';
import type { Message } from '../lib/types';
import { Dialog, Laden, zeit } from '../components/ui';

const KACHELN = [
  { id: 'gruppen', to: '/chats', symbol: '💬', titel: 'Meine Gruppen', text: 'Austausch in deinen Gruppen' },
  { id: 'suche', to: '/suche', symbol: '⌕', titel: 'Intelligente Suche', text: 'In allen deinen Gruppen suchen' },
  { id: 'wissen', to: '/wissen', symbol: '📚', titel: 'Wissensbibliothek', text: 'Angeheftetes Wissen' },
  { id: 'regional', to: '/chats?ansicht=regional', symbol: '📍', titel: 'Regionale Vernetzung', text: 'Gruppen nach Bundesland' },
  { id: 'buddy', to: '/bald/buddy', symbol: '🤝', titel: 'Buddy-Suche', text: 'In Vorbereitung' },
  { id: 'termine', to: '/bald/veranstaltungen', symbol: '📅', titel: 'Veranstaltungen', text: 'In Vorbereitung' },
  { id: 'merkliste', to: '/profil/merkliste', symbol: '🔖', titel: 'Merkliste', text: 'Gespeicherte Beiträge' },
];

type Ank = Pick<Message, 'id' | 'group_id' | 'title' | 'body' | 'important' | 'created_at'>;

export default function Start() {
  const { profile, settings, updateSettings } = useAuth();
  const { groups, loaded, unread } = useGroups();
  const [ank, setAnk] = useState<Ank[] | null>(null);
  const [anpassen, setAnpassen] = useState(false);
  const versteckt = settings?.home_layout ?? [];
  const ankKanal = groups.find((g) => g.is_announcement_channel);

  useEffect(() => {
    if (!ankKanal) { if (loaded) setAnk([]); return; }
    supabase.from('messages').select('id,group_id,title,body,important,created_at')
      .eq('group_id', ankKanal.group_id).eq('is_official', true).eq('status', 'published')
      .order('created_at', { ascending: false }).limit(settings?.energy_mode ? 2 : 3)
      .then(({ data }) => setAnk((data as Ank[]) ?? []));
  }, [ankKanal?.group_id, loaded, settings?.energy_mode]);

  const ungelesen = groups.filter((g) => Number(g.unread) > 0 && !g.self_muted);
  const stunde = new Date().getHours();
  const gruss = stunde < 11 ? 'Guten Morgen' : stunde < 18 ? 'Hallo' : 'Guten Abend';

  return (
    <>
      <h1>{gruss}, {profile?.display_name}!</h1>
      <p className="leise nur-normal">Schön, dass du da bist. Nimm dir, was dir heute guttut.</p>

      <section aria-labelledby="ank-titel" className="karte offiziell">
        <h2 id="ank-titel">Wichtige Ankündigungen</h2>
        {ank === null ? <Laden /> : ank.length === 0 ? <p className="leise">Zurzeit keine Ankündigungen.</p> : (
          <ul className="liste">
            {ank.map((a) => (
              <li key={a.id}>
                <Link className="listeneintrag" to={`/chats/${a.group_id}#m-${a.id}`}>
                  <div className="wachsen">
                    <div className="zeile">
                      {a.important && <span className="etikett warnung">Wichtig</span>}
                      <strong>{a.title}</strong>
                    </div>
                    <div className="leise klein abschneiden">{a.body}</div>
                    <div className="leise klein">{zeit(a.created_at)}</div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="ungelesen-titel" className="karte">
        <h2 id="ungelesen-titel">Ungelesene Nachrichten</h2>
        {!loaded ? <Laden /> : unread === 0 ? <p className="leise" style={{ margin: 0 }}>Alles gelesen. 🌿</p> : (
          <>
            <p className="nur-energie">Du hast {unread} ungelesene Nachrichten in {ungelesen.length} Gruppen.</p>
            <ul className="liste nur-normal">
              {ungelesen.slice(0, 5).map((g) => (
                <li key={g.group_id}>
                  <Link className="listeneintrag" to={`/chats/${g.group_id}`}>
                    <span className="wachsen abschneiden">{g.name}</span>
                    <span className="badge">{g.unread}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link className="knopf zweit nur-energie" to="/chats">Zu den Chats</Link>
          </>
        )}
      </section>

      <section aria-labelledby="schnell-titel" className="nur-normal">
        <div className="zeile zwischen">
          <h2 id="schnell-titel" style={{ margin: 0 }}>Für dich</h2>
          <button className="knopf leise-knopf" onClick={() => setAnpassen(true)}>Startseite anpassen</button>
        </div>
        <div className="raster" style={{ marginTop: '0.75rem' }}>
          {KACHELN.filter((k) => !versteckt.includes(k.id)).map((k) => (
            <Link key={k.id} to={k.to} className="kachel">
              <span className="symbol" aria-hidden="true">{k.symbol}</span>
              <span>{k.titel}</span>
              <span className="leise">{k.text}</span>
            </Link>
          ))}
        </div>
      </section>

      {anpassen && (
        <Dialog titel="Startseite anpassen" onClose={() => setAnpassen(false)}>
          <p className="leise">Wähle, welche Bereiche du auf der Startseite sehen möchtest.</p>
          {KACHELN.map((k) => (
            <label className="auswahl" key={k.id}>
              <input type="checkbox" checked={!versteckt.includes(k.id)}
                onChange={(e) => updateSettings({ home_layout: e.target.checked ? versteckt.filter((v) => v !== k.id) : [...versteckt, k.id] })} />
              {k.titel}
            </label>
          ))}
        </Dialog>
      )}
    </>
  );
}
