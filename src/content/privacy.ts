/**
 * Datenschutzerklärung. Vor einer Veröffentlichung im App Store / Google Play rechtlich prüfen lassen.
 */
import { tk } from '../i18n';

export const PRIVACY_UPDATED = tk('Dezember 2026');

/** analytics: nur zeigen, wenn die Nutzungszählung aktiv ist (true) bzw. nicht aktiv ist (false). */
export const PRIVACY: { title: string; text: string; analytics?: boolean }[] = [
  {
    title: tk('Verantwortlich'),
    text: tk('Mirko Niederprüm\nKnüllstraße 22a\n37671 Höxter\nE-Mail: gesundmitmirko@gmx.de'),
  },
  {
    title: tk('Das Wichtigste in Kürze'),
    analytics: false,
    text:
      tk('Gutgetan speichert alles, was du einträgst, nur auf deinem Gerät. Es gibt kein Konto, keinen eigenen Server, keine Werbung und keine Analyse- oder Tracking-Dienste. Niemand außer dir sieht deine Einträge – es sei denn, du teilst sie selbst.'),
  },
  {
    title: tk('Das Wichtigste in Kürze'),
    analytics: true,
    text:
      tk('Gutgetan speichert alles, was du einträgst, nur auf deinem Gerät. Es gibt kein Konto, keinen eigenen Server, keine Werbung und kein Tracking. Die Web-Version zählt lediglich anonym, wie oft sie geöffnet wird – ohne Cookies und ohne deine Einträge (siehe „Anonyme Nutzungszählung“). Niemand außer dir sieht deine Einträge – es sei denn, du teilst sie selbst.'),
  },
  {
    title: tk('Welche Daten die App verarbeitet'),
    text:
      tk('Angaben für das Tagesziel (Alter, Größe, Gewicht, Geschlecht, Aktivität), Mahlzeiten und Getränke, Trinkmenge, Befinden, Energie, Schlaf, Belastung, PEM, Beschwerden, besondere Tage (z. B. akut krank, Krankenhaus), Vorhaben, „Was hat mir gutgetan“, Notizen sowie – falls du sie auswählst – Schlafzeiten, Pausen und Abendroutine. Viele davon sind Gesundheitsdaten und damit besonders schützenswert (Art. 9 DSGVO). Sie werden ausschließlich lokal auf deinem Gerät gespeichert, in der Web-Version im Speicher deines Browsers.'),
  },
  {
    title: tk('Barcode-Suche (Open Food Facts)'),
    text:
      tk('Wenn du einen Barcode scannst oder eingibst, sendet die App nur diese Nummer an die frei zugängliche Datenbank Open Food Facts, um Nährwerte abzurufen. Dabei wird technisch bedingt deine IP-Adresse an deren Server übertragen. Weitere Angaben werden nicht übermittelt. Gefundene Produkte speichert die App auf deinem Gerät. Die Kamera wird nur für den Barcode genutzt; Bilder werden nicht gespeichert.'),
  },
  {
    title: tk('Apple Health / Health Connect'),
    text:
      tk('Nur wenn deine App-Version das anbietet, du es einschaltest und zustimmst, liest die App Schritte, Puls, Ruhepuls und Schlafdauer – sie schreibt nichts zurück. In der ersten Android-Version aus Google Play ist diese Verknüpfung noch nicht enthalten. Die Werte bleiben auf deinem Gerät. Du kannst die Verbindung jederzeit im Menü ausschalten (übernommene Werte werden dabei gelöscht) und den Zugriff in den Einstellungen deines Handys widerrufen.'),
  },
  {
    title: tk('Erinnerungen'),
    text: tk('Trink- und Abend-Erinnerungen plant dein Handy selbst. Es wird kein Push-Dienst und kein Server verwendet.'),
  },
  {
    title: tk('Teilen und Datensicherung'),
    text:
      tk('Den Wochenbericht, die Übersicht „Arztgespräch vorbereiten“ (als PDF oder Text) und die Sicherungsdatei erstellt die App nur, wenn du es auslöst – direkt auf deinem Gerät, ohne Server. Wohin sie gehen, entscheidest du (z. B. Mail, Messenger, Drucker, Cloud-Speicher). Dort gelten die Datenschutzbestimmungen des jeweiligen Anbieters. Unter „Alle Daten löschen“ im Menü kannst du alle Einträge jederzeit vom Gerät entfernen.'),
  },
  {
    title: tk('Sicherung und Gerätewechsel'),
    text: tk('In der App für Android und iPhone werden deine Einträge nicht in die Google-Sicherung oder die iCloud-Sicherung übernommen. Beim Umzug auf ein neues Gerät können sie je nach Hersteller trotzdem mit übertragen werden. Wenn du sicher gehen willst, nutze die Sicherungsdatei unter „Sicherung erstellen“.'),
  },
  {
    title: tk('Rückmeldung per E-Mail'),
    text:
      tk('Über „Feedback geben“ und „Ich teste mit“ öffnet die App dein Mailprogramm mit einer vorbereiteten Nachricht. Gesendet wird nur, was du selbst abschickst – zusätzlich zu deinem Text stehen darin App-Version, Gerätetyp und Sprache. Ich nutze deine E-Mail-Adresse und Nachricht nur, um die Rückmeldung zu bearbeiten und dir zu antworten (Art. 6 Abs. 1 lit. f DSGVO), und lösche sie, sobald sie dafür nicht mehr gebraucht werden. Bitte schick keine Gesundheitsdaten mit, die du nicht teilen möchtest.'),
  },
  {
    title: tk('App-Stores (Google Play, Apple App Store)'),
    text:
      tk('Wenn du Gutgetan über Google Play oder den Apple App Store installierst, verarbeiten Google bzw. Apple dabei Daten nach ihren eigenen Datenschutzbestimmungen (z. B. dein Konto beim Store). Ich erhalte von dort nur zusammengefasste Statistiken wie Installationszahlen sowie – falls du dem auf deinem Handy zugestimmt hast – anonyme Absturzberichte. Deine Einträge in der App sind darin nicht enthalten.'),
  },
  {
    title: tk('Web-Version'),
    text:
      tk('Die Web-Version wird über GitHub Pages (GitHub, Inc., USA) bereitgestellt. Beim Aufruf verarbeitet GitHub technisch notwendige Zugriffsdaten wie die IP-Adresse. Deine Einträge bleiben im Speicher deines Browsers.'),
  },
  {
    title: tk('Anonyme Nutzungszählung (Web-Version)'),
    analytics: true,
    text:
      tk('Damit ich sehe, wie viele Menschen Gutgetan nutzen, zählt die Web-Version Aufrufe mit Pirsch Analytics. Anbieter ist die Emvi Software GmbH, Nickelstraße 1b, 33378 Rheda-Wiedenbrück; die Server stehen in Deutschland. Beim Öffnen der App werden übertragen: die aufgerufene Adresse, die Seite, von der du kommst, Browser, Betriebssystem, Bildschirmgröße, Sprache und das aus der IP-Adresse abgeleitete Land. Aus IP-Adresse, Browserkennung, Datum und einem geheimen Zufallswert bildet Pirsch eine nicht umkehrbare Kennung, um Mehrfachaufrufe am selben Tag zu erkennen; die IP-Adresse selbst wird nicht gespeichert. Es werden keine Cookies gesetzt und keine deiner Einträge, Gesundheitsdaten oder Eingaben übertragen. Rechtsgrundlage ist mein berechtigtes Interesse, das Angebot zu verbessern (Art. 6 Abs. 1 lit. f DSGVO); mit dem Anbieter besteht ein Vertrag zur Auftragsverarbeitung. Du kannst jederzeit widersprechen: Menü ☰ › „Anonyme Nutzungszählung“ ausschalten. Die Browser-Einstellung „Do Not Track“ wird ebenfalls beachtet. Die installierte App auf iPhone und Android zählt nicht.'),
  },
  {
    title: tk('Löschen'),
    text:
      tk('Mahlzeiten kannst du im Menü unter „Meine Daten“ löschen. Wenn du die App deinstallierst bzw. die Website-Daten im Browser löschst, werden alle Einträge vollständig entfernt.'),
  },
  {
    title: tk('Deine Rechte'),
    text:
      tk('Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung und Datenübertragbarkeit (Art. 15–20 DSGVO) sowie ein Beschwerderecht bei einer Datenschutz-Aufsichtsbehörde. Da deine Daten nur auf deinem Gerät liegen, hast du sie jederzeit selbst in der Hand – auch als Sicherungsdatei.'),
  },
];
