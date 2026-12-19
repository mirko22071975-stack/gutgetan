/** Zentrale, serverseitige Konfiguration. Werte kommen ausschließlich aus Umgebungsvariablen. */
export const env = {
  appUrl: process.env.APP_URL ?? "http://localhost:3000",
  databaseUrl: process.env.DATABASE_URL ?? "",
  pgliteDir: process.env.PGLITE_DIR ?? "./data/pglite",
  storageDir: process.env.STORAGE_DIR ?? "./data/uploads",
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB ?? "1024"),
  tokenEncryptionKey: process.env.TOKEN_ENCRYPTION_KEY ?? "",
  cronSecret: process.env.CRON_SECRET ?? "",
  ffprobePath: process.env.FFPROBE_PATH ?? "ffprobe",
  ffmpegPath: process.env.FFMPEG_PATH ?? "ffmpeg",
  aiProvider: (process.env.AI_PROVIDER ?? "none") as "none" | "anthropic",
  anthropicModel: process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5",
  allowRegistration: (process.env.ALLOW_REGISTRATION ?? "true") === "true",
  google: { clientId: process.env.GOOGLE_CLIENT_ID ?? "", clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "" },
  pinterest: { clientId: process.env.PINTEREST_CLIENT_ID ?? "", clientSecret: process.env.PINTEREST_CLIENT_SECRET ?? "" },
  isProduction: process.env.NODE_ENV === "production",
};

export function aiConfigured(): boolean {
  return env.aiProvider === "anthropic" && Boolean(process.env.ANTHROPIC_API_KEY);
}
