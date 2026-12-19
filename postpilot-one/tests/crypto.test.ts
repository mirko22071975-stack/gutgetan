import { describe, expect, it, beforeAll } from "vitest";
import crypto from "node:crypto";

beforeAll(() => { process.env.TOKEN_ENCRYPTION_KEY = crypto.randomBytes(32).toString("base64"); });

describe("crypto", async () => {
  const c = await import("../src/lib/crypto");
  it("hasht und prüft Passwörter", async () => {
    const h = await c.hashPassword("ein sehr sicheres Passwort");
    expect(h.startsWith("scrypt$")).toBe(true);
    expect(await c.verifyPassword("ein sehr sicheres Passwort", h)).toBe(true);
    expect(await c.verifyPassword("falsch", h)).toBe(false);
  });
  it("verschlüsselt Token mit AES-GCM und erkennt Manipulation", () => {
    const enc = c.encryptSecret("geheimes-token");
    expect(enc).not.toContain("geheimes");
    expect(c.decryptSecret(enc)).toBe("geheimes-token");
    const parts = enc.split(".");
    parts[3] = Buffer.from("manipuliert").toString("base64url");
    expect(() => c.decryptSecret(parts.join("."))).toThrow();
  });
  it("erzeugt PKCE-Paare nach RFC 7636", () => {
    const { verifier, challenge } = c.pkcePair();
    expect(challenge).toBe(crypto.createHash("sha256").update(verifier).digest("base64url"));
  });
});
