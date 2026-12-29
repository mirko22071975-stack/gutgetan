# Gutgetan – Dein Energiekompass (Expo, iOS & Android)

Einfaches, werbefreies Ernährungs- und Befindenstagebuch. Alle Daten bleiben lokal auf dem Gerät.

## Funktionen
- **Tagebuch**: Frühstück, Mittag, Nachmittag, Abend und Snacks erfassen, zwischen Tagen blättern
- **Speisen & Getränke getrennt**, mit passenden Vorschlägen je Mahlzeit (z. B. bei Snacks Chips, Eis, Schokolade); Getränke zählen automatisch zur Trinkmenge
- **Lebensmittelsuche** mit über 100 gängigen Lebensmitteln und Getränken (Richtwerte pro 100 g) und Portionsvorschlägen
- **Eigene Lebensmittel** anlegen (Werte von der Packung), lange drücken zum Löschen
- **Schnelleintrag** nur mit kcal (für Gerichte ohne genaue Angaben)
- **Schnell eintragen per Text oder Sprache**: z. B. „2 Scheiben Dinkelbrot mit Butter und Käse, ein Kaffee mit Milch“ – wird direkt auf dem Gerät erkannt (ohne KI, ohne Internet), mit Vorschau zum Prüfen. Diktieren über das Mikrofon der Handy-Tastatur. Erkennung in `src/quickParse.ts`, weitere Begriffe in `SYNONYMS`
- **Zuletzt gegessen & Favoriten**: mit einem Tipp erneut eintragen, Stern merkt einen Eintrag als Favorit
- **Meine Beobachtungen** (Befinden): wählbare Bausteine Schlafzeiten, bewusste Pausen (mit optionaler Pausen-Erinnerung), Abendroutine und Koffein-Hinweis (erkennt späten Kaffee/Tee/Cola automatisch aus dem Tagebuch, `src/sleep.ts`). Verlauf zeigt 7 Tage und vorsichtige Beobachtungen, der Wochenbericht enthält die Angaben
- **Menü ☰ auf Start**: Darstellung, Schriftgröße (normal/groß/sehr groß), Ruhiger Modus (blendet Kalorienzahlen und -ziele aus), Gesundheitsdaten, Erinnerungen
- **Sprachen**: Deutsch, Englisch, Ukrainisch, Russisch – Auswahl beim ersten Start und im Menü (startet mit der Gerätesprache). Deutsche Texte sind die Schlüssel (`t()` in `src/i18n/index.ts`), Übersetzungen in `src/i18n/en.ts`, `uk.ts`, `ru.ts`. Neue Texte immer mit `t("…")` (bzw. `tk()` für Konstanten) schreiben und in allen drei Dateien ergänzen; fehlt eine Übersetzung, erscheint der deutsche Text
- **Feedback geben** (Menü › Info): öffnet das Mailprogramm mit vorbereiteter Rückmeldung inkl. Version, Gerät und Sprache (`src/feedback.ts`)
- **Home-Bildschirm (Web)**: `public/` enthält Manifest, Icons und die HTML-Vorlage, damit die Web-Version als eigenes App-Fenster mit Icon startet
- **Anonyme Nutzungszählung (Web)**: Pirsch Analytics, ohne Cookies, nur das Öffnen der App. Aktiv, sobald in `src/analytics.ts` der `PIRSCH_CODE` eingetragen ist – dann erscheinen auch der Menü-Schalter und der Abschnitt in der Datenschutzerklärung. Die installierten Apps zählen nicht
- **Meine Daten**: Wochenbericht teilen, Sicherung als JSON-Datei erstellen und wieder einlesen (`src/backup.ts`) – z. B. für ein neues Handy
- **Datenschutzerklärung** in der App (`src/content/privacy.ts`) – vor Veröffentlichung im Store rechtlich prüfen lassen
- **Kalorien und Makronährstoffe** (Eiweiß, Kohlenhydrate, Fett) mit Anteil an der Energie
- **Barcode-Scanner**: Produkt über die Kamera oder per Nummer suchen (Daten: Open Food Facts). Gescannte Produkte werden gespeichert und beim nächsten Mal ohne Internet erkannt; unbekannte Produkte lassen sich mit den Packungswerten anlegen
- **Trinkmenge**: Schnellbuttons (+150/250/330/500 ml), Tagesziel unter Start einstellbar
- **Befinden (Check-in)**: Energie 0–10, Befinden, Schlafqualität, Belastung (körperlich/geistig/emotional), PEM ja/nein, Beschwerden, „Was hat mir heute gutgetan?“ und Notiz
- **Verlauf**: 14 Tage Energie & Belastung mit PEM-Markierung, Trinkmenge der Woche, Kalorien mit Zielmarke, Liste aller Tage
- **Willkommensseite** beim ersten Start mit App-Vorstellung und „Wer dahintersteht“ (Texte in `src/content/about.ts`), danach unter Start unter „Über Gutgetan“
- **Dunkelmodus**: folgt automatisch der Systemeinstellung, unter Start auch fest auf Hell oder Dunkel einstellbar
- **Wochenbericht teilen**: als Text über das Teilen-Menü (z. B. Mail, Messenger) – für Coaching- oder Arztgespräche
- **Start (Profil & Ziele)**: Kurz-Check-in, Wochenrückblick und Tagesziel nach Mifflin-St-Jeor (Grundumsatz × Aktivitätsfaktor), sanftes Reduzieren/Aufbauen (±300 kcal, nie unter dem Grundumsatz) oder ein eigenes, fachlich abgestimmtes Ziel

## Android-Widget

Startbildschirm-Widget mit Energie-Ampel, Trinken, Pause und Rückgängig – alles ohne die App zu öffnen. Android-Teil: `modules/gutgetan-widget` (Kotlin), App-Teil: `src/widget.ts`. Funktioniert nur in der selbst gebauten Android-App, nicht in Expo Go, auf dem iPhone oder im Browser.

