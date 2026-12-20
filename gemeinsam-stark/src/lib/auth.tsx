import { lokal } from './speicher';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { backendConfigured, supabase } from './supabase';
import type { Profile, UserSettings } from './types';

interface AuthState {
  loading: boolean;
  session: Session | null;
  profile: Profile | null;
  settings: UserSettings | null;
  permissions: string[];
  /** 'aal2' = Zwei-Faktor bestätigt */
  aal: 'aal1' | 'aal2' | null;
  hasMfaFactor: boolean;
  reload: () => Promise<void>;
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

const DEFAULT_SETTINGS: UserSettings = {
  theme: 'system', font_scale: 1, energy_mode: false, reduced_stimuli: false, high_contrast: false,
  notify_level: 'mentions', lockscreen_preview: false, digest: 'none', quiet_from: null, quiet_to: null, home_layout: [],
};
const LOCAL_KEY = 'gs-darstellung'; // nur Darstellung, keine Inhalte

/** Darstellungseinstellungen auf das Dokument anwenden. */
export function applyDisplay(s: Partial<UserSettings>) {
  const root = document.documentElement;
  const dark = s.theme === 'dark' || (s.theme !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  root.dataset.theme = dark ? 'dark' : 'light';
  root.classList.toggle('energie', Boolean(s.energy_mode));
  root.classList.toggle('reizarm', Boolean(s.reduced_stimuli || s.energy_mode));
  root.classList.toggle('kontrast', Boolean(s.high_contrast));
  const scale = Math.max(0.9, Math.min(1.8, Number(s.font_scale ?? 1) * (s.energy_mode ? 1.12 : 1)));
  root.style.setProperty('--schrift-faktor', String(scale));
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [aal, setAal] = useState<'aal1' | 'aal2' | null>(null);
  const [hasMfaFactor, setHasMfaFactor] = useState(false);

  useEffect(() => {
    try {
      applyDisplay({ ...DEFAULT_SETTINGS, ...JSON.parse(lokal.lesen(LOCAL_KEY) || '{}') });
    } catch {
      applyDisplay(DEFAULT_SETTINGS);
    }
  }, []);

  const load = useCallback(async (s: Session | null) => {
    setSession(s);
    if (!s) {
      setProfile(null); setSettings(null); setPermissions([]); setAal(null);
      setLoading(false);
      return;
    }
    const uid = s.user.id;
    const [p, st, perms, level, factors] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
      supabase.from('user_settings').select('*').eq('user_id', uid).maybeSingle(),
      supabase.from('admin_permissions').select('permission').eq('user_id', uid),
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
      supabase.auth.mfa.listFactors(),
    ]);
    setProfile((p.data as Profile) ?? null);
    const merged = { ...DEFAULT_SETTINGS, ...((st.data as UserSettings) ?? {}) };
    setSettings(merged);
    applyDisplay(merged);
    lokal.schreiben(LOCAL_KEY, JSON.stringify({
      theme: merged.theme, font_scale: merged.font_scale, energy_mode: merged.energy_mode,
      reduced_stimuli: merged.reduced_stimuli, high_contrast: merged.high_contrast,
    }));
    setPermissions((perms.data ?? []).map((r: { permission: string }) => r.permission));
    setAal((level.data?.currentLevel as 'aal1' | 'aal2') ?? 'aal1');
    setHasMfaFactor((factors.data?.totp ?? []).some((f) => f.status === 'verified'));
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!backendConfigured) { setLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => load(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      // Laden außerhalb des Callbacks (Empfehlung von supabase-js)
      setTimeout(() => load(s), 0);
    });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const value = useMemo<AuthState>(() => ({
    loading, session, profile, settings, permissions, aal, hasMfaFactor,
    reload: async () => {
      const { data } = await supabase.auth.getSession();
      await load(data.session);
    },
    updateSettings: async (patch) => {
      const next = { ...(settings ?? DEFAULT_SETTINGS), ...patch };
      setSettings(next);
      applyDisplay(next);
      lokal.schreiben(LOCAL_KEY, JSON.stringify(next));
      if (session) {
        const { error } = await supabase.from('user_settings').update(patch).eq('user_id', session.user.id);
        if (error) throw new Error(error.message);
      }
    },
    signOut: async () => {
      await supabase.auth.signOut();
      setSession(null); setProfile(null);
    },
  }), [loading, session, profile, settings, permissions, aal, hasMfaFactor, load]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('AuthProvider fehlt');
  return c;
}

/** Nur für die Anzeige – der Server prüft jede Aktion selbst. */
export function useCan() {
  const { profile, permissions } = useAuth();
  return (perm: string) =>
    profile?.status === 'approved' &&
    (profile.community_role === 'founder' ||
      (profile.community_role === 'moderator' && perm === 'reports.handle') ||
      permissions.includes(perm));
}

export function isAdministrative(p: Profile | null, perms: string[]) {
  return !!p && (p.community_role === 'founder' || p.community_role === 'community_admin' || p.community_role === 'moderator' || perms.length > 0);
}
