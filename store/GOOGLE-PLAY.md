# Gutgetan im Google Play Store veröffentlichen

Die Schritt-für-Schritt-Liste für die Play Console steht in `PLAY-CONSOLE-SCHRITTE.md`.
Diese Anleitung enthält alle Texte, Bilder und Antworten für die Google Play Console. Die Texte
kannst du direkt kopieren.

> **Hinweis:** Google ändert Formulare und Regeln von Zeit zu Zeit. Wenn etwas in der Play Console
> anders heißt oder aussieht, gilt das, was dort steht. Die Antworten unten sind Vorschläge nach
> bestem Wissen und keine Rechtsberatung. Prüfe sie, bevor du sie abschickst.

---

## 1. Reihenfolge auf einen Blick

1. **Expo-Konto und EXPO_TOKEN einrichten** (siehe `BUILD.md`, „Einmalig einrichten“).
2. **Test-App (APK) bauen** und auf einem eigenen Android-Handy ausprobieren. Bitte besonders prüfen:
   - Barcode-Scanner (Kamera)
   - Erinnerungen
   - Sicherung erstellen und einlesen
   - Wochenbericht teilen
   - Arztgespräch vorbereiten (PDF teilen)
   - Alle Daten löschen
3. **Google-Play-Entwicklerkonto** anlegen: <https://play.google.com/console>. Es kostet einmalig 25 US-Dollar,
   dazu kommt die Bestätigung deiner Identität.
4. **App anlegen** in der Play Console:
   - Name: „Gutgetan – Energiekompass“
   - Sprache: Deutsch
   - Typ: App
   - kostenlos
5. **Store-Eintrag** ausfüllen (Abschnitt 2) und **Grafiken** hochladen (Abschnitt 3).
6. **App-Inhalte** ausfüllen (Abschnitt 4).
7. **Store-Version (AAB) bauen:** GitHub → Actions → „App bauen (EAS)“, Plattform `android`, Profil `production`.
   Die fertige `.aab`-Datei bei expo.dev herunterladen.
8. **Geschlossenen Test** anlegen (Abschnitt 5), die AAB hochladen und die Testpersonen einladen.
9. Nach **mindestens 14 Tagen mit mindestens 12 Testpersonen**: Zugang zur Produktion beantragen und
   die App veröffentlichen.

---

## 2. Store-Eintrag (Hauptinformationen)

**App-Name** (max. 30 Zeichen):

```
Gutgetan – Energiekompass
```

**Kurzbeschreibung** (max. 80 Zeichen):

```
Essen, Energie & Befinden sanft festhalten – für Pacing im Alltag
```

**Vollständige Beschreibung** (max. 4000 Zeichen):

```
Gutgetan – Dein Energiekompass

Eine schlichte App für alle, die mit ihren Kräften haushalten möchten: Du hältst fest, was du isst und trinkst, wie es dir geht und wie viel Energie du hast. So erkennst du nach und nach, was dir guttut – und was dich Kraft kostet.

Entwickelt von einem zertifizierten Gesundheitscoach und Ernährungsberater. Gutgetan ist bewusst ruhig gestaltet: wenige Schritte, keine Pflichtfelder, kein Leistungsdruck.

WAS DU FESTHALTEN KANNST
• Kurz-Check-in: Wie geht es dir? Wie viel Energie hast du? – in wenigen Sekunden
• Befinden, Schlaf, Belastung (körperlich, geistig, emotional) und Beschwerden
• Crash / PEM (Verschlechterung nach Belastung) – an Crash-Tagen zeigt die App nur das Nötigste
• Besondere Tage, z. B. akut krank oder im Krankenhaus – damit niedrige Werte später richtig eingeordnet werden
• Mahlzeiten und Getränke im Tagebuch, mit Barcode-Scanner und eigenen Lebensmitteln
• Trinkmenge und eigene kleine Vorhaben
• „Was hat mir heute gutgetan?“ – gesammelt in deiner Schatzkiste
• Auf Wunsch: Schlafzeiten, Pausen und Abendroutine

ENERGIE IM EIGENEN RAHMEN
Deine 10 ist die volle Energie, die dir mit deiner Erkrankung im Moment zur Verfügung steht – nicht die Energie von früher. Das hilft beim Pacing, ohne ständigen Vergleich mit der Zeit vor der Erkrankung.

MUSTER ERKENNEN
• Verlauf über 14 oder 30 Tage: Energie, Belastung, Befinden, Schlaf und Crash-Tage auf einen Blick
• Übersicht der häufigsten Beschwerden
• Wöchentlicher Rückblick mit dem, was gut lief
• Arztgespräch vorbereiten: Überblick über 14, 30 oder 90 Tage mit deinen eigenen Fragen – als PDF zum Mitnehmen oder Ausdrucken
• Wochenbericht als Text zum Teilen

RUHIGER MODUS
Kalorienzahlen und Kalorienziele lassen sich komplett ausblenden – für alle, die vor allem Befinden, Energie und Pacing festhalten möchten oder sich von Zahlen unter Druck gesetzt fühlen.

DEINE DATEN BLEIBEN BEI DIR
• Kein Konto, keine Werbung, kein Tracking
• Alle Einträge bleiben auf deinem Handy
• Sicherung als Datei – zum Aufbewahren oder für ein neues Handy, mit sanfter Erinnerung
• Alle Daten jederzeit mit einem Tipp löschen

ANGENEHM ZU BEDIENEN
• Heller und dunkler Modus, einstellbare Schriftgröße
• Deutsch, Englisch, Ukrainisch und Russisch

WICHTIG
Gutgetan dient der Selbstbeobachtung. Die App stellt keine Diagnosen, gibt keine Therapieempfehlungen und ersetzt keine ärztliche oder ernährungstherapeutische Beratung.

Rückmeldungen sind herzlich willkommen – direkt in der App über „Feedback geben“.
```

