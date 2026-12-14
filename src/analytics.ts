import { Platform } from 'react-native';

/**
 * Anonyme Nutzungszählung der Web-Version mit Pirsch Analytics (Emvi Software GmbH, Server in Deutschland).
 * Keine Cookies, keine Einträge, keine Gesundheitsdaten – gezählt wird nur das Öffnen der App.
 * Einschalten: hier den Identifikationscode aus dem Pirsch-Dashboard eintragen (Settings › Integration).
 * Leer = keine Zählung, kein Schalter im Menü und kein Abschnitt in der Datenschutzerklärung.
 */
export const PIRSCH_CODE = '';

/** Zählung ist in dieser Version überhaupt möglich (nur Web, nur mit Code). */
export const ANALYTICS_AVAILABLE = Platform.OS === 'web' && PIRSCH_CODE !== '';

let loaded = false;

/** Lädt das Zählskript einmal pro Seitenaufruf – nur, wenn die Person die Zählung nicht ausgeschaltet hat. */
export function applyAnalytics(enabled: boolean) {
  if (!ANALYTICS_AVAILABLE || !enabled || loaded || typeof document === 'undefined') return;
  loaded = true;
  const s = document.createElement('script');
  s.defer = true;
  s.src = 'https://api.pirsch.io/pa.js';
  s.id = 'pianjs';
  s.setAttribute('data-code', PIRSCH_CODE);
  // Nur das Öffnen zählen: keine Tab-Wechsel, keine Downloads (Sicherungsdatei!), keine ausgehenden Links (Feedback-Mail)
  s.setAttribute('data-disable-history', '');
  s.setAttribute('data-disable-downloads', '');
  s.setAttribute('data-disable-outbound-links', '');
  document.head.appendChild(s);
}
