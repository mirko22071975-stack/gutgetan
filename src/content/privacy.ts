/**
 * Datenschutzerklärung (Entwurf). Vor einer Veröffentlichung im App Store / Google Play
 * die Platzhalter in [eckigen Klammern] ergänzen und den Text rechtlich prüfen lassen.
 */
export const PRIVACY_UPDATED = 'Dezember 2026';

export const PRIVACY: { title: string; text: string }[] = [
  {
    title: 'Verantwortlich',
    text: '[Name und Anschrift der verantwortlichen Person bitte ergänzen]\nKontakt: [E-Mail-Adresse bitte ergänzen]',
  },
  {
    title: 'Das Wichtigste in Kürze',
    text:
      'Gutgetan speichert alles, was du einträgst, nur auf deinem Gerät. Es gibt kein Konto, keinen eigenen Server, ' +
      'keine Werbung und keine Analyse- oder Tracking-Dienste. Niemand außer dir sieht deine Einträge – ' +
      'es sei denn, du teilst sie selbst.',
  },
  {
    title: 'Welche Daten die App verarbeitet',
    text:
      'Angaben für das Tagesziel (Alter, Größe, Gewicht, Geschlecht, Aktivität), Mahlzeiten und Getränke, Trinkmenge, ' +
      'Befinden, Energie, Schlaf, Belastung, PEM, Beschwerden, Vorhaben, „Was hat mir gutgetan“ und Notizen. ' +
      'Viele davon sind Gesundheitsdaten und damit besonders schützenswert (Art. 9 DSGVO). Sie werden ausschließlich ' +
      'lokal auf deinem Gerät gespeichert, in der Web-Version im Speicher deines Browsers.',
  },
  {
    title: 'Barcode-Suche (Open Food Facts)',
    text:
      'Wenn du einen Barcode scannst oder eingibst, sendet die App nur diese Nummer an die frei zugängliche Datenbank ' +
      'Open Food Facts, um Nährwerte abzurufen. Dabei wird technisch bedingt deine IP-Adresse an deren Server übertragen. ' +
      'Weitere Angaben werden nicht übermittelt. Gefundene Produkte speichert die App auf deinem Gerät. ' +
      'Die Kamera wird nur für den Barcode genutzt; Bilder werden nicht gespeichert.',
  },
  {
    title: 'Apple Health / Health Connect',
    text:
      'Nur wenn du es einschaltest und zustimmst, liest die App Schritte, Puls, Ruhepuls und Schlafdauer – sie schreibt ' +
      'nichts zurück. Die Werte bleiben auf deinem Gerät. Du kannst die Verbindung jederzeit im Menü ausschalten ' +
      '(übernommene Werte werden dabei gelöscht) und den Zugriff in den Einstellungen deines Handys widerrufen.',
  },
  {
    title: 'Erinnerungen',
    text: 'Trink- und Abend-Erinnerungen plant dein Handy selbst. Es wird kein Push-Dienst und kein Server verwendet.',
  },
  {
    title: 'Teilen und Datensicherung',
    text:
      'Den Wochenbericht und die Sicherungsdatei erstellt die App nur, wenn du es auslöst. Wohin sie gehen, entscheidest du ' +
      '(z. B. Mail, Messenger, Cloud-Speicher). Dort gelten die Datenschutzbestimmungen des jeweiligen Anbieters.',
  },
  {
    title: 'Web-Version',
    text:
      'Die Web-Version wird über GitHub Pages (GitHub, Inc., USA) bereitgestellt. Beim Aufruf verarbeitet GitHub technisch ' +
      'notwendige Zugriffsdaten wie die IP-Adresse. Deine Einträge bleiben im Speicher deines Browsers.',
  },
  {
    title: 'Löschen',
    text:
      'Mahlzeiten kannst du im Menü unter „Meine Daten“ löschen. Wenn du die App deinstallierst bzw. die Website-Daten ' +
      'im Browser löschst, werden alle Einträge vollständig entfernt.',
  },
  {
    title: 'Deine Rechte',
    text:
      'Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung und Datenübertragbarkeit ' +
      '(Art. 15–20 DSGVO) sowie ein Beschwerderecht bei einer Datenschutz-Aufsichtsbehörde. Da deine Daten nur auf ' +
      'deinem Gerät liegen, hast du sie jederzeit selbst in der Hand – auch als Sicherungsdatei.',
  },
];