**Weitere Angaben:**

| Feld | Eintrag |
|---|---|
| App-Kategorie | Gesundheit & Fitness |
| Tags (Vorschlag) | Gesundheit, Tagebuch, Ernährung, Wohlbefinden |
| E-Mail-Adresse | gesundmitmirko@gmx.de |
| Website (optional) | https://mirko22071975-stack.github.io/gutgetan/ |
| Telefon | leer lassen (optional) |
| Datenschutzerklärung | https://mirko22071975-stack.github.io/gutgetan/datenschutz.html |

---

## 3. Grafiken (alle im Ordner `store/`)

| Feld in der Play Console | Datei | Größe |
|---|---|---|
| App-Symbol | `play-icon-512.png` | 512 × 512 |
| Vorstellungsgrafik | `play-feature-graphic.png` | 1024 × 500 |
| Screenshots für Smartphones (2–8 Stück) | `play-screenshot-1.png` bis `play-screenshot-7.png` | 1080 × 1920 |

Die Screenshots zeigen **Beispieldaten**, keine echten Personen- oder Gesundheitsdaten.

---

## 4. App-Inhalte („Richtlinien und Programme“ → „App-Inhalte“)

### Datenschutzerklärung
`https://mirko22071975-stack.github.io/gutgetan/datenschutz.html`

Diese Seite wird bei jeder Veröffentlichung automatisch aus dem Text in der App erzeugt
(`scripts/privacy-page.js`). Änderungen also immer in `src/content/privacy.ts` vornehmen.

### Werbung
**Nein**, die App enthält keine Werbung.

### App-Zugriff
**Alle Funktionen sind ohne besondere Zugriffsrechte verfügbar.** Es gibt keine Anmeldung.

### Altersfreigabe (Fragebogen)
- Kategorie: **„Alle anderen App-Typen“**
- Alle Fragen zu Gewalt, Sexualität, Sprache, Drogen und Glücksspiel: **Nein**
- Können Nutzer miteinander kommunizieren oder Inhalte austauschen? **Nein**. Das Teilen des Wochenberichts
  läuft über die Teilen-Funktion des Handys und ist keine Kommunikation innerhalb der App.
- Wird der Standort geteilt? **Nein**
- Digitale Käufe? **Nein**

### Zielgruppe
- **18 Jahre und älter.** Die App verarbeitet Gesundheitsdaten und zeigt Kalorien. Damit gelten die
  strengeren Familien-Richtlinien nicht.
- Ist die App für Kinder attraktiv? **Nein**

### Datensicherheit
Gutgetan speichert alle Einträge **nur auf dem Gerät**. Nach Googles Definition gelten Daten, die das
Gerät nie verlassen, nicht als „erhoben“.

Vorschlag für die Antworten:
- **Erhebt oder teilt deine App erforderliche Nutzerdatentypen?** → **Nein**

Begründung, falls Google nachfragt:
- **Gesundheits-, Ernährungs- und Profildaten** werden nur lokal gespeichert, es gibt keinen Server.
- **Barcode-Suche:** Nur die Barcode-Nummer eines Produkts wird an die öffentliche Datenbank Open Food Facts
  geschickt, um Nährwerte abzurufen. Das ist eine Produktnummer und keine Angabe über die Person.
