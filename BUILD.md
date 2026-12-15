# App bauen mit Expo EAS

Der Build läuft in der Cloud von Expo. Du brauchst keinen Mac und kein Android Studio.

## Einmalig einrichten (ca. 5 Minuten, geht auch am Handy)

1. **Expo-Konto anlegen**: https://expo.dev/signup (kostenlos).
2. **Zugangsschlüssel erstellen**: auf expo.dev → Profilbild → *Account settings* → *Access tokens* →
   *Create token*. Name z. B. `github`. Den angezeigten Schlüssel kopieren (er wird nur einmal angezeigt).
3. **Schlüssel bei GitHub hinterlegen**: im Repository → *Settings* → *Secrets and variables* → *Actions* →
   *New repository secret*. Name: `EXPO_TOKEN`, Wert: der kopierte Schlüssel.

## Android-Test-App bauen (APK)

1. Im Repository → *Actions* → **App bauen (EAS)** → *Run workflow*.
2. Plattform `android`, Profil `preview` → *Run workflow*.
3. Der Build läuft dann bei Expo weiter (ca. 10–20 Minuten). Fortschritt und Download-Link:
   https://expo.dev → Projekt **gutgetan** → *Builds*.
4. Die APK auf dem Android-Handy öffnen und installieren (ggf. „Installation aus unbekannten Quellen“ erlauben).

Den Download-Link bzw. QR-Code kannst du auch an Teilnehmende weitergeben.

## Google Play Store (Store-Version)

1. Im Repository → *Actions* → **App bauen (EAS)** → *Run workflow*.
2. Plattform `android`, Profil `production` → *Run workflow*.
3. Die fertige `.aab`-Datei bei https://expo.dev → Projekt **gutgetan** → *Builds* herunterladen
   und in der Google Play Console hochladen.

Texte, Bilder und alle Antworten für die Play Console stehen in **`store/GOOGLE-PLAY.md`**.

Health Connect ist in der ersten Store-Version bewusst abgeschaltet (Hinweis in `src/health/index.android.ts`).

## iPhone

Für eine installierbare iPhone-App verlangt Apple ein **Apple-Developer-Konto** (99 € pro Jahr).
Die Apple-Zertifikate müssen beim ersten Mal **einmalig am Computer** eingerichtet werden
(Apple-Anmeldung mit Zwei-Faktor-Code):

```bash
npm install
npx eas-cli@latest login
npx eas-cli@latest build --platform ios --profile production
```

Danach können weitere iPhone-Builds auch über GitHub Actions gestartet werden (Plattform `ios`).
Zum Testen auf dem iPhone ohne Developer-Konto: **Expo Go** mit `npx expo start` (siehe README).

## Gesundheitsdaten testen

- **Android:** Health Connect ist derzeit abgeschaltet (siehe oben). Nach dem Wiedereinschalten: Preview-APK installieren; Health Connect muss auf dem Handy vorhanden sein (ab Android 14 eingebaut, sonst aus dem Play Store). Danach in der App unter Start › Gesundheitsdaten verbinden.
- **iPhone:** Braucht das kostenpflichtige Apple-Entwicklerkonto, weil HealthKit eine besondere Berechtigung (Entitlement) erfordert. In Expo Go geht es nicht.

## Profile

| Profil        | Zweck                                                        |
|---------------|--------------------------------------------------------------|
| `preview`     | Test-App zum direkten Installieren (Android: APK)            |
| `production`  | Für App Store / Google Play (Android: AAB, Versionsnummer steigt automatisch) |
| `development` | Entwickler-Build (nur für Programmierung nötig)              |

## Kosten

Der kostenlose Expo-Plan enthält eine begrenzte Zahl von Cloud-Builds pro Monat
(aktuelle Konditionen: https://expo.dev/pricing). Google Play kostet einmalig 25 US-$, der Apple App Store 99 € pro Jahr.
