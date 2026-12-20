import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth, isAdministrative } from './lib/auth';
import { GroupsProvider, useGroups } from './lib/groups';
import { backendConfigured, istDemo, rpc } from './lib/supabase';
import DemoLeiste from '@demo/DemoLeiste';
import { Layout } from './components/Layout';
import { Laden } from './components/ui';
import Anmelden from './pages/Anmelden';
import Aufnahme from './pages/Aufnahme';
import Start from './pages/Start';
import Chats from './pages/Chats';
import Chat from './pages/Chat';
import Suche from './pages/Suche';
import Wissen from './pages/Wissen';
import Profil, { Merkliste } from './pages/Profil';
import { Bald, Einladung, Passwort, Rechtliches, RegelnBestaetigen, Ueberpruefung, ZweiFaktor } from './pages/Sonstiges';

// Verwaltung wird nur bei Bedarf geladen
const Uebersicht = lazy(() => import('./pages/admin/Uebersicht'));
const Antraege = lazy(() => import('./pages/admin/Antraege'));
const Mitglieder = lazy(() => import('./pages/admin/Mitglieder'));
const Gruppen = lazy(() => import('./pages/admin/Gruppen'));
const GruppeVerwalten = lazy(() => import('./pages/admin/Gruppen').then((m) => ({ default: m.GruppeVerwalten })));
const Ankuendigungen = lazy(() => import('./pages/admin/Ankuendigungen'));
const Sicherheit = lazy(() => import('./pages/admin/Sicherheit'));
const Einladungen = lazy(() => import('./pages/admin/Einladungen'));
const Einstellungen = lazy(() => import('./pages/admin/Einstellungen'));

function Einrichtung() {
  return (
    <main className="inhalt" style={{ paddingBottom: '2rem' }}>
      <h1>Gemeinsam Stark – Einrichtung</h1>
      <div className="meldung hinweis">
        <p>Die App ist noch nicht mit dem Backend verbunden.</p>
        <p>Bitte <code>.env.example</code> nach <code>.env</code> kopieren und die Werte des Supabase-Projekts eintragen. Die Schritt-für-Schritt-Anleitung steht in <code>docs/05-installation-und-betrieb.md</code>.</p>
      </div>
    </main>
  );
}

function Geschuetzt() {
  const { loading, session, profile, permissions, reload } = useAuth();
  const { groups, unread } = useGroups();
  const [regelVersion, setRegelVersion] = useState<number | null>(null);
  useEffect(() => {
    rpc<{ rules_version: number }>('public_community_info').then((i) => setRegelVersion(i.rules_version)).catch(() => {});
  }, []);

  if (loading) return <main className="inhalt"><Laden /></main>;
  if (!session) {
    return (
      <Routes>
        <Route path="/einladung/:token" element={<Einladung />} />
        <Route path="/rechtliches/:key" element={<Rechtliches />} />
        <Route path="*" element={<Anmelden />} />
      </Routes>
    );
  }
  if (!profile || profile.status !== 'approved') {
    return (
      <Routes>
        <Route path="/rechtliches/:key" element={<Rechtliches />} />
        <Route path="/ueberpruefung" element={<Ueberpruefung />} />
        <Route path="*" element={<Aufnahme />} />
      </Routes>
    );
  }
  if (regelVersion !== null && (profile.rules_version_accepted ?? 0) < regelVersion) {
    return <RegelnBestaetigen onDone={reload} />;
  }
  const verwaltung = isAdministrative(profile, permissions) || groups.some((g) => g.role !== 'member');

  return (
    <Suspense fallback={<main className="inhalt"><Laden /></main>}>
      <Routes>
        <Route element={<Layout unread={unread} />}>
          <Route index element={<Start />} />
          <Route path="chats" element={<Chats />} />
          <Route path="chats/:id" element={<Chat />} />
          <Route path="suche" element={<Suche />} />
          <Route path="wissen" element={<Wissen />} />
          <Route path="profil" element={<Profil />} />
          <Route path="profil/merkliste" element={<Merkliste />} />
          <Route path="profil/sicherheit" element={<ZweiFaktor />} />
          <Route path="profil/passwort" element={<Passwort />} />
          <Route path="bald/:was" element={<Bald />} />
          {verwaltung && (
            <Route path="verwaltung">
              <Route index element={<Uebersicht />} />
              <Route path="antraege" element={<Antraege />} />
              <Route path="mitglieder" element={<Mitglieder />} />
              <Route path="gruppen" element={<Gruppen />} />
              <Route path="gruppe/:id" element={<GruppeVerwalten />} />
              <Route path="ankuendigungen" element={<Ankuendigungen />} />
              <Route path="sicherheit" element={<Sicherheit />} />
              <Route path="einladungen" element={<Einladungen />} />
              <Route path="einstellungen" element={<Einstellungen />} />
            </Route>
          )}
        </Route>
        <Route path="/rechtliches/:key" element={<Rechtliches />} />
        <Route path="/ueberpruefung" element={<Ueberpruefung />} />
        <Route path="/aufnahme" element={<Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  if (!backendConfigured) return <Einrichtung />;
  // Demo: Hash-Adressen, damit sie auf jedem einfachen Webspeicher funktioniert
  const Router = istDemo ? HashRouter : BrowserRouter;
  return (
    <Router>
      {istDemo && <DemoLeiste />}
      <AuthProvider>
        <GroupsProvider>
          <Geschuetzt />
        </GroupsProvider>
      </AuthProvider>
    </Router>
  );
}
