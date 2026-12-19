import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { rpc } from './supabase';
import { useAuth } from './auth';
import type { MyGroup } from './types';

interface GroupsState { groups: MyGroup[]; loaded: boolean; reload: () => Promise<void>; unread: number }
const Ctx = createContext<GroupsState>({ groups: [], loaded: false, reload: async () => {}, unread: 0 });

export function GroupsProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const [groups, setGroups] = useState<MyGroup[]>([]);
  const [loaded, setLoaded] = useState(false);
  const reload = useCallback(async () => {
    if (profile?.status !== 'approved') return;
    try {
      setGroups(await rpc<MyGroup[]>('my_groups'));
    } finally {
      setLoaded(true);
    }
  }, [profile?.status]);
  useEffect(() => {
    reload();
    const t = window.setInterval(reload, 60_000);
    const onFocus = () => reload();
    window.addEventListener('focus', onFocus);
    return () => { window.clearInterval(t); window.removeEventListener('focus', onFocus); };
  }, [reload]);
  const unread = groups.filter((g) => !g.self_muted).reduce((s, g) => s + Number(g.unread), 0);
  return <Ctx.Provider value={{ groups, loaded, reload, unread }}>{children}</Ctx.Provider>;
}

export const useGroups = () => useContext(Ctx);
