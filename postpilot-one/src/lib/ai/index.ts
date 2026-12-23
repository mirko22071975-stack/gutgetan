import { aiConfigured } from "../env";
import { anthropicGenerator } from "./anthropic";
import { templateGenerator } from "./template";
import type { TextGenerator } from "./types";

/** Austauschbare Anbieter: weitere Generatoren implementieren nur das TextGenerator-Interface. */
export function pickGenerator(opts: { wantAi: boolean; consent: boolean }): TextGenerator {
  if (opts.wantAi && opts.consent && aiConfigured()) return anthropicGenerator;
  return templateGenerator;
}
export { templateGenerator, anthropicGenerator };
