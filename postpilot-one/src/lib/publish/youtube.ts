import fs from "node:fs";
import { Readable } from "node:stream";
import { env } from "../env";
import { PlatformError, readError } from "./http";
import type { OAuthProvider, PublishAdapter } from "./types";

/**
 * YouTube Data API v3 – offizielle Endpunkte:
 *  OAuth:   https://developers.google.com/identity/protocols/oauth2/web-server
 *  Upload:  https://developers.google.com/youtube/v3/guides/using_resumable_upload_protocol
 *  Kanal:   https://developers.google.com/youtube/v3/docs/channels/list
 */
const SCOPES = ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.readonly"];

export const youtubeOAuth: OAuthProvider = {
  platform: "youtube",
  configured: () => Boolean(env.google.clientId && env.google.clientSecret),
  authorizeUrl({ state, codeChallenge, redirectUri }) {
    const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    u.search = new URLSearchParams({
      client_id: env.google.clientId, redirect_uri: redirectUri, response_type: "code", scope: SCOPES.join(" "),
      access_type: "offline", prompt: "consent", include_granted_scopes: "true", state,
      code_challenge: codeChallenge, code_challenge_method: "S256",
    }).toString();
    return u.toString();
  },
  async exchangeCode({ code, codeVerifier, redirectUri }) {
    return tokenRequest({ code, code_verifier: codeVerifier, redirect_uri: redirectUri, grant_type: "authorization_code" });
  },
  async refresh(refreshToken) {
    return tokenRequest({ refresh_token: refreshToken, grant_type: "refresh_token" });
  },
  async fetchAccount(accessToken) {
    const res = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!res.ok) throw new PlatformError(`YouTube-Kanal konnte nicht gelesen werden: ${await readError(res)}`, res.status);
    const j = (await res.json()) as { items?: { id: string; snippet: { title: string } }[] };
    const ch = j.items?.[0];
    if (!ch) throw new PlatformError("Für dieses Google-Konto existiert kein YouTube-Kanal.");
    return { externalId: ch.id, displayName: ch.snippet.title };
  },
  async revoke(token) {
    await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: "POST" });
  },
};

async function tokenRequest(params: Record<string, string>) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env.google.clientId, client_secret: env.google.clientSecret, ...params }),
  });
  if (!res.ok) throw new PlatformError(`Google-Anmeldung fehlgeschlagen: ${await readError(res)}`, res.status);
  const j = (await res.json()) as { access_token: string; refresh_token?: string; expires_in?: number; scope?: string };
  return { accessToken: j.access_token, refreshToken: j.refresh_token ?? null, expiresInSec: j.expires_in ?? null, scope: j.scope };
}

export const youtubeAdapter: PublishAdapter = {
  platform: "youtube",
  async publish({ job, variant, media, accessToken, filePath }) {
    const video = media.find((m) => m.kind === "video");
    if (!video) throw new PlatformError("Kein Video angehängt.");
    const madeForKids = job.options.madeForKids;
    if (typeof madeForKids !== "boolean") throw new PlatformError("Bitte angeben, ob das Video speziell für Kinder ist (YouTube-Pflichtangabe).");
    const privacyStatus = ["private", "unlisted", "public"].includes(job.visibility) ? job.visibility : "private";
    const tags = variant.hashtags.slice(0, 15);
    const description = [variant.caption, tags.length ? tags.map((t) => `#${t}`).join(" ") : ""].filter(Boolean).join("\n\n");

    // 1) Resumable-Upload-Sitzung anlegen
    const init = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Type": video.mime_type,
        "X-Upload-Content-Length": String(video.size_bytes),
      },
      body: JSON.stringify({
        snippet: { title: variant.title, description, tags, categoryId: "22" },
        status: { privacyStatus, selfDeclaredMadeForKids: madeForKids },
      }),
    });
    if (!init.ok) throw new PlatformError(`YouTube-Upload konnte nicht gestartet werden: ${await readError(init)}`, init.status, init.status >= 500);
    const location = init.headers.get("location");
    if (!location) throw new PlatformError("YouTube hat keine Upload-Adresse geliefert.");

    // 2) Datei übertragen (unverändertes Original)
    const body = Readable.toWeb(fs.createReadStream(filePath(video))) as ReadableStream<Uint8Array>;
    const up = await fetch(location, {
      method: "PUT",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": video.mime_type, "Content-Length": String(video.size_bytes) },
      body,
      duplex: "half",
    } as RequestInit & { duplex: "half" });
    if (!up.ok) throw new PlatformError(`YouTube-Upload fehlgeschlagen: ${await readError(up)}`, up.status, up.status >= 500);
    const j = (await up.json()) as { id?: string };
    if (!j.id) throw new PlatformError("YouTube hat keine Video-ID zurückgegeben.");
    const url = variant.format === "short" ? `https://www.youtube.com/shorts/${j.id}` : `https://www.youtube.com/watch?v=${j.id}`;
    return { externalId: j.id, url };
  },
};
