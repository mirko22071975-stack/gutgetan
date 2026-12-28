/**
 * Plattform-Katalog mit Formaten und technischen Vorgaben.
 *
 * WICHTIG: Plattformvorgaben ändern sich häufig. Jede Regel trägt `verified`:
 *  - true  = mit der offiziellen Dokumentation abgeglichen (Stand: checkedAt)
 *  - false = Erfahrungswert/unsicher → Verstöße erzeugen nur „Gelb“ (manuelle Prüfung), nie „Rot“.
 * Vor dem produktiven Einsatz bitte erneut prüfen (siehe docs/MACHBARKEIT.md).
 */
export type PlatformId = "facebook" | "instagram" | "tiktok" | "youtube" | "pinterest" | "whatsapp";
export type PlannedPlatformId = "linkedin" | "threads" | "bluesky" | "telegram" | "snapchat";
export type FormatId = "post" | "reel" | "story" | "carousel" | "video" | "short" | "pin" | "status";

export interface MediaRule {
  kinds: ("video" | "image")[];
  minDurationSec?: number;
  maxDurationSec?: number;
  maxSizeMb?: number;
  /** erlaubter Bereich Breite/Höhe */
  minAspect?: number;
  maxAspect?: number;
  recommendedAspect?: string;
  maxItems?: number;
  verified: boolean;
  note?: string;
}

export interface TextRule {
  titleMax?: number;
  captionMax: number;
  hashtagsMax?: number;
  verified: boolean;
  /** YouTube zählt die Beschreibung in Bytes */
  captionUnit?: "chars" | "bytes";
}

export interface FormatDef {
  id: FormatId;
  label: string;
  media: MediaRule;
  text: TextRule;
  needsTitle?: boolean;
}

export interface PlatformDef {
  id: PlatformId;
  name: string;
  color: string;
  /** Wie im aktuellen Code-Stand veröffentlicht wird */
  publishing: "api" | "manual";
  /** Kurzbeschreibung der offiziellen Voraussetzungen */
  requirements: string;
  docsUrl: string;
  checkedAt: string;
  formats: FormatDef[];
  styleHint: string;
}

