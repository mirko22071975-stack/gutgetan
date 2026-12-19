import { describe, expect, it } from "vitest";
import { buildVariant } from "../src/lib/ai/template";
import type { GenerationInput } from "../src/lib/ai/types";

const input: GenerationInput = {
  project: { name: "Sir Gärt", description: "", audience: "", writing_style: "", preferred_terms: [], avoided_terms: [], hashtags: ["#sauerteig", "backen", "Sauerteig"], signature: "Euer Sir Gärt", website_links: ["https://example.org"], recurring_topics: [] },
  memory: [], recentPublished: [], title: "", body: "Mein Roggenbrot ist fertig! Heute zeige ich die Krume.", notes: "", style: "project", sourceLinks: [], targets: [], hasVideo: true,
};

describe("Vorlagen-Generator (ohne KI)", () => {
  it("erfindet nichts und nutzt nur vorhandene Angaben", () => {
    const v = buildVariant(input, "instagram", "reel");
    expect(v.caption).toContain("Mein Roggenbrot ist fertig!");
    expect(v.caption).toContain("Euer Sir Gärt");
    expect(v.hashtags).toEqual(["sauerteig", "backen"]);
  });
  it("setzt für YouTube einen Titel aus dem ersten Satz und markiert ihn zur Prüfung", () => {
    const v = buildVariant(input, "youtube", "short");
    expect(v.title).toBe("Mein Roggenbrot ist fertig!");
    expect(v.needs_input.length).toBeGreaterThan(0);
  });
  it("hält WhatsApp-Status kurz und ohne Hashtags", () => {
    const v = buildVariant(input, "whatsapp", "status");
    expect(v.caption).toBe("Mein Roggenbrot ist fertig!");
    expect(v.hashtags).toEqual([]);
  });
  it("meldet fehlenden Text statt etwas zu erfinden", () => {
    const v = buildVariant({ ...input, body: "" }, "facebook", "post");
    expect(v.needs_input[0]).toMatch(/Beitragstext fehlt/);
  });
});
