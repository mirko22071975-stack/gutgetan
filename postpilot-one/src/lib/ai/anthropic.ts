import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { env } from "../env";
import { ANALYSIS_SYSTEM, GENERATION_SYSTEM, generationUserPrompt } from "./prompts";
import { AnalysisSchema, VariantsSchema, type GeneratedVariant, type GenerationInput, type TextGenerator } from "./types";

/**
 * Anthropic-Anbindung (optional). Wird nur genutzt, wenn AI_PROVIDER=anthropic und ANTHROPIC_API_KEY gesetzt sind
 * UND die Person der Verarbeitung durch einen externen KI-Anbieter zugestimmt hat.
 * Server-seitiger Fallback bei Ablehnungen ist aktiviert (fallbacks: "default").
 */
function client() {
  return new Anthropic();
}

const BETAS: Anthropic.Beta.AnthropicBeta[] = ["server-side-fallback-2026-07-01"];

export class AiRefusalError extends Error {}

export const anthropicGenerator: TextGenerator = {
  id: "anthropic",
  label: "KI (Anthropic Claude)",
  async generate(input: GenerationInput): Promise<GeneratedVariant[]> {
    const res = await client().beta.messages.parse({
      model: env.anthropicModel,
      max_tokens: 16000,
      betas: BETAS,
      fallbacks: "default",
      output_config: { effort: "medium", format: betaZodOutputFormat(VariantsSchema) },
      system: GENERATION_SYSTEM,
      messages: [{ role: "user", content: generationUserPrompt(input) }],
    });
    if (res.stop_reason === "refusal") throw new AiRefusalError("Die KI hat diese Anfrage abgelehnt. Bitte Text prüfen oder die Vorlage ohne KI nutzen.");
    if (!res.parsed_output) throw new Error("Die KI-Antwort konnte nicht gelesen werden.");
    // Nur angefragte Ziele übernehmen
    return input.targets.map((t) => {
      const v = res.parsed_output!.variants.find((x) => x.platform === t.platform && x.format === t.format);
      return v ?? { platform: t.platform, format: t.format, title: "", caption: "", hashtags: [], needs_input: ["Die KI hat für dieses Ziel keinen Text geliefert."] };
    });
  },
};

export async function analyzeImages(images: { mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif"; base64: string }[], context: string) {
  const content: Anthropic.Beta.BetaContentBlockParam[] = images.map((img) => ({
    type: "image" as const,
    source: { type: "base64" as const, media_type: img.mediaType, data: img.base64 },
  }));
  content.push({ type: "text", text: `Kontext vom Nutzer (kann leer sein): ${context || "(leer)"}\n\nDie Bilder sind in zeitlicher Reihenfolge nummeriert ab 0.` });
  const res = await client().beta.messages.parse({
    model: env.anthropicModel,
    max_tokens: 16000,
    betas: BETAS,
    fallbacks: "default",
    output_config: { effort: "medium", format: betaZodOutputFormat(AnalysisSchema) },
    system: ANALYSIS_SYSTEM,
    messages: [{ role: "user", content }],
  });
  if (res.stop_reason === "refusal") throw new AiRefusalError("Die KI hat die Analyse abgelehnt.");
  if (!res.parsed_output) throw new Error("Die Analyse konnte nicht gelesen werden.");
  return res.parsed_output;
}
