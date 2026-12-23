@AGENTS.md

# Arbeitsweise (Karpathy-Leitlinien)

Diese Leitlinien gelten für jede Code-Änderung in diesem Projekt. Die ausführliche Fassung steht im
Skill `.claude/skills/karpathy-guidelines/SKILL.md` (Quelle: github.com/multica-ai/andrej-karpathy-skills, MIT).

Abwägung: Die Leitlinien setzen auf Sorgfalt statt Tempo. Bei trivialen Änderungen mit Augenmaß anwenden.

1. **Erst denken, dann coden.** Annahmen offen nennen. Bei mehreren Deutungen nachfragen statt still
   eine zu wählen. Einfachere Wege vorschlagen, auch wenn sie dem Wunsch widersprechen.
2. **Einfachheit zuerst.** Nur das bauen, was gewünscht ist. Keine Abstraktionen für Einmal-Code, keine
   ungefragte Konfigurierbarkeit, keine Fehlerbehandlung für unmögliche Fälle.
3. **Chirurgische Änderungen.** Nur anfassen, was nötig ist. Benachbarten Code, Kommentare und Formatierung
   nicht „verbessern“. Den vorhandenen Stil übernehmen. Toten Code nur erwähnen, nicht löschen. Was durch
   die eigene Änderung ungenutzt wird, entfernen. Jede geänderte Zeile muss auf den Wunsch zurückgehen.
4. **Zielgerichtet arbeiten.** Vorher festlegen, woran man sieht, dass es fertig ist, und es dann prüfen.
   Bei mehreren Schritten einen kurzen Plan: `1. Schritt → prüfen: …`.

# Projektregeln für Gutgetan

## Prüfen, bevor etwas als fertig gilt
Es gibt keine Test-Suite. Geprüft wird so:
- Typen: `npx tsc --noEmit -p .`
- Web-Build: `EXPO_OFFLINE=1 npx expo export -p web` und die betroffene Ansicht im Browser ansehen
  (z. B. mit Playwright), auch im dunklen Modus.
- Neue Texte: in `src/i18n/en.ts`, `uk.ts` und `ru.ts` übersetzen. Keiner darf fehlen.

## Veröffentlichen
- Ein Push auf `main` veröffentlicht die Web-App sofort (Workflow `web.yml`). Sichtbare Änderungen an
  Design oder Inhalt vorher mit dem Nutzer abstimmen.
- Store-Versionen (AAB/APK) baut der Workflow `eas-build.yml`. Nur auf Wunsch starten.
- Keine Pull Requests ohne ausdrücklichen Wunsch. Keine Geheimnisse ins Repository.

## Inhalt
- Sprache der App und der Antworten: Deutsch, wertschätzend, ohne Fachchinesisch.
- Die App dient der Selbstbeobachtung: keine Diagnosen, keine Heilversprechen, keine Therapieempfehlungen.
- Kein Bezug zu Kolping. Die persönliche Krankheitsgeschichte des Entwicklers gehört nicht in App- oder Store-Texte.
- Animationen sanft und kurz halten und „Bewegung reduzieren“ beachten.
- Alle Daten bleiben auf dem Gerät. Datenschutztext nur in `src/content/privacy.ts` ändern
  (daraus entsteht `datenschutz.html`).
- Health Connect bleibt bis nach der Store-Veröffentlichung ausgeschaltet.
- Store-Texte und Antworten für die Play Console: `store/GOOGLE-PLAY.md` und `store/PLAY-CONSOLE-SCHRITTE.md`.
