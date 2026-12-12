# Kalorien – Ernährungstagebuch (Expo, iOS & Android)

Einfache, werbefreie Kalorien-App. Alle Daten bleiben lokal auf dem Gerät.

## Funktionen
- **Tagebuch**: Mahlzeiten (Frühstück, Mittag, Abend, Snacks) erfassen, zwischen Tagen blättern
- **Lebensmittelsuche** mit ca. 35 gängigen Lebensmitteln (Richtwerte pro 100 g) und Portionsvorschlägen
- **Eigene Lebensmittel** anlegen (Werte von der Packung), lange drücken zum Löschen
- **Schnelleintrag** nur mit kcal (für Gerichte ohne genaue Angaben)
- **Kalorien und Makronährstoffe** (Eiweiß, Kohlenhydrate, Fett) mit Anteil an der Energie
- **Verlauf**: 7-Tage-Diagramm mit Zielmarke und Wochenschnitt, Liste aller Tage
- **Profil**: Tagesziel nach Mifflin-St-Jeor (Grundumsatz × Aktivitätsfaktor), sanftes Reduzieren/Aufbauen (±300 kcal, nie unter dem Grundumsatz) oder ein eigenes, fachlich abgestimmtes Ziel

## Starten
```bash
npm install
npx expo start
```
Dann den QR-Code mit der App **Expo Go** scannen (iPhone: mit der Kamera, Android: in Expo Go).
Die App verwendet nur Module, die in Expo Go enthalten sind. Ein eigener Build ist zum Testen also nicht nötig.

## Als echte App bauen (App Store / Play Store)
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
src/data/foods.ts            Lebensmittel-Startliste (hier erweitern)
src/calc.ts                  Berechnungen
src/storage.ts               Lokale Speicherung (AsyncStorage)
```

## Hinweis
Die App dient der Selbstbeobachtung und ersetzt keine ärztliche oder ernährungstherapeutische Beratung.
