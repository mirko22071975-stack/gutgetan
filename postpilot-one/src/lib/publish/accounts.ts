import type { Db } from "../db";
import { decryptSecret, encryptSecret } from "../crypto";
import type { SocialAccount } from "../repo";
import { oauthFor } from "./registry";
import type { AccountInfo, TokenSet } from "./types";
import { PlatformError } from "./http";

export async function saveAccount(db: Db, userId: string, platform: string, tokens: TokenSet, info: AccountInfo) {
  const expires = tokens.expiresInSec ? new Date(Date.now() + tokens.expiresInSec * 1000).toISOString() : null;
  return (await db.query<SocialAccount>(
    `INSERT INTO social_accounts(user_id, platform, external_account_id, display_name, access_token_enc, refresh_token_enc, token_expires_at, scopes, settings, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'connected')
     ON CONFLICT (user_id, platform, external_account_id) DO UPDATE SET display_name = EXCLUDED.display_name,
       access_token_enc = EXCLUDED.access_token_enc, refresh_token_enc = COALESCE(EXCLUDED.refresh_token_enc, social_accounts.refresh_token_enc),
       token_expires_at = EXCLUDED.token_expires_at, scopes = EXCLUDED.scopes, settings = social_accounts.settings || EXCLUDED.settings,
       status = 'connected', updated_at = now()
     RETURNING *`,
    [userId, platform, info.externalId, info.displayName, encryptSecret(tokens.accessToken), tokens.refreshToken ? encryptSecret(tokens.refreshToken) : null, expires, tokens.scope ?? "", JSON.stringify(info.settings ?? {})],
  ))[0];
}

/** Liefert ein gültiges Zugangstoken und erneuert es bei Bedarf. */
export async function validAccessToken(db: Db, account: SocialAccount): Promise<string> {
  if (account.status === "revoked") throw new PlatformError("Die Verbindung wurde getrennt. Bitte neu verbinden.");
  const expiresAt = account.token_expires_at ? new Date(account.token_expires_at).getTime() : null;
  if (expiresAt === null || expiresAt - Date.now() > 120_000) return decryptSecret(account.access_token_enc);
  const provider = oauthFor(account.platform);
  if (!provider || !account.refresh_token_enc) {
    await db.query(`UPDATE social_accounts SET status = 'expired' WHERE id = $1`, [account.id]);
    throw new PlatformError("Die Anmeldung ist abgelaufen. Bitte Konto neu verbinden.");
  }
  try {
    const t = await provider.refresh(decryptSecret(account.refresh_token_enc));
    const expires = t.expiresInSec ? new Date(Date.now() + t.expiresInSec * 1000).toISOString() : null;
    await db.query(
      `UPDATE social_accounts SET access_token_enc = $2, refresh_token_enc = COALESCE($3, refresh_token_enc), token_expires_at = $4, status = 'connected', updated_at = now() WHERE id = $1`,
      [account.id, encryptSecret(t.accessToken), t.refreshToken ? encryptSecret(t.refreshToken) : null, expires],
    );
    return t.accessToken;
  } catch (e) {
    await db.query(`UPDATE social_accounts SET status = 'expired' WHERE id = $1`, [account.id]);
    throw e;
  }
}

export async function disconnectAccount(db: Db, userId: string, accountId: string) {
  const rows = await db.query<SocialAccount>(`SELECT * FROM social_accounts WHERE user_id = $1 AND id = $2`, [userId, accountId]);
  const acc = rows[0];
  if (!acc) return;
  const provider = oauthFor(acc.platform);
  try {
    if (provider?.revoke) await provider.revoke(decryptSecret(acc.refresh_token_enc ?? acc.access_token_enc));
  } catch { /* Widerruf beim Anbieter best effort; lokal wird trotzdem gelöscht */ }
  await db.query(`DELETE FROM social_accounts WHERE user_id = $1 AND id = $2`, [userId, accountId]);
}
