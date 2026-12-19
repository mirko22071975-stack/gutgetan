import { formatDef, platform, type FormatDef } from "../platforms/catalog";

/**
 * Intelligenter Content-Check (Basisversion, regelbasiert).
 * Grün  = die definierte Prüfung wurde bestanden.
 * Gelb  = manuelle Überprüfung erforderlich.
 * Rot   = Veröffentlichung wegen eines konkreten Problems zurückgestellt.
 * Grau  = nicht automatisch prüfbar (wird ehrlich als „nicht geprüft“ angezeigt).
 * Der Check gibt keine rechtliche Sicherheit und garantiert keine Fehlerfreiheit.
 */
export type Level = "green" | "yellow" | "red" | "grey";
export type Category =
  | "technical" | "length" | "spelling" | "clarity" | "sources" | "health"
  | "advertising" | "copyright" | "music" | "privacy" | "duplicate";

export interface CheckItem {
  id: string;
  category: Category;
  level: Level;
  title: string;
  detail: string;
  /** Rot/Gelb, das der Nutzer nach eigener Prüfung bewusst bestätigen darf */
  acknowledgeable: boolean;
}

export interface CheckMedia {
  kind: string;
  mime_type: string;
  size_bytes: number;
  width: number | null;
  height: number | null;
  duration_sec: number | null;
  sha256?: string;
}

export interface CheckInput {
  platform: string;
  format: string;
  title: string;
  caption: string;
  hashtags: string[];
  media: CheckMedia[];
  sourceLinks: string[];
  affiliateLinks: string[];
  hasCooperation: boolean;
  /** bereits auf derselben Plattform veröffentlichte Texte (normalisiert) */
  publishedCaptions: string[];
  publishedMediaHashes: string[];
}

export const CATEGORY_LABELS: Record<Category, string> = {
  technical: "Technische Eignung",
  length: "Zeichenbegrenzung",
  spelling: "Rechtschreibung",
  clarity: "Verständlichkeit",
  sources: "Quellenangaben",
  health: "Gesundheitsbezogene Aussagen",
  advertising: "Werbekennzeichnung",
  copyright: "Urheberrechte",
  music: "Musiklizenzen",
  privacy: "Persönliche Daten",
  duplicate: "Mehrfachveröffentlichung",
};

export function fullText(i: Pick<CheckInput, "caption" | "hashtags">): string {
  const tags = i.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" ");
  return [i.caption.trim(), tags].filter(Boolean).join("\n\n");
}

/** Zeichen zählen wie Nutzer sie sehen (Emojis als ein Zeichen). */
export function countChars(s: string): number {
  return [...new Intl.Segmenter("de", { granularity: "grapheme" }).segment(s)].length;
}