- **Daten:** Das Widget legt jeden Tipp in einen eigenen Eingangskorb auf dem Gerät. Die App übernimmt ihn beim Öffnen genau einmal ins Tagesprotokoll (Glas = 250 ml, Gut/Mittel/Wenig = 8/5/2). Eine in der App eingetragene Energie wird nie überschrieben.
- **Pause:** Ein zweiter Tipp beendet sie vorzeitig. Am Ende vibriert das Handy; auf Wunsch kommt eine tonlose Mitteilung dazu, die viele Smartwatches anzeigen. Länge unter Menü › Erinnerungen › Widget. Pünktlich nur mit der Erlaubnis „Wecker und Erinnerungen“.
- **Später:** NFC-Sticker oder Bluetooth-Taster können die Aktionen in `WidgetAction.kt` direkt auslösen.
- **Tests:** `npx expo prebuild -p android`, dann im Ordner `android`: `./gradlew :gutgetan-widget:testDebugUnitTest`

## Dranbleiben – ohne Druck

Bewusst **ohne** Serien, Punkte oder Abzeichen, damit Crash-Tage keine Schuldgefühle auslösen:

- **Kurz-Check-in** oben im Tagebuch: Energie und Befinden in zehn Sekunden.
- **Schatzkiste:** alle Einträge „Was hat mir gutgetan?“ gesammelt. An schweren Tagen (Energie ≤ 3, Befinden schlecht oder PEM) zeigt die App einen davon.
- **Wochenrückblick:** zu Wochenbeginn im Tagebuch (schließbar) und im Verlauf.
- **Kleine Vorhaben:** bis zu drei selbst gewählte, abhakbar – kein Muss.
- **Abend-Check-in:** optionale Erinnerung; ein Tipp öffnet das Befinden.
- **Willkommen zurück:** nach mindestens drei Tagen Pause ein freundlicher Hinweis statt Vorwurf.

## Trink-Erinnerung

Unter Start › Trink-Erinnerung lassen sich sanfte Benachrichtigungen einschalten (Abstand 1–3 Stunden, Zeitfenster frei wählbar). Es sind **lokale** Benachrichtigungen: Das Handy plant sie selbst, es gibt keinen Server und keine Push-Dienste. Funktioniert auf iPhone und Android (auch in Expo Go), nicht in der Web-Version.

## Gesundheitsdaten (Apple Health / Health Connect)

Optional liest die App **nur lesend** Schritte, Puls (Ø, min, max), Ruhepuls und Schlafdauer der letzten 14 Tage:

- **iPhone:** Apple Health über `@kingstinct/react-native-healthkit`
- **Android:** Health Connect über `react-native-health-connect` (Android 8+, Health-Connect-App nötig)

Die Werte erscheinen im Befinden, im Verlauf („Schritte & Ruhepuls“) und im Wochenbericht. Verbinden und Trennen geht unter Start › Gesundheitsdaten.

**Wichtig:** Das funktioniert nur in einer selbst gebauten App (EAS-Build, siehe `BUILD.md`), **nicht** in Expo Go und nicht in der Web-Version. Dort zeigt die App einen Hinweis.

Vor einer Veröffentlichung nötig: eine Datenschutzerklärung (Apple und Google verlangen sie für Gesundheitsdaten). Für den Play Store muss außerdem die Health-Connect-Datenerklärung ausgefüllt werden.

## Im Browser testen (ohne Installation)
https://mirko22071975-stack.github.io/gutgetan/
Am iPhone in Safari öffnen → Teilen → „Zum Home-Bildschirm“. Die Web-Version wird bei jeder Änderung automatisch neu veröffentlicht.
Einmalig nötig: Settings → Pages → Source „GitHub Actions“.
Einschränkungen: Der Barcode-Scanner funktioniert dort nur per Zahleneingabe; die Daten liegen im Browser-Speicher.

## Starten
```bash
npm install
npx expo start
```
Dann den QR-Code mit der App **Expo Go** scannen (iPhone: mit der Kamera, Android: in Expo Go).
Die App verwendet nur Module, die in Expo Go enthalten sind (inkl. Kamera). Ein eigener Build ist zum Testen also nicht nötig.

## Als echte App bauen (App Store / Play Store)
Schritt-für-Schritt-Anleitung inkl. Build per GitHub Actions: siehe [BUILD.md](BUILD.md).

```bash
npx eas-cli@latest build --platform ios       # Apple-Entwicklerkonto nötig
npx eas-cli@latest build --platform android
```

## Projektstruktur
```
App.tsx                      Tab-Navigation
src/screens/TodayScreen.tsx  Tagebuch
src/screens/HistoryScreen.tsx Verlauf
src/screens/ProfileScreen.tsx Startseite: Kurz-Check-in, Profil & Ziele
src/components/AddFoodModal.tsx Suche, Menge, eigene Lebensmittel
src/screens/WellbeingScreen.tsx Befinden-Check-in
src/components/BarcodeScanner.tsx Kamera-Scanner
src/off.ts                   Open-Food-Facts-Abfrage
src/report.ts                Wochenbericht
src/data/foods.ts            Lebensmittel-Startliste (hier erweitern)
src/calc.ts                  Berechnungen
src/storage.ts               Lokale Speicherung (AsyncStorage)
```

## Hinweis
Die App dient der Selbstbeobachtung und ersetzt keine ärztliche oder ernährungstherapeutische Beratung.

## App-Symbol
Das Symbol wird mit `design/icon-generator.js` erzeugt (Playwright, rendert SVG → PNG in `assets/`). Vorschau: `design/icon-vorschau.png`.
