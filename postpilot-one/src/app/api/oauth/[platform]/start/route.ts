import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import { SESSION_COOKIE, userFromToken } from "@/lib/auth";
import { env } from "@/lib/env";
import { encryptionConfigured, pkcePair, randomToken } from "@/lib/crypto";
import { oauthFor } from "@/lib/publish/registry";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ platform: string }> }) {
  const { platform } = await params;
  const db = await getDb();
  const user = await userFromToken(db, (await cookies()).get(SESSION_COOKIE)?.value);
  if (!user) return Response.redirect(new URL("/login", env.appUrl));
  const provider = oauthFor(platform);
  const back = (msg: string) => Response.redirect(new URL(`/settings?note=${encodeURIComponent(msg)}#konten`, env.appUrl));
  if (!provider) return back("Für diese Plattform gibt es noch keine automatische Verbindung.");
  if (!provider.configured()) return back("Die Zugangsdaten der Entwickler-App fehlen auf dem Server (siehe docs/API-EINRICHTUNG.md).");
  if (!encryptionConfigured()) return back("TOKEN_ENCRYPTION_KEY fehlt – Zugangstoken könnten nicht sicher gespeichert werden.");
  const state = randomToken(24);
  const { verifier, challenge } = pkcePair();
  await db.query(`DELETE FROM oauth_states WHERE created_at < now() - interval '15 minutes'`);
  await db.query(`INSERT INTO oauth_states(state, user_id, platform, code_verifier) VALUES ($1,$2,$3,$4)`, [state, user.id, platform, verifier]);
  const redirectUri = new URL(`/api/oauth/${platform}/callback`, env.appUrl).toString();
  return Response.redirect(provider.authorizeUrl({ state, codeChallenge: challenge, redirectUri }));
}
