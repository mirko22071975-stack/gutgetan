import fs from "node:fs";
import { env } from "../env";
import { PlatformError, readError } from "./http";
import type { OAuthProvider, PublishAdapter } from "./types";

/**
 * Pinterest API v5 – offizielle Endpunkte:
 *  OAuth:  https://developers.pinterest.com/docs/getting-started/set-up-authentication-and-authorization/
 *  Pins:   POST https://api.pinterest.com/v5/pins
 *  Boards: GET  https://api.pinterest.com/v5/boards
 * Im Trial-Zugang sind erstellte Pins nur für den Ersteller sichtbar.
 */
const API = "https://api.pinterest.com/v5";
const SCOPES = ["boards:read", "pins:read", "pins:write", "user_accounts:read"];

function basicAuth() {
  return "Basic " + Buffer.from(`${env.pinterest.clientId}:${env.pinterest.clientSecret}`).toString("base64");
}

export const pinterestOAuth: OAuthProvider = {
  platform: "pinterest",
  configured: () => Boolean(env.pinterest.clientId && env.pinterest.clientSecret),
  authorizeUrl({ state, redirectUri }) {
    const u = new URL("https://www.pinterest.com/oauth/");
    u.search = new URLSearchParams({ client_id: env.pinterest.clientId, redirect_uri: redirectUri, response_type: "code", scope: SCOPES.join(","), state }).toString();
    return u.toString();
  },
  async exchangeCode({ code, redirectUri }) {
    return tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri });
  },
  async refresh(refreshToken) {
    return tokenRequest({ grant_type: "refresh_token", refresh_token: refreshToken });
  },
  async fetchAccount(accessToken) {
    const res = await fetch(`${API}/user_account`, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!res.ok) throw new PlatformError(`Pinterest-Konto konnte nicht gelesen werden: ${await readError(res)}`, res.status);
    const j = (await res.json()) as { username?: string; id?: string };
    const boards = await listBoards(accessToken).catch(() => []);
    return { externalId: j.id ?? j.username ?? "pinterest", displayName: j.username ?? "Pinterest", settings: { boards, default_board_id: boards[0]?.id ?? null } };
  },
};

async function tokenRequest(params: Record<string, string>) {
  const res = await fetch(`${API}/oauth/token`, {
    method: "POST",
    headers: { Authorization: basicAuth(), "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params),
  });
  if (!res.ok) throw new PlatformError(`Pinterest-Anmeldung fehlgeschlagen: ${await readError(res)}`, res.status);
  const j = (await res.json()) as { access_token: string; refresh_token?: string; expires_in?: number; scope?: string };
  return { accessToken: j.access_token, refreshToken: j.refresh_token ?? null, expiresInSec: j.expires_in ?? null, scope: j.scope };
}

export async function listBoards(accessToken: string): Promise<{ id: string; name: string }[]> {
  const res = await fetch(`${API}/boards?page_size=100`, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!res.ok) throw new PlatformError(`Pinnwände konnten nicht geladen werden: ${await readError(res)}`, res.status);
  const j = (await res.json()) as { items?: { id: string; name: string }[] };
  return (j.items ?? []).map((b) => ({ id: b.id, name: b.name }));
}

export const pinterestAdapter: PublishAdapter = {
  platform: "pinterest",
  async publish({ job, variant, media, account, accessToken, filePath }) {
    const img = media.find((m) => m.kind === "image");
    if (!img) throw new PlatformError("Für einen Bild-Pin wird ein Bild benötigt. Video-Pins folgen in Phase 2.");
    if (!["image/jpeg", "image/png"].includes(img.mime_type)) throw new PlatformError("Pinterest akzeptiert hier nur JPEG oder PNG.");
    const boardId = String(job.options.boardId ?? account.settings.default_board_id ?? "");
    if (!boardId) throw new PlatformError("Bitte eine Pinnwand auswählen.");
    const link = typeof job.options.link === "string" && /^https:\/\//.test(job.options.link) ? job.options.link : undefined;
    const res = await fetch(`${API}/pins`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        board_id: boardId,
        title: variant.title.slice(0, 100),
        description: variant.caption,
        link,
        alt_text: typeof job.options.altText === "string" ? job.options.altText.slice(0, 500) : undefined,
        media_source: { source_type: "image_base64", content_type: img.mime_type, data: fs.readFileSync(filePath(img)).toString("base64") },
      }),
    });
    if (!res.ok) throw new PlatformError(`Pin konnte nicht erstellt werden: ${await readError(res)}`, res.status, res.status >= 500);
    const j = (await res.json()) as { id?: string };
    if (!j.id) throw new PlatformError("Pinterest hat keine Pin-ID zurückgegeben.");
    return { externalId: j.id, url: `https://www.pinterest.com/pin/${j.id}/` };
  },
};
