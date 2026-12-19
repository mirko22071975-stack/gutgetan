// Supabase Edge Function: Konto auf Wunsch der Person endgültig löschen.
// Läuft in der Supabase-Umgebung (EU-Region des Projekts). Die Service-Rolle
// ist dort als Umgebungsvariable hinterlegt und verlässt den Server nie.
// Bereitstellen: eigener Server → betrieb/installieren.sh kopiert sie automatisch;
// Supabase Cloud → npx supabase functions deploy konto-loeschen
import { createClient } from 'npm:@supabase/supabase-js@2';

const ORIGIN = Deno.env.get('APP_ORIGIN') ?? '*';
const cors = {
  'Access-Control-Allow-Origin': ORIGIN,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return new Response('Methode nicht erlaubt', { status: 405, headers: cors });

  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });
  const { data: userData, error: userError } = await admin.auth.getUser(jwt);
  if (userError || !userData.user) return new Response('Nicht angemeldet', { status: 401, headers: cors });

  const uid = userData.user.id;
  const { error: prepError } = await admin.rpc('ops_delete_account_data', { p_uid: uid });
  if (prepError) return new Response(prepError.message, { status: 409, headers: cors });

  const { error } = await admin.auth.admin.deleteUser(uid);
  if (error) return new Response('Löschung fehlgeschlagen', { status: 500, headers: cors });
  return new Response(JSON.stringify({ geloescht: true }), { headers: { ...cors, 'Content-Type': 'application/json' } });
});
