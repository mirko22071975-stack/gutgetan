import type { MediaAsset, PublishJob, SocialAccount, Variant } from "../repo";

export interface TokenSet { accessToken: string; refreshToken?: string | null; expiresInSec?: number | null; scope?: string }
export interface AccountInfo { externalId: string; displayName: string; settings?: Record<string, unknown> }

export interface OAuthProvider {
  platform: string;
  /** true, wenn Client-ID/Secret konfiguriert sind */
  configured(): boolean;
  authorizeUrl(p: { state: string; codeChallenge: string; redirectUri: string }): string;
  exchangeCode(p: { code: string; codeVerifier: string; redirectUri: string }): Promise<TokenSet>;
  refresh(refreshToken: string): Promise<TokenSet>;
  fetchAccount(accessToken: string): Promise<AccountInfo>;
  revoke?(token: string): Promise<void>;
}

export interface PublishContext {
  job: PublishJob;
  variant: Variant;
  media: MediaAsset[];
  account: SocialAccount;
  accessToken: string;
  filePath(m: MediaAsset): string;
}

export interface PublishResult { externalId: string; url: string | null }

export interface PublishAdapter {
  platform: string;
  publish(ctx: PublishContext): Promise<PublishResult>;
}