export function normalizeForCompare(s: string): string {
  return s.toLowerCase().replace(/#[\p{L}\p{N}_]+/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

const HEALING_PATTERNS: { re: RegExp; why: string; red: boolean }[] = [
  { re: /\bheilt\b|\bheilen\b|\bheilung\b/i, why: "Formulierung wie „heilt“ kann ein Heilversprechen sein (Heilmittelwerbegesetz).", red: true },
  { re: /\bgarantiert\b|\b100\s?%\s?(wirksam|sicher|natürlich)/i, why: "Garantie- oder 100-%-Aussagen sind bei Gesundheitsthemen besonders heikel.", red: true },
  { re: /\bwundermittel\b|\bwunderheil/i, why: "„Wundermittel“ ist eine irreführende Wirkaussage.", red: true },
  { re: /\b(entgift|detox)/i, why: "Entgiftungs-/Detox-Versprechen sind wissenschaftlich meist nicht belegt.", red: false },
  { re: /\b(wirkt|hilft)\s+(gegen|bei)\b/i, why: "Wirkaussage („wirkt gegen/hilft bei“) – ist sie belegt und zulässig?", red: false },
  { re: /\b(ersetzt|statt)\s+(den\s+)?(arzt|ärztin|medikament|therapie)/i, why: "Aussagen, die ärztliche Behandlung ersetzen sollen, sind nicht zulässig.", red: true },
  { re: /\b(beugt|vorbeug)\w*\b/i, why: "Vorbeugende Wirkaussage – Beleg und Zulässigkeit prüfen.", red: false },
];

const SCIENCE_PATTERNS = /\b(studie|studien|laut|forscher|wissenschaftlich|belegt|bewiesen|nachgewiesen|metaanalyse|review)\b|\d+\s?%/i;
const AD_MARKERS = /(\bwerbung\b|\banzeige\b|#ad\b|#werbung\b|#anzeige\b|\bunbezahlte werbung\b|\baffiliate\b|\*?provisionslink)/i;
const DISCOUNT = /\b(rabatt\w*|gutschein\w*|code\s*[:：]?\s*[A-Z0-9]{3,})/i;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/;
const PHONE = /(?:\+|00)\d{2}[\s/-]?\d{2,5}[\s/-]?\d{3,}|\b0\d{2,5}[\s/-]?\d{4,}\b/;
const IBAN = /\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}\b/;
const REPEATED_WORD = /\b(\p{L}{2,})\s+\1\b/iu;

export function runContentCheck(input: CheckInput): CheckItem[] {
  const items: CheckItem[] = [];
  const p = platform(input.platform);
  const f = formatDef(input.platform, input.format);
  if (!p || !f) {
    return [{ id: "format", category: "technical", level: "red", title: "Unbekanntes Format", detail: `Plattform/Format ${input.platform}/${input.format} ist nicht bekannt.`, acknowledgeable: false }];
  }
  const text = fullText(input);

  items.push(...checkTechnical(f, input.media));
  items.push(...checkLength(f, input, text));

  // Rechtschreibung: keine vollständige Prüfung vorhanden → ehrlich kennzeichnen, offensichtliche Fehler melden
  const rep = text.match(REPEATED_WORD);
  items.push(
    rep
      ? { id: "spelling-repeat", category: "spelling", level: "yellow", title: "Doppeltes Wort", detail: `„${rep[0]}“ – bitte prüfen.`, acknowledgeable: true }
      : { id: "spelling", category: "spelling", level: "grey", title: "Rechtschreibung nicht automatisch geprüft", detail: "Es ist noch keine Rechtschreibprüfung angebunden. Bitte Text selbst gegenlesen.", acknowledgeable: false },
  );

  // Verständlichkeit: sehr lange Sätze
  const longest = Math.max(0, ...input.caption.split(/[.!?\n]+/).map((s) => s.trim().split(/\s+/).filter(Boolean).length));
  items.push(
    longest > 35
      ? { id: "clarity", category: "clarity", level: "yellow", title: "Sehr langer Satz", detail: `Ein Satz hat ${longest} Wörter. Kürzere Sätze sind leichter verständlich.`, acknowledgeable: true }
      : { id: "clarity", category: "clarity", level: "green", title: "Satzlänge in Ordnung", detail: "Kein Satz ist länger als 35 Wörter.", acknowledgeable: false },
  );

  // Quellen
  if (SCIENCE_PATTERNS.test(text)) {
    items.push(
      input.sourceLinks.length === 0
        ? { id: "sources", category: "sources", level: "yellow", title: "Fachaussage ohne Quelle", detail: "Der Text verweist auf Studien, Zahlen oder Belege, aber es ist keine Quelle hinterlegt.", acknowledgeable: true }
        : { id: "sources", category: "sources", level: "green", title: "Quellen hinterlegt", detail: `${input.sourceLinks.length} Quelle(n) zugeordnet. Inhaltlicher Abgleich erfolgt nicht automatisch.`, acknowledgeable: false },
    );
  } else {
    items.push({ id: "sources", category: "sources", level: "green", title: "Keine belegpflichtigen Signalwörter gefunden", detail: "Es wurden keine Hinweise auf Studien oder Zahlen gefunden.", acknowledgeable: false });
  }

  // Gesundheitsaussagen
  const health = HEALING_PATTERNS.filter((h) => h.re.test(text));
  if (health.length === 0) {
    items.push({ id: "health", category: "health", level: "green", title: "Keine typischen Heilversprechen gefunden", detail: "Geprüft wurden typische Formulierungen. Das ersetzt keine fachliche Prüfung.", acknowledgeable: false });
  } else {
    health.forEach((h, idx) =>
      items.push({ id: `health-${idx}`, category: "health", level: h.red ? "red" : "yellow", title: h.red ? "Mögliches Heilversprechen" : "Gesundheitsbezogene Wirkaussage", detail: h.why, acknowledgeable: true }),
    );
  }

  // Werbekennzeichnung
  const hasAffiliate = input.affiliateLinks.some((l) => l && text.includes(l));
  const needsAd = hasAffiliate || input.hasCooperation || DISCOUNT.test(text);
  if (needsAd && !AD_MARKERS.test(text)) {
    items.push({ id: "ad", category: "advertising", level: "red", title: "Werbekennzeichnung fehlt", detail: "Der Beitrag enthält Affiliate-Link, Rabattcode oder gehört zu einer Kooperation, aber keine Kennzeichnung wie „Werbung“ oder „Anzeige“.", acknowledgeable: true });
  } else {
    items.push({ id: "ad", category: "advertising", level: "green", title: needsAd ? "Werbekennzeichnung vorhanden" : "Kein Werbebezug erkannt", detail: needsAd ? "Eine Kennzeichnung wurde gefunden." : "Kein Affiliate-Link, Rabattcode oder Kooperation erkannt.", acknowledgeable: false });
  }

  // Urheber- und Musikrechte: technisch nicht prüfbar → Bestätigung
  if (input.media.length > 0) {
    items.push({ id: "copyright", category: "copyright", level: "yellow", title: "Bildrechte bestätigen", detail: "Bitte bestätige, dass du die Rechte an allen Bildern und Videos besitzt bzw. erkennbare Personen eingewilligt haben.", acknowledgeable: true });
  }
  if (input.media.some((m) => m.kind === "video")) {
    items.push({ id: "music", category: "music", level: "yellow", title: "Musiklizenz bestätigen", detail: "Musik im Video kann nicht automatisch erkannt werden. Bitte bestätige, dass die Musik für diese Plattform lizenziert ist.", acknowledgeable: true });
  }

  // Persönliche Daten
  const priv = [EMAIL.test(text) && "E-Mail-Adresse", PHONE.test(text) && "Telefonnummer", IBAN.test(text) && "Kontonummer (IBAN)"].filter(Boolean);
  items.push(
    priv.length
      ? { id: "privacy", category: "privacy", level: "yellow", title: "Persönliche Daten im Text", detail: `Gefunden: ${priv.join(", ")}. Ist die Veröffentlichung gewollt?`, acknowledgeable: true }
      : { id: "privacy", category: "privacy", level: "green", title: "Keine Kontaktdaten erkannt", detail: "Es wurden keine E-Mail-Adressen, Telefon- oder Kontonummern erkannt.", acknowledgeable: false },
  );

  // Mehrfachveröffentlichung
  const norm = normalizeForCompare(input.caption);
  const dupText = norm.length > 20 && input.publishedCaptions.includes(norm);
  const dupMedia = input.media.some((m) => m.sha256 && input.publishedMediaHashes.includes(m.sha256));
  items.push(
    dupText || dupMedia
      ? { id: "duplicate", category: "duplicate", level: "yellow", title: "Bereits veröffentlicht?", detail: `${dupText ? "Derselbe Text" : "Dieselbe Mediendatei"} wurde bereits auf ${p.name} veröffentlicht.`, acknowledgeable: true }
      : { id: "duplicate", category: "duplicate", level: "green", title: "Keine Doppelung gefunden", detail: `Weder Text noch Medien wurden bisher über PostPilot auf ${p.name} veröffentlicht.`, acknowledgeable: false },
  );

  return items;
}

function checkTechnical(f: FormatDef, media: CheckMedia[]): CheckItem[] {
  const r = f.media;
  const out: CheckItem[] = [];
  const soft = (lvl: Level): Level => (lvl === "red" && !r.verified ? "yellow" : lvl);
  const relevant = media.filter((m) => m.kind === "video" || m.kind === "image");
  if (relevant.length === 0) {
    const needsMedia = f.id !== "post" && f.id !== "status";
    out.push({ id: "tech-none", category: "technical", level: needsMedia ? "red" : "green", title: needsMedia ? "Medium fehlt" : "Reiner Textbeitrag", detail: needsMedia ? `Das Format „${f.label}“ benötigt ${r.kinds.includes("video") ? "ein Video" : "ein Bild"}.` : "Kein Medium angehängt.", acknowledgeable: false });
    return out;
  }
  if (r.maxItems && relevant.length > r.maxItems) {
    out.push({ id: "tech-count", category: "technical", level: soft("red"), title: "Zu viele Medien", detail: `Erlaubt sind höchstens ${r.maxItems}, angehängt sind ${relevant.length}.`, acknowledgeable: !r.verified });
  }
  relevant.forEach((m, i) => {
    const label = relevant.length > 1 ? ` (Datei ${i + 1})` : "";
    if (!r.kinds.includes(m.kind as "video" | "image")) {
      out.push({ id: `tech-kind-${i}`, category: "technical", level: "red", title: `Falscher Medientyp${label}`, detail: `„${f.label}“ erwartet ${r.kinds.join(" oder ")}, nicht ${m.kind}.`, acknowledgeable: false });
      return;
    }
    if (m.width && m.height && (r.minAspect || r.maxAspect)) {
      const a = m.width / m.height;
      if ((r.minAspect && a < r.minAspect - 0.01) || (r.maxAspect && a > r.maxAspect + 0.01)) {
        out.push({ id: `tech-aspect-${i}`, category: "technical", level: soft("red"), title: `Seitenverhältnis passt nicht${label}`, detail: `${m.width}×${m.height} (${a.toFixed(2)}). Empfohlen: ${r.recommendedAspect ?? "siehe Plattform"}. Es wird nichts automatisch zugeschnitten.`, acknowledgeable: !r.verified });
      }
    } else if (m.kind !== "image" || !m.width) {
      out.push({ id: `tech-dim-${i}`, category: "technical", level: "yellow", title: `Auflösung unbekannt${label}`, detail: "Die Abmessungen konnten nicht ermittelt werden (ffprobe nicht verfügbar?).", acknowledgeable: true });
    }
    if (m.kind === "video") {
      if (m.duration_sec == null) {
        out.push({ id: `tech-dur-${i}`, category: "technical", level: "yellow", title: `Videolänge unbekannt${label}`, detail: "Die Länge konnte nicht ermittelt werden.", acknowledgeable: true });
      } else if ((r.minDurationSec && m.duration_sec < r.minDurationSec) || (r.maxDurationSec && m.duration_sec > r.maxDurationSec)) {
        out.push({ id: `tech-dur-${i}`, category: "technical", level: soft("red"), title: `Videolänge außerhalb der Vorgabe${label}`, detail: `${Math.round(m.duration_sec)} s; erlaubt: ${r.minDurationSec ?? 0}–${r.maxDurationSec ?? "∞"} s. Es wird nichts ohne deine Zustimmung gekürzt.`, acknowledgeable: !r.verified });
      }
    }
    if (r.maxSizeMb && m.size_bytes > r.maxSizeMb * 1024 * 1024) {
      out.push({ id: `tech-size-${i}`, category: "technical", level: soft("red"), title: `Datei zu groß${label}`, detail: `${(m.size_bytes / 1048576).toFixed(0)} MB, erlaubt ${r.maxSizeMb} MB.`, acknowledgeable: !r.verified });
    }
  });
  if (!out.some((o) => o.level !== "green")) {
    out.push({ id: "tech", category: "technical", level: r.verified ? "green" : "yellow", title: r.verified ? "Technische Vorgaben erfüllt" : "Technisch plausibel – Vorgaben unbestätigt", detail: r.verified ? "Format, Länge und Seitenverhältnis passen." : `Für „${f.label}“ sind die Vorgaben nicht abschließend bestätigt. ${r.note ?? ""}`.trim(), acknowledgeable: !r.verified });
  }
  return out;
}

function checkLength(f: FormatDef, input: CheckInput, text: string): CheckItem[] {
  const t = f.text;
  const out: CheckItem[] = [];
  const soft = (lvl: Level): Level => (lvl === "red" && !t.verified ? "yellow" : lvl);
  if (f.needsTitle && !input.title.trim()) {
    out.push({ id: "len-title-missing", category: "length", level: "red", title: "Titel fehlt", detail: "Dieses Format benötigt einen Titel.", acknowledgeable: false });
  }
  if (t.titleMax && countChars(input.title) > t.titleMax) {
    out.push({ id: "len-title", category: "length", level: soft("red"), title: "Titel zu lang", detail: `${countChars(input.title)} von höchstens ${t.titleMax} Zeichen.`, acknowledgeable: !t.verified });
  }
  const used = t.captionUnit === "bytes" ? Buffer.byteLength(text, "utf8") : countChars(text);
  if (t.captionMax > 0 && used > t.captionMax) {
    out.push({ id: "len-caption", category: "length", level: soft("red"), title: "Text zu lang", detail: `${used} von höchstens ${t.captionMax} ${t.captionUnit === "bytes" ? "Bytes" : "Zeichen"}. Bitte selbst kürzen – PostPilot kürzt nicht automatisch.`, acknowledgeable: !t.verified });
  }
  if (t.hashtagsMax) {
    const n = (text.match(/#[\p{L}\p{N}_]+/gu) ?? []).length;
    if (n > t.hashtagsMax) out.push({ id: "len-tags", category: "length", level: soft("red"), title: "Zu viele Hashtags", detail: `${n} von höchstens ${t.hashtagsMax}.`, acknowledgeable: !t.verified });
  }
  if (t.captionMax > 0 && !input.caption.trim()) {
    out.push({ id: "len-empty", category: "length", level: "yellow", title: "Kein Text", detail: "Der Beitrag hat keinen Begleittext.", acknowledgeable: true });
  }
  if (out.length === 0) out.push({ id: "len", category: "length", level: "green", title: "Zeichenbegrenzung eingehalten", detail: t.captionMax ? `${used} von ${t.captionMax} ${t.captionUnit === "bytes" ? "Bytes" : "Zeichen"}.` : "Kein Textfeld für dieses Format.", acknowledgeable: false });
  return out;
}

export function overallLevel(items: CheckItem[], acknowledged: string[] = []): Level {
  const open = items.filter((i) => !(i.acknowledgeable && acknowledged.includes(i.id)));
  if (open.some((i) => i.level === "red")) return "red";
  if (open.some((i) => i.level === "yellow")) return "yellow";
  return "green";
}

/** Darf veröffentlicht werden? Rot blockiert, außer es ist bestätigbar und bestätigt. Gelb muss bestätigt sein. */
export function canPublish(items: CheckItem[], acknowledged: string[]): { ok: boolean; blocking: CheckItem[] } {
  const blocking = items.filter((i) => (i.level === "red" || i.level === "yellow") && !(i.acknowledgeable && acknowledged.includes(i.id)));
  return { ok: blocking.length === 0, blocking };
}
