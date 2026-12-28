import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import { SESSION_COOKIE, userFromToken } from "@/lib/auth";
import { env } from "@/lib/env";
import { oauthFor } from "@/lib/publish/registry";
import { saveAccount } from "@/lib/publish/accounts";
import { audit } from "@/lib/audit";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ platform: string }> }) {
  const { platform } = await params;
  const url = new URL(req.url);
  const back = (msg: string) => Response.redirect(new URL(`/settings?note=${encodeURIComponent(msg)}#konten`, env.appUrl));
  const db = await getDb();
  const user = await userFromToken(db, (await cookies()).get(SESSION_COOKIE)?.value);
  if (!user) return Response.redirect(new URL("/login", env.appUrl));
  const provider = oauthFor(platform);
  if (!provider) return back("Unbekannte Plattform.");
  if (url.searchParams.get("error")) return back("Die Verbindung wurde abgebrochen oder abgelehnt.");
  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code") ?? "";
  const row = (await db.query<{ code_verifier: string }>(
    `DELETE FROM oauth_states WHERE state = $1 AND user_id = $2 AND platform = $3 AND created_at > now() - interval '15 minutes' RETURNING code_verifier`,
    [state, user.id, platform],
  ))[0];
  if (!row || !code) return back("Sicherheitsprüfung fehlgeschlagen (ungültiger oder abgelaufener Status). Bitte erneut verbinden.");
  try {
    const redirectUri = new URL(`/api/oauth/${platform}/callback`, env.appUrl).toString();
    const tokens = await provider.exchangeCode({ code, codeVerifier: row.code_verifier, redirectUri });
    const info = await provider.fetchAccount(tokens.accessToken);
    await saveAccount(db, user.id, platform, tokens, info);
    await audit(db, user.id, "account_connected", platform);
    return back(`Verbunden: ${info.displayName}`);
  } catch (e) {
    return back(`Verbindung fehlgeschlagen: ${e instanceof Error ? e.message : "Fehler"}`);
  }
}
