import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** true, wenn die Verbindung zum Backend konfiguriert ist (.env). */
export const backendConfigured = Boolean(url && key && !url.includes('DEIN-PROJEKT'));

export const supabase: SupabaseClient = createClient(
  backendConfigured ? url! : 'https://nicht-konfiguriert.invalid',
  backendConfigured ? key! : 'nicht-konfiguriert',
  {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
    realtime: { params: { eventsPerSecond: 5 } },
  },
);

/** RPC-Aufruf mit verständlicher Fehlermeldung. */
export async function rpc<T = unknown>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}
