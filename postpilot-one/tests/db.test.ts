import { describe, expect, it } from "vitest";
import { freshDb, makeUser } from "./helpers";
import * as repo from "../src/lib/repo";
import { migrate } from "../src/lib/db";

const projectInput = (name: string): repo.ProjectInput => ({
  name, description: "", audience: "", color_primary: "#0f4c5c", color_accent: "#2dd4bf", writing_style: "", preferred_terms: [], avoided_terms: [],
  hashtags: [], signature: "", website_links: [], affiliate_links: [], partners: "", expert_sources: "", recurring_topics: [], default_platforms: [],
});

describe("Datenbank & Datentrennung", () => {
  it("Migrationen sind wiederholbar", async () => {
    const db = await freshDb();
    expect(await migrate(db)).toEqual([]);
  });
  it("trennt Projekte, Gedächtnis und Inhalte strikt nach Benutzer", async () => {
    const db = await freshDb();
    const a = await makeUser(db), b = await makeUser(db);
    const pa = await repo.createProject(db, a, projectInput("Sir Gärt"));
    expect(await repo.getProject(db, b, pa.id)).toBeNull();
    await expect(repo.addMemory(db, b, pa.id, { kind: "fact", content: "x", source_type: "user_input", source_ref: "" })).rejects.toThrow();
    await expect(repo.createContent(db, b, { project_id: pa.id, title: "", body: "" })).rejects.toThrow();
    const m = await repo.addMemory(db, a, pa.id, { kind: "style", content: "Du-Form, locker", source_type: "user_input", source_ref: "Projektanlage" });
    await repo.deleteMemory(db, b, m.id); // fremder Benutzer: wirkungslos
    expect((await repo.listMemory(db, a, pa.id)).length).toBe(1);
    await repo.deleteMemory(db, a, m.id);
    expect((await repo.listMemory(db, a, pa.id)).length).toBe(0);
  });
  it("hält Projekte getrennt (keine Vermischung beim Gedächtnis)", async () => {
    const db = await freshDb();
    const a = await makeUser(db);
    const p1 = await repo.createProject(db, a, projectInput("Backen"));
    const p2 = await repo.createProject(db, a, projectInput("Coaching"));
    await repo.addMemory(db, a, p1.id, { kind: "recipe", content: "Roggen 70 %", source_type: "user_input", source_ref: "" });
    expect((await repo.listMemory(db, a, p2.id)).length).toBe(0);
  });
  it("verknüpft nur eigene Medien mit Inhalten", async () => {
    const db = await freshDb();
    const a = await makeUser(db), b = await makeUser(db);
    const p = await repo.createProject(db, a, projectInput("P"));
    const c = await repo.createContent(db, a, { project_id: p.id, title: "t", body: "b" });
    const mediaOfB = await repo.insertMedia(db, b, { project_id: null, kind: "image", role: "original", original_name: "x.jpg", mime_type: "image/jpeg", size_bytes: 1, sha256: "s", storage_key: `${b}/x.jpg`, width: 1, height: 1, duration_sec: null, video_codec: null, audio_codec: null, tags: [] });
    await repo.attachMedia(db, a, c.id, [mediaOfB.id]);
    expect((await repo.contentMedia(db, a, c.id)).length).toBe(0);
  });
});