export const PLATFORMS: PlatformDef[] = [
  {
    id: "facebook",
    name: "Facebook",
    color: "#1877f2",
    publishing: "manual",
    requirements:
      "Facebook-Seite (kein privates Profil), Meta-Entwickler-App, App-Prüfung für pages_manage_posts, pages_read_engagement, pages_show_list. API-Adapter ist für Phase 2 geplant.",
    docsUrl: "https://developers.facebook.com/docs/video-api/guides/reels-publishing",
    checkedAt: "2026-12",
    styleHint: "ausführlicher, persönlicher Beitrag mit Absätzen; wenige Hashtags",
    formats: [
      { id: "post", label: "Beitrag", media: { kinds: ["image", "video"], verified: false }, text: { captionMax: 63206, verified: false } },
      {
        id: "reel",
        label: "Reel",
        media: { kinds: ["video"], minDurationSec: 3, maxDurationSec: 90, minAspect: 0.5, maxAspect: 0.6, recommendedAspect: "9:16 (1080×1920)", verified: false, note: "Meta empfiehlt 9:16, mindestens 540×960." },
        text: { captionMax: 63206, verified: false },
      },
      { id: "story", label: "Story", media: { kinds: ["image", "video"], recommendedAspect: "9:16", verified: false }, text: { captionMax: 0, verified: false } },
    ],
  },
  {
    id: "instagram",
    name: "Instagram",
    color: "#d62976",
    publishing: "manual",
    requirements:
      "Professionelles Konto (Business oder Creator). Instagram API mit Instagram-Login: Berechtigungen instagram_business_basic und instagram_business_content_publish, App-Prüfung durch Meta. Medien müssen zum Zeitpunkt der Veröffentlichung öffentlich per URL erreichbar sein (oder Resumable Upload). Limit: 50 API-Beiträge je 24 Stunden.",
    docsUrl: "https://developers.facebook.com/docs/instagram-platform/content-publishing/",
    checkedAt: "2026-12",
    styleHint: "Caption mit starkem ersten Satz, Absätze, Emojis sparsam, Hashtags am Ende",
    formats: [
      { id: "post", label: "Bildbeitrag", media: { kinds: ["image"], minAspect: 0.8, maxAspect: 1.91, recommendedAspect: "4:5 oder 1:1", verified: false, note: "Über die API nur JPEG." }, text: { captionMax: 2200, hashtagsMax: 30, verified: true } },
      { id: "carousel", label: "Karussell", media: { kinds: ["image", "video"], maxItems: 10, verified: false }, text: { captionMax: 2200, hashtagsMax: 30, verified: true } },
      { id: "reel", label: "Reel", media: { kinds: ["video"], minDurationSec: 3, maxDurationSec: 900, recommendedAspect: "9:16", verified: false }, text: { captionMax: 2200, hashtagsMax: 30, verified: true } },
      { id: "story", label: "Story", media: { kinds: ["image", "video"], recommendedAspect: "9:16", verified: false }, text: { captionMax: 0, verified: false } },
    ],
  },
  {
    id: "tiktok",
    name: "TikTok",
    color: "#111111",
    publishing: "manual",
    requirements:
      "TikTok-Entwickler-App mit Content Posting API (Scope video.publish). Ohne bestandenes Audit sind alle per API veröffentlichten Videos privat, höchstens 5 Nutzer je 24 Stunden, und die Konten müssen beim Posten privat sein. Vor jedem Post müssen Creator-Infos abgefragt und dem Nutzer Sichtbarkeit sowie Einwilligungen angezeigt werden.",
    docsUrl: "https://developers.tiktok.com/doc/content-posting-api-get-started",
    checkedAt: "2026-12",
    styleHint: "sehr kurzer Text mit starkem Einstieg (Hook), 3–5 passende Hashtags",
    formats: [
      { id: "video", label: "Video", media: { kinds: ["video"], recommendedAspect: "9:16", verified: false, note: "Maximale Länge hängt vom Konto ab (creator_info)." }, text: { captionMax: 2200, verified: true } },
    ],
  },
  {
    id: "youtube",
    name: "YouTube",
    color: "#ff0000",
    publishing: "api",
    requirements:
      "Google-Cloud-Projekt mit YouTube Data API v3 und OAuth-Client. Ohne Prüfung (Audit) werden Uploads aus nach dem 28.07.2020 erstellten Projekten zwangsweise als „privat“ eingestellt. Tägliches Kontingent begrenzt – aktuelle Kosten pro Upload im Quota-Rechner prüfen.",
    docsUrl: "https://developers.google.com/youtube/v3/docs/videos/insert",
    checkedAt: "2026-12",
    styleHint: "Titel mit Suchbegriff (max. 100 Zeichen), Beschreibung mit Zusammenfassung, Links, ggf. Kapitel",
    formats: [
      { id: "video", label: "Video", needsTitle: true, media: { kinds: ["video"], verified: true }, text: { titleMax: 100, captionMax: 5000, captionUnit: "bytes", verified: true } },
      { id: "short", label: "Short", needsTitle: true, media: { kinds: ["video"], maxDurationSec: 180, maxAspect: 1, recommendedAspect: "9:16 oder 1:1", verified: false, note: "Shorts: Hochformat oder quadratisch, bis 3 Minuten." }, text: { titleMax: 100, captionMax: 5000, captionUnit: "bytes", verified: true } },
    ],
  },
  {
    id: "pinterest",
    name: "Pinterest",
    color: "#e60023",
    publishing: "api",
    requirements:
      "Pinterest-Entwickler-App. Im „Trial“-Zugang sind erstellte Pins nur für dich sichtbar (1.000 Aufrufe/Tag). „Standard“-Zugang nach Demo-Video. Phase 1 unterstützt Bild-Pins; Video-Pins (mehrstufiger Upload) folgen.",
    docsUrl: "https://developers.pinterest.com/docs/api/v5/",
    checkedAt: "2026-12",
    styleHint: "suchorientierter Titel und Beschreibung mit Schlüsselbegriffen, Link zur Webseite",
    formats: [
      { id: "pin", label: "Bild-Pin", needsTitle: true, media: { kinds: ["image"], recommendedAspect: "2:3 (1000×1500)", maxItems: 1, verified: false }, text: { titleMax: 100, captionMax: 800, verified: false } },
    ],
  },
  {
    id: "whatsapp",
    name: "WhatsApp",
    color: "#25d366",
    publishing: "manual",
    requirements:
      "Für WhatsApp-Status gibt es keine offizielle Veröffentlichungs-API. PostPilot bereitet Text und Medien vor und übergibt sie über die Teilen-Funktion des Geräts; den Status setzt du in WhatsApp selbst.",
    docsUrl: "https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users",
    checkedAt: "2026-12",
    styleHint: "kurzer, persönlicher Status-Text, ein bis zwei Sätze",
    formats: [
      { id: "status", label: "Status", media: { kinds: ["image", "video"], verified: false, note: "Lange Videos teilt WhatsApp beim Status selbst in Abschnitte." }, text: { captionMax: 700, verified: false } },
    ],
  },
];

export const PLANNED_PLATFORMS: { id: PlannedPlatformId; name: string }[] = [
  { id: "linkedin", name: "LinkedIn" },
  { id: "threads", name: "Threads" },
  { id: "bluesky", name: "Bluesky" },
  { id: "telegram", name: "Telegram" },
  { id: "snapchat", name: "Snapchat" },
];

export function platform(id: string): PlatformDef | undefined {
  return PLATFORMS.find((p) => p.id === id);
}

export function formatDef(platformId: string, formatId: string): FormatDef | undefined {
  return platform(platformId)?.formats.find((f) => f.id === formatId);
}

export function isPlatformId(x: string): x is PlatformId {
  return PLATFORMS.some((p) => p.id === x);
}

/** Standardformat je Plattform abhängig vom Hauptmedium. */
export function defaultFormat(platformId: PlatformId, mainKind: "video" | "image" | "none", imageCount = 1): FormatId {
  switch (platformId) {
    case "facebook": return mainKind === "video" ? "reel" : "post";
    case "instagram": return mainKind === "video" ? "reel" : imageCount > 1 ? "carousel" : "post";
    case "tiktok": return "video";
    case "youtube": return "short";
    case "pinterest": return "pin";
    case "whatsapp": return "status";
  }
}

export const STYLES = [
  { id: "project", label: "Individueller Projektstil" },
  { id: "personal", label: "Persönlich" },
  { id: "professional", label: "Professionell" },
  { id: "scientific", label: "Wissenschaftlich" },
  { id: "informative", label: "Informativ" },
  { id: "humorous", label: "Humorvoll" },
  { id: "emotional", label: "Emotional" },
  { id: "promotional", label: "Werblich" },
] as const;
export type StyleId = (typeof STYLES)[number]["id"];
