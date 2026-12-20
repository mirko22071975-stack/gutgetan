import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { bereiteDemoVor, demoFetch, DEMO_SPEICHER, demoSpeicher, DEMO_URL } from '@demo/backend';
import { DemoSocket } from '@demo/socket';

/** Demo-Version: nachgebildeter Server im Browser, erfundene Daten, nichts wird gespeichert. */
export const istDemo = import.meta.env.VITE_DEMO === '1';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** true, wenn die Verbindung zum Backend konfiguriert ist (.env). */
export const backendConfigured = istDemo || Boolean(url && key && !url.includes('DEIN-PROJEKT'));

if (istDemo) bereiteDemoVor();

export const supabase: SupabaseClient = istDemo
  ? createClient(DEMO_URL, 'demo', {
    auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, storageKey: DEMO_SPEICHER, storage: demoSpeicher },
    global: { fetch: demoFetch },
    realtime: { transport: DemoSocket as unknown as typeof WebSocket },
  })
  : createClient(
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
