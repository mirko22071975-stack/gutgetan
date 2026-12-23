/** Deutsche Oberfläche; englische Übersetzung optional (derzeit Navigation und Kernbegriffe). */
const de = {
  "nav.dashboard": "Übersicht", "nav.create": "Erstellen", "nav.calendar": "Kalender", "nav.projects": "Projekte",
  "nav.media": "Medien", "nav.partners": "Kooperationen", "nav.stats": "Statistiken", "nav.settings": "Einstellungen",
  "nav.more": "Mehr", "nav.content": "Beiträge", "nav.logout": "Abmelden",
  "slogan": "Einmal erstellen. Überall veröffentlichen.",
  "status.not_connected": "Nicht verbunden", "status.ready": "Bereit", "status.scheduled": "Geplant", "status.uploading": "Wird hochgeladen",
  "status.processing": "Wird verarbeitet", "status.published": "Veröffentlicht", "status.manual_action_required": "Manuelle Aktion erforderlich",
  "status.failed": "Fehlgeschlagen", "status.cancelled": "Abgebrochen",
  "content.draft": "Entwurf", "content.ready": "Bereit", "content.scheduled": "Geplant", "content.partially_published": "Teilweise veröffentlicht",
  "content.published": "Veröffentlicht", "content.archived": "Archiviert",
} as const;
type Key = keyof typeof de;
const en: Partial<Record<Key, string>> = {
  "nav.dashboard": "Overview", "nav.create": "Create", "nav.calendar": "Calendar", "nav.projects": "Projects", "nav.media": "Media",
  "nav.partners": "Partnerships", "nav.stats": "Statistics", "nav.settings": "Settings", "nav.more": "More", "nav.content": "Posts", "nav.logout": "Sign out",
  "slogan": "Create once. Be everywhere.",
  "status.not_connected": "Not connected", "status.ready": "Ready", "status.scheduled": "Scheduled", "status.uploading": "Uploading",
  "status.processing": "Processing", "status.published": "Published", "status.manual_action_required": "Manual action required",
  "status.failed": "Failed", "status.cancelled": "Cancelled",
  "content.draft": "Draft", "content.ready": "Ready", "content.scheduled": "Scheduled", "content.partially_published": "Partly published",
  "content.published": "Published", "content.archived": "Archived",
};
export type Locale = "de" | "en";
export function t(locale: Locale, key: Key | string): string {
  const k = key as Key;
  return (locale === "en" ? en[k] : undefined) ?? de[k] ?? key;
}
