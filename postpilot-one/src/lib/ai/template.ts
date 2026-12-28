import { platform } from "../platforms/catalog";
import type { GeneratedVariant, GenerationInput, TextGenerator } from "./types";

/**
 * Generator ohne KI: setzt ausschließlich vorhandene Angaben (Text, Projektsignatur, Projekt-Hashtags)
 * plattformgerecht zusammen. Er erfindet nichts und kürzt nichts.
 */
export const templateGenerator: TextGenerator = {
  id: "template",
  label: "Vorlage (ohne KI)",
  async generate(input) {
    return input.targets.map((t) => buildVariant(input, t.platform, t.format));
  },
};

export function buildVariant(input: GenerationInput, platformId: string, format: string): GeneratedVariant {
  const body = input.body.trim();
  const firstLine = body.split(/\n/)[0]?.trim() ?? "";
  const title = (input.title.trim() || firstSentence(body)).trim();
  const sig = input.project.signature.trim();
  const link = input.project.website_links[0] ?? "";
  const tags = dedupe(input.project.hashtags.map(cleanTag)).filter(Boolean);
  const sources = input.sourceLinks.length ? `Quellen:\n${input.sourceLinks.join("\n")}` : "";
  const needs: string[] = [];
  if (!body) needs.push("Beitragstext fehlt – bitte kurzen Text oder Sprachnachricht ergänzen.");

  let caption = "";
  let hashtags: string[] = tags;
  switch (platformId) {
    case "facebook":
      caption = join(body, sources, sig);
      hashtags = tags.slice(0, 3);
      break;
    case "instagram":
      caption = join(body, sig);
      hashtags = tags.slice(0, 30);
      if (sources) caption = join(caption, "Quellen: Link in der Bio");
      break;
    case "tiktok":
      caption = firstLine || title;
      hashtags = tags.slice(0, 5);
      break;
    case "youtube":
      caption = join(body, link && `Mehr: ${link}`, sources, sig);
      hashtags = tags.slice(0, 3);
      if (!input.title.trim()) needs.push("Bitte einen aussagekräftigen YouTube-Titel prüfen.");
      break;
    case "pinterest":
      caption = join(body, link && `Mehr: ${link}`);
      hashtags = [];
      break;
    case "whatsapp":
      caption = firstSentence(body) || title;
      hashtags = [];
      break;
    default:
      caption = body;
  }
  const p = platform(platformId);
  const needsTitle = p?.formats.find((f) => f.id === format)?.needsTitle;
  return { platform: platformId, format, title: needsTitle ? title : "", caption, hashtags, needs_input: needs };
}

function join(...parts: (string | false | undefined)[]): string {
  return parts.filter((p): p is string => Boolean(p && p.trim())).map((p) => p.trim()).join("\n\n");
}
function firstSentence(s: string): string {
  const m = s.trim().match(/^[^.!?\n]{1,140}[.!?]?/);
  return m ? m[0].trim() : "";
}
export function cleanTag(t: string): string {
  return t.trim().replace(/^#+/, "").replace(/\s+/g, "");
}
function dedupe(a: string[]): string[] {
  return [...new Set(a.map((x) => x.toLowerCase()))].map((l) => a.find((x) => x.toLowerCase() === l)!);
}
