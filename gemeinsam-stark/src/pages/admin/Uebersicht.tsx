import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { rpc } from '../../lib/supabase';
import { useAuth, useCan } from '../../lib/auth';
import { useGroups } from '../../lib/groups';
import { fehlertext } from '../../lib/errors';
import { Meldung, Seitentitel } from '../../components/ui';

export function ZweiFaktorHinweis() {
  const { aal } = useAuth();
  if (aal === 'aal2') return null;
  return (
    <Meldung art="hinweis">
      Verwaltungsfunktionen erfordern eine bestätigte Zwei-Faktor-Anmeldung. <Link to="/profil/sicherheit">Jetzt einrichten bzw. bestätigen</Link>
    </Meldung>
  );
}

const STAT: [string, string][] = [
  ['registriert', 'Registriert'], ['freigeschaltet', 'Freigeschaltet'], ['ausstehend', 'Anträge offen'],
  ['verdaechtig', 'Verdächtige Anträge'], ['gesperrt', 'Gesperrt'], ['aktive_gruppen', 'Aktive Gruppen'],
  ['offene_faelle', 'Offene Moderationsfälle'], ['zurueckgehalten', 'Zurückgehaltene Beiträge'],
  ['offene_meldungen', 'Offene Meldungen'], ['nachrichten_7_tage', 'Nachrichten (7 Tage)'],
  ['sicherheitswarnungen_7_tage', 'Sicherheits\u00ADwarnungen (7 Tage)'],
];

export default function Uebersicht() {
  const { profile } = useAuth();
  const can = useCan();
  const { groups } = useGroups();
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [fehler, setFehler] = useState('');
  const eigeneGruppen = groups.filter((g) => g.role === 'group_admin' || g.role === 'moderator');

  useEffect(() => {
    if (can('members.approve') || can('security.view') || can('groups.manage')) {
      rpc<Record<string, number>>('admin_dashboard_stats').then(setStats).catch((e) => setFehler(fehlertext(e)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id]);

  const bereiche = [
    { to: 'antraege', titel: 'Mitglieds\u00ADanträge', symbol: '📝', recht: 'members.approve' },
    { to: 'mitglieder', titel: 'Mitglieder, Rollen & Rechte', symbol: '👥', recht: ['members.manage', 'members.ban', 'members.approve'] },
    { to: 'gruppen', titel: 'Gruppen & Kategorien', symbol: '🗂️', recht: 'groups.manage' },
    { to: 'ankuendigungen', titel: 'Ankündigungs\u00ADzentrale', symbol: '📣', recht: 'announcements.publish' },
    { to: 'sicherheit', titel: 'Sicherheits- & Moderations\u00ADzentrale', symbol: '🛡️', recht: ['reports.handle', 'content.moderate', 'security.view'] },
    { to: 'einladungen', titel: 'Einladungslinks & QR-Codes', symbol: '🔗', recht: 'invites.create' },
    { to: 'einstellungen', titel: 'Einstellungen & Rechtstexte', symbol: '⚙️', recht: 'settings.manage' },
  ].filter((b) => (Array.isArray(b.recht) ? b.recht.some(can) : can(b.recht)));

  return (
    <>
      <Seitentitel>{profile?.community_role === 'founder' ? 'Gründer-Dashboard' : 'Verwaltung'}</Seitentitel>
      <ZweiFaktorHinweis />
      {fehler && <Meldung art="fehler">{fehler}</Meldung>}
      {stats && (
        <section className="karte" aria-label="Kennzahlen">
          <h2>Auf einen Blick</h2>
          <p className="klein leise">Nur zusammengefasste Zahlen – keine Auswertung einzelner Mitglieder.</p>
          <div className="raster">
            {STAT.map(([k, l]) => (
              <div key={k} className="kachel" style={{ minHeight: 80 }}>
                <span style={{ fontSize: '1.6em' }}>{stats[k] ?? 0}</span>
                <span className="leise">{l}</span>
              </div>
            ))}
          </div>
        </section>
      )}
      <div className="raster">
        {bereiche.map((b) => (
          <Link key={b.to} className="kachel" to={b.to}><span className="symbol" aria-hidden="true">{b.symbol}</span>{b.titel}</Link>
        ))}
      </div>
      {eigeneGruppen.length > 0 && (
        <section className="karte" style={{ marginTop: '1rem' }}>
          <h2>Meine Gruppenleitung</h2>
          <ul className="liste">
            {eigeneGruppen.map((g) => (
              <li key={g.group_id}><Link className="listeneintrag" to={`gruppe/${g.group_id}`}>
                <span className="wachsen">{g.name}</span><span className="etikett">{g.role === 'group_admin' ? 'Gruppen-Admin' : 'Moderation'}</span>
              </Link></li>
            ))}
          </ul>
        </section>
      )}
      <section className="karte nur-normal" style={{ marginTop: '1rem' }}>
        <h2>Server &amp; Speicher</h2>
        <p className="leise">Auslastung, Speicherplatz und Backups werden im Supabase-Dashboard des Projekts angezeigt (Region EU). Eine Anzeige in der App folgt.</p>
      </section>
    </>
  );
}
