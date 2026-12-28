import { describe, expect, it } from "vitest";
import { canPublish, countChars, overallLevel, runContentCheck, type CheckInput } from "../src/lib/check/contentCheck";

const base: CheckInput = {
  platform: "instagram", format: "reel", title: "", caption: "Heute backe ich ein Sauerteigbrot.", hashtags: ["sauerteig"],
  media: [{ kind: "video", mime_type: "video/mp4", size_bytes: 10_000_000, width: 1080, height: 1920, duration_sec: 30 }],
  sourceLinks: [], affiliateLinks: [], hasCooperation: false, publishedCaptions: [], publishedMediaHashes: [],
};
const find = (items: ReturnType<typeof runContentCheck>, id: string) => items.find((i) => i.id.startsWith(id));

describe("Content-Check", () => {
  it("meldet bei bekannter Auflösung keine „Auflösung unbekannt“", () => {
    const r = runContentCheck(base);
    expect(find(r, "tech-dim")).toBeUndefined();
    const unknown = runContentCheck({ ...base, media: [{ ...base.media[0], width: null, height: null }] });
    expect(find(unknown, "tech-dim")?.level).toBe("yellow");
  });
  it("meldet Heilversprechen rot", () => {
    const r = runContentCheck({ ...base, caption: "Dieser Tee heilt Long COVID garantiert." });
    expect(r.filter((i) => i.category === "health" && i.level === "red").length).toBeGreaterThan(0);
    expect(overallLevel(r)).toBe("red");
  });
  it("fordert Werbekennzeichnung bei Rabattcode", () => {
    const r = runContentCheck({ ...base, caption: "Mit dem Code BROT10 gibt es Rabatt." });
    expect(find(r, "ad")?.level).toBe("red");
    const ok = runContentCheck({ ...base, caption: "Werbung: Mit dem Code BROT10 gibt es Rabatt." });
    expect(find(ok, "ad")?.level).toBe("green");
  });
  it("erkennt Fachaussagen ohne Quelle", () => {
    const r = runContentCheck({ ...base, caption: "Laut einer Studie schlafen 40 % schlechter." });
    expect(find(r, "sources")?.level).toBe("yellow");
    const ok = runContentCheck({ ...base, caption: "Laut einer Studie schlafen 40 % schlechter.", sourceLinks: ["https://doi.org/10.1000/x"] });
    expect(find(ok, "sources")?.level).toBe("green");
  });
  it("verlangt einen Titel für YouTube und prüft Länge", () => {
    const r = runContentCheck({ ...base, platform: "youtube", format: "short", title: "" });
    expect(find(r, "len-title-missing")?.level).toBe("red");
    const long = runContentCheck({ ...base, platform: "youtube", format: "short", title: "x".repeat(101) });
    expect(find(long, "len-title")?.level).toBe("red");
  });
  it("blockiert zu lange Instagram-Captions (bestätigte Regel)", () => {
    const r = runContentCheck({ ...base, caption: "a ".repeat(1200) });
    const item = find(r, "len-caption");
    expect(item?.level).toBe("red");
    expect(item?.acknowledgeable).toBe(false);
  });
  it("stuft unbestätigte Plattformregeln höchstens gelb ein", () => {
    const r = runContentCheck({ ...base, platform: "facebook", format: "reel", media: [{ ...base.media[0], duration_sec: 300 }] });
    expect(find(r, "tech-dur")?.level).toBe("yellow");
  });
  it("erkennt Querformat für Shorts", () => {
    const r = runContentCheck({ ...base, platform: "youtube", format: "short", title: "Brot", media: [{ ...base.media[0], width: 1920, height: 1080 }] });
    expect(find(r, "tech-aspect")).toBeDefined();
  });
  it("erkennt persönliche Daten und Doppelungen", () => {
    const r = runContentCheck({ ...base, caption: "Schreib mir an max@example.org", publishedCaptions: ["schreib mir an max example org"] });
    expect(find(r, "privacy")?.level).toBe("yellow");
    expect(find(r, "duplicate")?.level).toBe("yellow");
  });
  it("lässt Veröffentlichung erst nach Bestätigung zu", () => {
    const r = runContentCheck(base);
    expect(canPublish(r, []).ok).toBe(false);
    const ids = r.filter((i) => i.acknowledgeable && i.level !== "green").map((i) => i.id);
    expect(canPublish(r, ids).ok).toBe(true);
  });
  it("zählt Emojis als ein Zeichen", () => {
    expect(countChars("Brot 🍞")).toBe(6);
  });
});
