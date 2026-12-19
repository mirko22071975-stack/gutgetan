import { pinterestAdapter, pinterestOAuth } from "./pinterest";
import type { OAuthProvider, PublishAdapter } from "./types";
import { youtubeAdapter, youtubeOAuth } from "./youtube";

/**
 * Ein Veröffentlichungsadapter pro Plattform. Plattformen ohne Adapter laufen über die manuelle Übergabe.
 * Geplant (Phase 2): Facebook-Seiten (Graph API), Instagram (Content Publishing API), TikTok (Content Posting API, nach Audit).
 */
export const OAUTH: Record<string, OAuthProvider> = { youtube: youtubeOAuth, pinterest: pinterestOAuth };
export const ADAPTERS: Record<string, PublishAdapter> = { youtube: youtubeAdapter, pinterest: pinterestAdapter };

export function oauthFor(platform: string): OAuthProvider | undefined {
  return OAUTH[platform];
}
export function adapterFor(platform: string): PublishAdapter | undefined {
  return ADAPTERS[platform];
}