- **Wochenbericht, Arztgespräch-PDF, Sicherung und Feedback** gehen nur über die Teilen-Funktion bzw. das Mailprogramm des
  Handys, und nur, wenn die Person das selbst auslöst.
- **Absturzberichte** erfasst Google selbst (Android Vitals). Die App enthält kein eigenes Analyse- oder
  Absturz-SDK.

> Wenn du unsicher bist, lies in der Play Console die Hilfe zu „Datensicherheit“, besonders die Punkte
> „Daten, die auf dem Gerät verarbeitet werden“ und „vom Nutzer veranlasste Übertragungen“.

### Gesundheits-Apps (Erklärung)
Die App fällt unter Gesundheits-Apps. Vorschlag für die Kategorien:
- **Ernährung und Gewichtsmanagement** (Ernährungstagebuch, Kalorien)
- **Schlafmanagement** (Schlafqualität, Schlafzeiten)
- **Stressbewältigung, Entspannung, Achtsamkeit** (Befinden, Pausen, „Was hat mir gutgetan“)
- Eventuell **Verwaltung von Krankheiten und Beschwerden** (Pacing, PEM, Beschwerden). Wähle diese
  Kategorie nur, wenn Google sie für Symptom-Tagebücher verlangt.

Wichtig für die Prüfung:
- Gutgetan ist **kein Medizinprodukt**.
- Die App stellt **keine Diagnosen** und gibt **keine Behandlungsempfehlungen**.
- Ein Hinweis dazu steht in der App (Menü → „Gut zu wissen“) und in der Store-Beschreibung.

### Health Connect
In dieser ersten Version **nicht enthalten**. Die Gesundheits-Berechtigungen sind entfernt.
Wenn sie später wieder dazukommen sollen, braucht es bei Google eine eigene Erklärung
(siehe Hinweis in `src/health/index.android.ts`).

### Weitere Fragen
| Frage | Antwort |
|---|---|
| Behörden-App | Nein |
| Finanzfunktionen | Keine |
| Nachrichten-App | Nein |
| Kontolöschung | Nicht zutreffend, es gibt kein Konto |
| COVID-19-Kontaktverfolgung/Status-App | Nein. Die App ist ein allgemeines Tagebuch und erwähnt Long COVID nur als Anwendungsbeispiel. |

### Berechtigungen der Android-App
Die App fragt nur nach:
- **Kamera:** für den Barcode-Scanner, nur wenn man ihn öffnet
- **Benachrichtigungen:** für die Trink-, Pausen- und Abend-Erinnerungen und das Ende der Widget-Pause, nur wenn man sie einschaltet
- **Internet:** für die Barcode-Suche
- **Wecker und Erinnerungen:** damit die Pause im Widget pünktlich endet, nur wenn man es erlaubt

Ohne Nachfrage nutzt sie außerdem **Vibration** (Ende der Pause im Widget) und **Start nach Neustart**
(laufende Pause und Erinnerungen wieder einplanen).

Dateizugriff und „Über anderen Apps einblenden“ sind ausdrücklich gesperrt.

---

## 5. Geschlossener Test (Pflicht für neue private Konten)

1. Play Console → **Testen → Geschlossene Tests** → Track anlegen (z. B. „Testgruppe“).
2. **Tester:** eine E-Mail-Liste anlegen. Nötig sind die Adressen der Google-Konten, die die Testpersonen
   auf ihrem Android-Handy nutzen.
3. Die **AAB hochladen** und das Release zur Prüfung senden.
4. Den **Teilnahme-Link** an die Testpersonen schicken. Sie müssen über den Link zustimmen und die App
   aus dem Play Store installieren.
5. **Mindestens 12 Personen** müssen **14 Tage am Stück** dabei bleiben.
6. Danach: **Dashboard → „Zugriff auf Produktion beantragen“**. Google stellt dazu einige Fragen zum Test.

**Kurztext für die Einladung:**

> Hallo! Ich bringe meine App „Gutgetan“ in den Play Store. Dafür verlangt Google, dass mindestens
> 12 Personen die App 14 Tage lang testen. Magst du mitmachen? Du brauchst nur ein Android-Handy.
> Schick mir die E-Mail-Adresse deines Google-Kontos, dann bekommst du einen Link zum Installieren.
> Bitte lass die App die 14 Tage über installiert – ab und zu kurz öffnen reicht. Danke! Mirko

---

## 6. Spätere Updates

- Neue Store-Version: GitHub → Actions → „App bauen (EAS)“, Profil `production`. Die Versionsnummer
  steigt automatisch.
- Die AAB in der Play Console im gewünschten Track hochladen.
- Die Web-Version aktualisiert sich wie bisher automatisch bei jeder Änderung.
