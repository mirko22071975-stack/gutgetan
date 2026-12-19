# 5. Installation, Konfiguration, Wartung und Veröffentlichung

> Keine Passwörter, Schlüssel oder Zugangsdaten in den Code oder ins Repository schreiben.
> Der **service_role**-Schlüssel gehört niemals in die App oder in `.env` der App.

> **Gewählte Betriebsform: eigener Server in Deutschland.** Die vollständige, getestete Anleitung dafür steht in
> [Kapitel 11](11-eigener-server.md). Die Abschnitte 5.1–5.3 beschreiben die Alternative Supabase Cloud und bleiben
> zur Information erhalten. Die übrigen Abschnitte (Gründerkonto, Sicherheits-Kopfzeilen, App-Stores) gelten für beide Varianten.

## 5.1 Supabase-Projekt anlegen (einmalig, nur Cloud-Variante)
1. Auf supabase.com ein Konto anlegen, am besten mit einer Community-Adresse statt einer privaten. 2FA für das Supabase-Konto aktivieren.
2. **New project** → Region **Central EU (Frankfurt)** → ein starkes Datenbankpasswort im Passwort-Manager speichern.
3. Unter *Settings → Legal* bzw. per Anfrage den **Auftragsverarbeitungsvertrag (DPA)** abschließen.

## 5.2 Datenbank einspielen
```bash
cd gemeinsam-stark
npx supabase login
npx supabase link --project-ref <projekt-ref>     # falls nötig vorher: npx supabase init
npx supabase db push                              # spielt supabase/migrations/* ein
```
Danach im Supabase-Dashboard unter **SQL Editor** den Inhalt von `supabase/seed.sql` ausführen.
Das legt die 46 Gruppen, Kategorien, Prüfregeln und Entwürfe der Rechtstexte an.

## 5.3 Authentifizierung konfigurieren (Dashboard → Authentication)
| Einstellung | Wert |
|---|---|
| URL Configuration → Site URL | Adresse der App, z. B. `https://app.gemeinsam-stark.de` |
| Redirect URLs | `https://app.gemeinsam-stark.de/**` (für die Entwicklung zusätzlich `http://localhost:5173/**`) |
| Email → Confirm email | **an** |
| Passwortregeln | Mindestlänge 10, „Leaked password protection“ **an** (falls im Tarif verfügbar) |
| Multi-Factor → TOTP | **an** |
| SMTP Settings | **eigener E-Mail-Dienst** (Pflicht für den Betrieb; der eingebaute Versand ist nur zum Testen und stark begrenzt) |
| Rate Limits | Standardwerte prüfen, Registrierungen pro Stunde ggf. senken |
| E-Mail-Vorlagen | auf Deutsch anpassen (Bestätigung, Anmeldelink, Passwort zurücksetzen) |
| Bot and Abuse Protection (CAPTCHA) | erst nach Entscheidung des Gründers (Kapitel 10) |

## 5.4 Gründer-Account einrichten
1. App öffnen, mit der E-Mail-Adresse des Gründers registrieren und die E-Mail bestätigen.
2. Im **SQL Editor** ausführen (nur einmal möglich, solange kein Gründer existiert):
   ```sql
   select private.ops_bootstrap_founder('adresse-des-gruenders@example.org');
   ```
3. In der App unter *Profil → Sicherheit* die **Zwei-Faktor-Anmeldung einrichten**. Ohne sie sind Verwaltungsfunktionen gesperrt.
4. Die Wiederherstellungscodes der Authenticator-App sicher aufbewahren. Empfehlung: einen zweiten vertrauenswürdigen Community-Admin ernennen.

**Notfall-Wiederherstellung** (Gründer-Zugang verloren): Nach dem Vier-Augen-Prinzip die Identität prüfen und im
SQL Editor `select private.ops_recover_founder('<uuid des neuen Gründer-Accounts>', 'Begründung …');` ausführen.
Der Vorgang wird als kritisches Sicherheitsereignis protokolliert.

## 5.5 Weitere Dienste
- **Geplante Ankündigungen:** *Database → Extensions → pg_cron* aktivieren, dann:
  ```sql
  select cron.schedule('geplante-ankuendigungen', '* * * * *', $$select private.ops_publish_due_announcements()$$);
  ```
- **Kontolöschung:** `npx supabase functions deploy konto-loeschen` und unter *Edge Functions → Secrets* `APP_ORIGIN` auf die App-Adresse setzen.
- **Echtzeit:** Die Migration nimmt `messages` und `message_reactions` in die Realtime-Publikation auf. Unter *Database → Publications* prüfen.

## 5.6 App bauen und veröffentlichen (PWA)
```bash
cp .env.example .env    # VITE_SUPABASE_URL und VITE_SUPABASE_ANON_KEY eintragen (anon = öffentlich)
npm ci
npm run build           # Ergebnis in dist/
```
`dist/` auf einen statischen Webhoster laden, bevorzugt mit Standort in der EU. Nötig:
- HTTPS
- alle unbekannten Pfade auf `index.html` umleiten (Single-Page-App)
- `sw.js` ohne langes Caching ausliefern

Empfohlene Sicherheits-Header:
```
Content-Security-Policy: default-src 'self'; connect-src 'self' https://<projekt-ref>.supabase.co wss://<projekt-ref>.supabase.co; img-src 'self' data: blob: https://<projekt-ref>.supabase.co; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'self'
Referrer-Policy: no-referrer
X-Content-Type-Options: nosniff
Permissions-Policy: camera=(), geolocation=(), microphone=(self)
Strict-Transport-Security: max-age=31536000
```

## 5.7 Später: App Stores (Capacitor)
```bash
npm i @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios
npx cap init "Gemeinsam Stark" de.gemeinsamstark.app --web-dir dist
npx cap add android && npx cap add ios
npm run build && npx cap sync
```
Benötigt werden ein Apple-Entwicklerkonto (99 USD pro Jahr, Mac oder Cloud-Build für iOS) und ein Google-Play-Konto
(25 USD einmalig). Apple verlangt für Community-Apps mit Nutzerinhalten Melde-, Blockier- und Moderationsfunktionen
(vorhanden), eine Kontolöschung in der App (vorhanden) und eine erreichbare Kontaktmöglichkeit.

## 5.8 Wartung
- **Backups:** Supabase Pro sichert täglich (7 Tage). Zusätzlich empfohlen ist eine **eigene, verschlüsselte** Wochensicherung:
  ```bash
  pg_dump "$DATENBANK_URL" -Fc -f gs-$(date +%F).dump
  age -r <öffentlicher-schlüssel> -o gs-$(date +%F).dump.age gs-$(date +%F).dump && rm gs-$(date +%F).dump
  ```
  Wiederherstellung: `pg_restore --no-owner -d <ziel-url> datei.dump`. Lokal getestet (TEST 22). Die Wiederherstellung **vierteljährlich proben**.
- **Updates:** monatlich `npm outdated` und `npm audit`, Dependabot auf GitHub aktivieren.
- **Neue Datenbankänderungen** immer als neue Datei in `supabase/migrations/` anlegen, nie alte Dateien ändern, und vorher `npm run test:db` ausführen.
- **Tests lokal:** PostgreSQL 15+ mit Port 54329 (oder `PGHOST`/`PGPORT` setzen), dann `npm run test:db`. Für `npm run test:ui` wird Playwright benötigt.
- **Sicherheitsvorfall:** betroffene Konten sperren, Sitzungen im Dashboard widerrufen, Schlüssel rotieren, `security_events` und `audit_log` sichern, Meldepflicht (72 Stunden) prüfen.
