import { beforeAll, describe, expect, it } from "vitest";
import crypto from "node:crypto";
import { freshDb, makeUser } from "./helpers";
import * as repo from "../src/lib/repo";
import type { Db } from "../src/lib/db";
import type { PublishAdapter } from "../src/lib/publish/types";

beforeAll(() => { process.env.TOKEN_ENCRYPTION_KEY = crypto.randomBytes(32).toString("base64"); });

async function setup(db: Db) {
  const { createJob } = await import("../src/lib/publish/jobs");
  const { saveAccount } = await import("../src/lib/publish/accounts");
  const u = await makeUser(db);
  const p = await repo.createProject(db, u, { name: "P", description: "", audience: "", color_primary: "", color_accent: "", writing_style: "", preferred_terms: [], avoided_terms: [], hashtags: [], signature: "", website_links: [], affiliate_links: [], partners: "", expert_sources: "", recurring_topics: [], default_platforms: [] });
  const c = await repo.createContent(db, u, { project_id: p.id, title: "T", body: "B" });
  const v = await repo.upsertVariant(db, u, c.id, { platform: "youtube", format: "short", title: "T", caption: "B", hashtags: [], generated_by: "template" });
  const acc = await saveAccount(db, u, "youtube", { accessToken: "tok" }, { externalId: "UC1", displayName: "Kanal" });
  return { u, c, v, acc, createJob };
}

describe("Veröffentlichungsaufträge", () => {
  it("verhindert doppelte Aufträge (Idempotenz)", async () => {
    const db = await freshDb();
    const { u, v, acc, createJob } = await setup(db);
    const r1 = await createJob(db, u, { variantId: v.id, accountId: acc.id, visibility: "private", scheduledAt: null, options: {} });
    const r2 = await createJob(db, u, { variantId: v.id, accountId: acc.id, visibility: "private", scheduledAt: null, options: {} });
    expect(r1.created).toBe(true);
    expect(r2.created).toBe(false);
    expect(r2.job.id).toBe(r1.job.id);
  });

  it("speichert echte Beitrags-ID und lädt bei parallelen Aufrufen nur einmal hoch", async () => {
    const db = await freshDb();
    const { u, v, acc, createJob } = await setup(db);
    const { runJob } = await import("../src/lib/publish/jobs");
    const { job } = await createJob(db, u, { variantId: v.id, accountId: acc.id, visibility: "private", scheduledAt: null, options: {} });
    let calls = 0;
    const fake: PublishAdapter = { platform: "youtube", async publish() { calls++; await new Promise((r) => setTimeout(r, 20)); return { externalId: "abc123", url: "https://www.youtube.com/shorts/abc123" }; } };
    const deps = { adapterFor: () => fake, validAccessToken: async () => "tok" };
    const [a, b] = await Promise.all([runJob(db, job.id, deps), runJob(db, job.id, deps)]);
    expect(calls).toBe(1);
    const final = (await db.query<{ status: string; external_post_id: string }>(`SELECT status, external_post_id FROM publish_jobs WHERE id = $1`, [job.id]))[0];
    expect(final).toEqual({ status: "published", external_post_id: "abc123" });
    expect([a.status, b.status]).toContain("published");
    // erneuter Lauf eines veröffentlichten Auftrags lädt nicht erneut hoch
    await runJob(db, job.id, deps);
    expect(calls).toBe(1);
  });

  it("markiert Fehler als fehlgeschlagen und erlaubt gezielten Neustart", async () => {
    const db = await freshDb();
    const { u, v, acc, createJob } = await setup(db);
    const { runJob } = await import("../src/lib/publish/jobs");
    const { job } = await createJob(db, u, { variantId: v.id, accountId: acc.id, visibility: "private", scheduledAt: null, options: {} });
    const failing: PublishAdapter = { platform: "youtube", async publish() { throw new Error("Quota überschritten"); } };
    const r1 = await runJob(db, job.id, { adapterFor: () => failing, validAccessToken: async () => "tok" });
    expect(r1.status).toBe("failed");
    expect(r1.last_error).toContain("Quota");
    const ok: PublishAdapter = { platform: "youtube", async publish() { return { externalId: "x1", url: null }; } };
    const r2 = await runJob(db, job.id, { adapterFor: () => ok, validAccessToken: async () => "tok" });
    expect(r2.status).toBe("published");
    expect(r2.attempts).toBe(2);
  });

  it("simuliert keinen Erfolg ohne Beitrags-ID", async () => {
    const db = await freshDb();
    const { u, v, acc, createJob } = await setup(db);
    const { runJob } = await import("../src/lib/publish/jobs");
    const { job } = await createJob(db, u, { variantId: v.id, accountId: acc.id, visibility: "private", scheduledAt: null, options: {} });
    const empty: PublishAdapter = { platform: "youtube", async publish() { return { externalId: "", url: null }; } };
    const r = await runJob(db, job.id, { adapterFor: () => empty, validAccessToken: async () => "tok" });
    expect(r.status).toBe("failed");
  });

  it("manuelle Übergabe: Status erst nach Bestätigung des Nutzers", async () => {
    const db = await freshDb();
    const { u, c, createJob } = await setup(db);
    const { confirmManual } = await import("../src/lib/publish/jobs");
    const wa = await repo.upsertVariant(db, u, c.id, { platform: "whatsapp", format: "status", title: "", caption: "Hallo", hashtags: [], generated_by: "template" });
    const { job } = await createJob(db, u, { variantId: wa.id, accountId: null, visibility: "public", scheduledAt: null, options: {} });
    expect(job.status).toBe("manual_action_required");
    const other = await makeUser(db);
    expect(await confirmManual(db, other, job.id, null)).toBeNull();
    const done = await confirmManual(db, u, job.id, "https://example.org/post");
    expect(done?.status).toBe("published");
    expect(done?.confirmed_manually).toBe(true);
  });

  it("Token werden verschlüsselt gespeichert", async () => {
    const db = await freshDb();
    const { acc } = await setup(db);
    expect(acc.access_token_enc).not.toContain("tok");
  });
});
