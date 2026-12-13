# Gutgetan – Dein Energiekompass (Expo, iOS & Android)

Einfaches, werbefreies Ernährungs- und Befindenstagebuch. Alle Daten bleiben lokal auf dem Gerät.

## Funktionen
- **Tagebuch**: Frühstück, Mittag, Nachmittag, Abend und Snacks erfassen, zwischen Tagen blättern
- **Speisen & Getränke getrennt**, mit passenden Vorschlägen je Mahlzeit (z. B. bei Snacks Chips, Eis, Schokolade); Getränke zählen automatisch zur Trinkmenge
- **Lebensmittelsuche** mit über 100 gängigen Lebensmitteln und Getränken (Richtwerte pro 100 g) und Portionsvorschlägen
- **Eigene Lebensmittel** anlegen (Werte von der Packung), lange drücken zum Löschen
- **Schnelleintrag** nur mit kcal (für Gerichte ohne genaue Angaben)
- **Kalorien und Makronährstoffe** (Eiweiß, Kohlenhydrate, Fett) mit Anteil an der Energie
- **Barcode-Scanner**: Produkt über die Kamera oder per Nummer suchen (Daten: Open Food Facts). Gescannte Produkte werden gespeichert und beim nächsten Mal ohne Internet erkannt; unbekannte Produkte lassen sich mit den Packungswerten anlegen
- **Trinkmenge**: Schnellbuttons (+150/250/330/500 ml), Tagesziel im Profil einstellbar
- **Befinden (Check-in)**: Energie 0–10, Befinden, Schlafqualität, Belastung (körperlich/geistig/emotional), PEM ja/nein, Beschwerden, „Was hat mir heute gutgetan?“ und Notiz
- **Verlauf**: 14 Tage Energie & Belastung mit PEM-Markierung, Trinkmenge der Woche, Kalorien mit Zielmarke, Liste aller Tage
- **Willkommensseite** beim ersten Start mit App-Vorstellung und „Wer dahintersteht“ (Texte in `src/content/about.ts`), danach im Profil unter „Über Gutgetan“
- **Dunkelmodus**: folgt automatisch der Systemeinstellung, im Profil auch fest auf Hell oder Dunkel einstellbar
- **Wochenbericht teilen**: als Text über das Teilen-Menü (z. B. Mail, Messenger) – für Coaching- oder Arztgespräche
- **Profil**: Tagesziel nach Mifflin-St-Jeor (Grundumsatz × Aktivitätsfaktor), sanftes Reduzieren/Aufbauen (±300 kcal, nie unter dem Grundumsatz) oder ein eigenes, fachlich abgestimmtes Ziel

## Im Browser testen (ohne Installation)
https://mirko22071975-stack.github.io/kalorien-app-/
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
src/screens/ProfileScreen.tsx Profil & Ziel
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
