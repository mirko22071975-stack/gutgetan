# Designsystem

Eigenständiges Design – keine Übernahme fremder Oberflächen.

## Logo

Ein zentraler Punkt (der eine Inhalt, mit „Play“-Symbol) verteilt sich über fünf Linien auf fünf türkisfarbene Knoten (Plattformen). Hintergrund: Verlauf Dunkelblau → Petrol, abgerundetes Quadrat. Dateien: `public/icons/icon.svg`, React-Komponente `src/components/Logo.tsx`, PNGs via `npm run icons`.

## Farben

| Token | Hell | Dunkel | Verwendung |
|---|---|---|---|
| `navy` | #0b2545 | – | Markenfarbe, Verlauf |
| `petrol` | #0f4c5c | #5eead4 | Markenfarbe |
| `accent` (Türkis) | #0d9488 | #2dd4bf | Hauptschaltflächen, Links, Fokus |
| `bg` | #f2f7f8 | #061420 | Seitenhintergrund |
| `surface` | #ffffff | #0c2131 | Karten |
| `text` / `muted` | #0b1f2a / #46616c | #e5f2f5 / #9fbac4 | Text |
| `ok` / `warn` / `bad` | #15803d / #a16207 / #b91c1c | #4ade80 / #facc15 / #f87171 | Ampel |

Kontraste der Textfarben auf ihren Hintergründen sind auf WCAG AA ausgelegt (Akzent-Türkis wird hell dunkler, dunkel heller verwendet).

## Typografie & Formen

- Systemschrift (kein Laden externer Schriften → schnell, datenschutzfreundlich), Basisgröße 17 px, Zeilenhöhe 1,55.
- Karten: Radius 1,25 rem, feiner Rand, leichter Schatten.
- Schaltflächen: mindestens 48 px hoch (Touch), Radius 1 rem; Primär = Türkis.
- Symbole: eigene Linien-SVGs (`src/components/Icon.tsx`), immer mit Textbeschriftung.

## Navigation

- Desktop: Seitenleiste mit 8 Hauptbereichen + „Beiträge“.
- Mobil: untere Leiste mit Übersicht, Erstellen, Kalender, Projekte und „Mehr“; Schnellmodus-Schaltfläche immer oben sichtbar.

## Barrierearmut

- „Zum Inhalt springen“-Link, sichtbarer Fokusrahmen, `aria-current` in der Navigation.
- Ampelstatus nie nur über Farbe: immer Text („Grün/Gelb/Rot“) und Begründung.
- Formulare mit sichtbaren Beschriftungen; Statusmeldungen mit `role="status"`/`role="alert"`.
- `prefers-reduced-motion` schaltet Übergänge ab; keine unnötigen Animationen.
- Hell/Dunkel automatisch nach Gerät oder fest in den Einstellungen.
