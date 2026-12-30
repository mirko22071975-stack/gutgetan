// Übersetzt die stabilen Fehlercodes des Servers in verständliche Sätze.
const TEXTE: Record<string, string> = {
  nicht_angemeldet: 'Bitte melde dich zuerst an.',
  nicht_freigeschaltet: 'Dein Konto ist (noch) nicht freigeschaltet.',
  keine_berechtigung: 'Dafür fehlt dir die Berechtigung.',
  zwei_faktor_erforderlich: 'Für Verwaltungsfunktionen ist die Zwei-Faktor-Anmeldung nötig. Bitte bestätige sie im Profil unter „Sicherheit“.',
  email_nicht_bestaetigt: 'Bitte bestätige zuerst deine E-Mail-Adresse über den Link in der Bestätigungs-Mail.',
  regeln_nicht_akzeptiert: 'Bitte lies und akzeptiere die Community-Regeln.',
  einwilligung_gesundheit_fehlt: 'Bitte bestätige die Einwilligung zu Gesundheitsangaben.',
  mindestalter_nicht_bestaetigt: 'Gemeinsam Stark ist für Menschen ab 18 Jahren.',
  antrag_existiert: 'Du hast bereits einen Antrag gestellt. Er wird bearbeitet.',
  antrag_nicht_moeglich: 'Für dein Konto ist derzeit kein Antrag möglich.',
  zu_viele_versuche: 'Zu viele Versuche. Bitte versuche es später noch einmal.',
  einladung_ungueltig: 'Dieser Einladungslink ist ungültig, abgelaufen oder bereits verbraucht.',
  einladung_erforderlich: 'Die Aufnahme ist derzeit nur mit Einladungslink möglich.',
  kein_zugriff: 'Kein Zugriff auf diesen Inhalt.',
  nur_admins_duerfen_schreiben: 'In dieser Gruppe schreibt nur die Community-Verwaltung.',
  stummgeschaltet: 'Du bist hier vorübergehend stummgeschaltet. Du kannst eine Überprüfung beantragen.',
  leere_nachricht: 'Die Nachricht ist leer.',
  nachricht_zu_lang: 'Die Nachricht ist zu lang (höchstens 4.000 Zeichen).',
  zu_schnell: 'Du schreibst gerade sehr schnell. Bitte warte einen Moment.',
  gruppe_nicht_beitretbar: 'Dieser Gruppe kannst du nicht direkt beitreten.',
  aus_gruppe_entfernt: 'Du wurdest aus dieser Gruppe entfernt. Wende dich bei Fragen an die Moderation.',
  ankuendigungen_nicht_verlassbar: 'Die Ankündigungsgruppe kann nicht verlassen werden. Du kannst sie aber stummschalten.',
  jugendschutzkonzept_fehlt: 'Diese Gruppe bleibt geschlossen, bis ein geprüftes Jugendschutzkonzept freigegeben ist.',
  gruender_geschuetzt: 'Der Gründer-Account ist geschützt.',
  gruenderrolle_nur_per_uebertragung: 'Die Gründerrolle kann nur über den abgesicherten Übertragungsprozess vergeben werden.',
  wartezeit_laeuft: 'Die Sicherheits-Wartezeit läuft noch.',
  keine_zielgruppen: 'Bitte wähle mindestens eine Zielgruppe.',
  bereits_veroeffentlicht: 'Diese Ankündigung wurde bereits veröffentlicht.',
  eigene_nachricht: 'Eigene Nachrichten kannst du nicht melden.',
  zu_viele_meldungen: 'Du hast in kurzer Zeit sehr viele Meldungen abgegeben. Bitte warte etwas.',
  nur_gruender: 'Diese Einstellung darf nur der Gründer ändern.',
  nicht_gefunden: 'Nicht gefunden.',
  rueckfrage_fehlt: 'Bitte formuliere eine Rückfrage.',
};

export function fehlertext(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  for (const [code, text] of Object.entries(TEXTE)) if (msg.includes(code)) return text;
  if (/Invalid login credentials/i.test(msg)) return 'E-Mail-Adresse oder Passwort stimmen nicht.';
  if (/Email not confirmed/i.test(msg)) return 'Bitte bestätige zuerst deine E-Mail-Adresse.';
  if (/rate limit|too many/i.test(msg)) return 'Zu viele Versuche. Bitte warte einige Minuten.';
  if (/Password should|weak password/i.test(msg)) return 'Das Passwort ist zu schwach. Bitte mindestens 10 Zeichen, gemischt.';
  if (/validate email|invalid format|Email address .* is invalid/i.test(msg)) return 'Bitte prüfe die E-Mail-Adresse. Sie scheint nicht gültig zu sein.';
  if (/Token has expired|otp_expired|link is invalid/i.test(msg)) return 'Der Link ist abgelaufen oder wurde schon benutzt. Bitte fordere einen neuen an.';
  if (/Failed to fetch|NetworkError/i.test(msg)) return 'Keine Verbindung zum Server. Bitte prüfe deine Internetverbindung.';
  return 'Das hat leider nicht geklappt. Bitte versuche es erneut.';
}
