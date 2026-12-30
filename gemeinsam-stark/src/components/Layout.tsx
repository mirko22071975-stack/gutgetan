import { NavLink, Outlet, Link } from 'react-router-dom';
import { useAuth, isAdministrative } from '../lib/auth';

const NAV = [
  { to: '/', label: 'Start', symbol: '⌂', end: true },
  { to: '/chats', label: 'Chats', symbol: '💬' },
  { to: '/suche', label: 'Suche', symbol: '⌕' },
  { to: '/wissen', label: 'Wissen', symbol: '📚' },
  { to: '/profil', label: 'Profil', symbol: '👤' },
];

export function Layout({ unread = 0 }: { unread?: number }) {
  const { profile, permissions, settings, updateSettings } = useAuth();
  return (
    <div className="app">
      <a className="skip-link" href="#hauptinhalt">Zum Inhalt springen</a>
      <header className="kopf">
        <img src={`${import.meta.env.BASE_URL}logo.png`} alt="" className="logo" width={40} height={40} />
        <p className="titel">Gemeinsam Stark</p>
        <button
          className="knopf leise-knopf"
          aria-pressed={settings?.energy_mode ?? false}
          onClick={() => updateSettings({ energy_mode: !settings?.energy_mode })}
          title="Energiesparmodus ein- oder ausschalten"
        >
          {settings?.energy_mode ? '🔋 Energiesparen an' : '🔋'}
          <span className="sr-only">Energiesparmodus</span>
        </button>
        {isAdministrative(profile, permissions) && (
          <Link to="/verwaltung" className="knopf leise-knopf kopf-verwaltung">Verwaltung</Link>
        )}
      </header>
      <main id="hauptinhalt" className="inhalt" tabIndex={-1}>
        <Outlet />
      </main>
      <nav className="navigation" aria-label="Hauptnavigation">
        <ul>
          {NAV.map((n) => (
            <li key={n.to}>
              <NavLink to={n.to} end={n.end}>
                <span className="nav-symbol" aria-hidden="true">{n.symbol}</span>
                <span>
                  {n.label}
                  {n.to === '/chats' && unread > 0 && (
                    <> <span className="badge" aria-label={`${unread} ungelesen`}>{unread > 99 ? '99+' : unread}</span></>
                  )}
                </span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
