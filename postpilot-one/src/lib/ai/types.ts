import { z } from "zod";
import type { FormatId, PlatformId, StyleId } from "../platforms/catalog";

export interface ProjectProfile {
  name: string;
  description: string;
  audience: string;
  writing_style: string;
  preferred_terms: string[];
  avoided_terms: string[];
  hashtags: string[];
  signature: string;
  website_links: string[];
  recurring_topics: string[];
}

export interface MemoryItem { kind: string; content: string; source_type: string; source_ref: string }

export interface GenerationInput {
  project: ProjectProfile;
  memory: MemoryItem[];
  recentPublished: string[];
  title: string;
  body: string;
  notes: string;
  style: StyleId;
  sourceLinks: string[];
  analysisSummary?: string;
  targets: { platform: PlatformId; format: FormatId }[];
  /** true = mindestens ein Video angehängt */
  hasVideo: boolean;
}

export const VariantSchema = z.object({
  platform: z.string(),
  format: z.string(),
  title: z.string(),
  caption: z.string(),
  hashtags: z.array(z.string()),
  needs_input: z.array(z.string()).describe("Informationen, die unsicher sind und vom Nutzer ergänzt werden müssen"),
});
export const VariantsSchema = z.object({ variants: z.array(VariantSchema) });
export type GeneratedVariant = z.infer<typeof VariantSchema>;

export const AnalysisSchema = z.object({
  summary: z.string(),
  visible_content: z.string(),
  topics: z.array(z.string()),
  title_suggestions: z.array(z.string()),
  hashtag_suggestions: z.array(z.string()),
  thumbnail_frame_index: z.number().int().nullable().describe("Index des am besten geeigneten Einzelbilds oder null"),
  is_recipe: z.boolean(),
  recipe_ingredients: z.array(z.object({ name: z.string(), amount: z.string().nullable() })),
  uncertain: z.array(z.string()).describe("Was nicht sicher erkennbar ist und ergänzt werden muss"),
});
export type MediaAnalysis = z.infer<typeof AnalysisSchema> & { provider: string; frames: number; transcript: null; transcript_note: string };

export interface TextGenerator {
  id: string;
  label: string;
  generate(input: GenerationInput): Promise<GeneratedVariant[]>;
}
