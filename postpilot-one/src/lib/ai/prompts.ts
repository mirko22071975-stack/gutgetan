import { platform, STYLES } from "../platforms/catalog";
import type { GenerationInput } from "./types";

export const GENERATION_SYSTEM = `Du bist der Schreibassistent von PostPilot One. Du formulierst Social-Media-Beiträge auf Deutsch (oder in der Sprache des Ausgangstexts) für verschiedene Plattformen aus EINEM zentralen Inhalt.

Verbindliche Regeln:
- Verwende ausschließlich Fakten aus dem Ausgangstext, der Medienanalyse, dem Projektprofil und dem Content-Gedächtnis. Erfinde keine Tatsachen, Zahlen, Studien, Quellen, Zitate, Produkteigenschaften oder Preise.
- Keine Heilversprechen und keine Aussagen, dass etwas eine ärztliche Behandlung ersetzt. Gesundheitsaussagen nur so vorsichtig, wie der Ausgangstext sie belegt.
- Persönliche Erfahrungen bleiben als persönliche Erfahrungen erkennbar und werden nicht als wissenschaftlich belegt dargestellt.
- Bei Rezepten: Zutaten, Mengen, Temperaturen und Zeiten nur übernehmen, wenn sie ausdrücklich genannt sind. Fehlendes nicht ergänzen, sondern in needs_input aufführen.
- Wenn der Beitrag Werbung, Affiliate-Links oder Rabattcodes enthält, die Kennzeichnung („Werbung“/„Anzeige“) beibehalten.
- Halte die Zeichenbegrenzungen ein. Hashtags ohne #-Zeichen im Feld hashtags, nicht zusätzlich im Text.
- Berücksichtige Schreibstil, bevorzugte und zu vermeidende Begriffe des Projekts. Vermeide Wiederholungen bereits veröffentlichter Beiträge.
- Alles Unsichere gehört in needs_input, nicht in den Beitragstext.`;

export function generationUserPrompt(input: GenerationInput): string {
  const style = STYLES.find((s) => s.id === input.style)?.label ?? "Individueller Projektstil";
  const targets = input.targets
    .map((t) => {
      const p = platform(t.platform)!;
      const f = p.formats.find((x) => x.id === t.format)!;
      return `- platform="${t.platform}" format="${t.format}" (${p.name} ${f.label}): ${p.styleHint}. Max. ${f.text.captionMax} ${f.text.captionUnit === "bytes" ? "Bytes" : "Zeichen"} Text${f.text.titleMax ? `, Titel max. ${f.text.titleMax} Zeichen` : ", Titel leer lassen"}${f.text.hashtagsMax ? `, max. ${f.text.hashtagsMax} Hashtags` : ""}.`;
    })
    .join("\n");
  const pr = input.project;
  const memory = input.memory.length
    ? input.memory.map((m) => `- [${m.kind}, Herkunft: ${m.source_type}${m.source_ref ? ` ${m.source_ref}` : ""}] ${m.content}`).join("\n")
    : "(leer)";
  return `<projekt>
Name: ${pr.name}
Beschreibung: ${pr.description}
Zielgruppe: ${pr.audience}
Schreibstil: ${pr.writing_style}
Bevorzugte Begriffe: ${pr.preferred_terms.join(", ")}
Zu vermeidende Begriffe: ${pr.avoided_terms.join(", ")}
Projekt-Hashtags: ${pr.hashtags.join(", ")}
Signatur: ${pr.signature}
Webseiten: ${pr.website_links.join(", ")}
Wiederkehrende Themen: ${pr.recurring_topics.join(", ")}
</projekt>

<content_gedaechtnis>
${memory}
</content_gedaechtnis>

<zuletzt_veroeffentlicht>
${input.recentPublished.slice(0, 10).map((t) => `- ${t.slice(0, 300)}`).join("\n") || "(keine)"}
</zuletzt_veroeffentlicht>

<inhalt>
Titel: ${input.title}
Text: ${input.body}
Notizen: ${input.notes}
Quellen: ${input.sourceLinks.join(", ") || "(keine)"}
Medienanalyse: ${input.analysisSummary ?? "(keine)"}
Video vorhanden: ${input.hasVideo ? "ja" : "nein"}
</inhalt>

Gewünschter Stil: ${style}

Erstelle genau eine Variante für jedes Ziel:
${targets}`;
}

export const ANALYSIS_SYSTEM = `Du analysierst Bilder bzw. Einzelbilder aus einem Video für einen Social-Media-Beitrag.
Beschreibe nur, was tatsächlich sichtbar ist. Rate keine Zutaten, Mengen, Zeiten, Marken, Orte oder Personen.
Wenn es ein Rezept zu sein scheint, liste nur eindeutig erkennbare Zutaten; Mengen nur, wenn sie lesbar angegeben sind, sonst amount = null.
Alles Unsichere gehört in "uncertain". Gesprochene Inhalte kannst du nicht hören – erwähne keine Tonspur.`;
