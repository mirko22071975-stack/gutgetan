# API-Einrichtung je Plattform

Alle Anbindungen nutzen ausschließlich **offizielle APIs** mit OAuth 2.0. Zugangsdaten gehören nur in Umgebungsvariablen des Servers – nie in Git. Plattform-Token werden verschlüsselt in der Datenbank gespeichert und beim Trennen beim Anbieter widerrufen (sofern der Anbieter das anbietet).

> Vor der Einrichtung bitte fragen bzw. entscheiden: Für die Entwicklerkonten selbst fallen bei Google, Pinterest, Meta und TikTok keine Gebühren an. Die Prüfprozesse (App Review / Audit) verlangen aber u. a. eine öffentliche Datenschutzerklärung, ein Impressum und teils ein Demo-Video.

---

## YouTube (implementiert)

Offizielle Dokumentation: https://developers.google.com/youtube/v3/docs/videos/insert · https://developers.google.com/youtube/v3/guides/using_resumable_upload_protocol

1. https://console.cloud.google.com → neues Projekt (z. B. „PostPilot One“).
2. *APIs & Dienste → Bibliothek* → **YouTube Data API v3** aktivieren.
3. *OAuth-Zustimmungsbildschirm*: Typ „Extern“, App-Name, Support-E-Mail, Links zu Datenschutz/Impressum. Bereiche hinzufügen:
   - `https://www.googleapis.com/auth/youtube.upload`
   - `https://www.googleapis.com/auth/youtube.readonly`
   Solange die App im Status „Testen“ ist: eigene Google-Konten als **Testnutzer** eintragen.
4. *Anmeldedaten → OAuth-Client-ID* → „Webanwendung“. Autorisierte Weiterleitungs-URI: `{APP_URL}/api/oauth/youtube/callback`
5. `GOOGLE_CLIENT_ID` und `GOOGLE_CLIENT_SECRET` setzen, Server neu starten.
6. In PostPilot: *Einstellungen → Plattformen → YouTube → Verbinden*.

**Einschränkungen (Stand 12/2026, bitte prüfen):**
- Uploads aus **nicht geprüften API-Projekten**, die nach dem 28.07.2020 erstellt wurden, werden von YouTube **zwangsweise auf „privat“** gesetzt. Öffentliche Uploads erst nach dem *YouTube API Services – Audit and Quota Extension*.
- Tägliches Kontingent ist begrenzt; die Kosten pro `videos.insert` werden in Google-Quellen unterschiedlich angegeben → in der Cloud Console unter *Kontingente* prüfen.
- Pflichtangabe „Speziell für Kinder?“ fragt PostPilot vor jedem Upload ab.
- Sensible Bereiche (`youtube.upload`) können für die Veröffentlichung der App eine Google-Verifizierung erfordern.

## Pinterest (implementiert: Bild-Pins)

Offizielle Dokumentation: https://developers.pinterest.com/docs/api/v5/

1. https://developers.pinterest.com → *My apps → Connect app* (Business-Konto erforderlich).
2. Weiterleitungs-URI eintragen: `{APP_URL}/api/oauth/pinterest/callback`
3. Bereiche: `boards:read`, `pins:read`, `pins:write`, `user_accounts:read`.
4. `PINTEREST_CLIENT_ID` (App ID) und `PINTEREST_CLIENT_SECRET` setzen.
5. In PostPilot verbinden und eine Standard-Pinnwand wählen.

**Einschränkungen:** Im **Trial-Zugang** sind erstellte Pins nur für dich sichtbar und Aufrufe sind begrenzt. Für **Standard-Zugang** verlangt Pinterest u. a. ein Demo-Video des OAuth-Ablaufs und der Pin-Erstellung. Video-Pins (Upload über `/v5/media`) sind für Phase 2 geplant.

## Facebook-Seiten & Instagram (geplant, Phase 2 – derzeit manuelle Übergabe)

Offizielle Dokumentation: https://developers.facebook.com/docs/instagram-platform/content-publishing/ · https://developers.facebook.com/docs/video-api/guides/reels-publishing

Voraussetzungen, die du vorbereiten kannst:
- Meta-Entwicklerkonto und App (Typ „Business“), verifiziertes Unternehmen (Business-Verifizierung) für den Live-Betrieb.
- **Facebook**: eine Facebook-*Seite* (keine Veröffentlichung in private Profile per API). Berechtigungen `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`; App Review mit Screencast. Reels: max. 30 API-Reels je 24 h pro Seite.
- **Instagram**: professionelles Konto (Business oder Creator). „Instagram API mit Instagram-Login“: `instagram_business_basic`, `instagram_business_content_publish`. Medien müssen beim Veröffentlichen **öffentlich per URL** erreichbar sein (oder Resumable Upload) – dafür braucht PostPilot signierte, kurzlebige Medien-Links (Phase 2). Limit: 50 API-Beiträge je 24 h.

## TikTok (geplant – derzeit manuelle Übergabe)

Offizielle Dokumentation: https://developers.tiktok.com/doc/content-posting-api-get-started

- Entwickler-App mit Produkt *Content Posting API*, Scope `video.publish`, App-Review.
- **Ohne bestandenes Audit**: alle per API geposteten Videos sind **privat**, max. 5 Nutzer je 24 h, Konten müssen beim Posten privat sein.
- TikTok schreibt eine eigene Oberfläche vor (Creator-Infos abfragen, Sichtbarkeit wählen lassen, Einwilligungserklärungen anzeigen). Diese wird mit dem Adapter umgesetzt; bis dahin manuelle Übergabe.

## WhatsApp (manuelle Übergabe)

Für das Setzen eines WhatsApp-Status gibt es keine offizielle Veröffentlichungs-API; die WhatsApp Business Platform führt Status-Funktionen als nicht unterstützt. PostPilot bereitet Text und Medien vor und nutzt die **Teilen-Funktion des Geräts** (Web Share API). Den Status setzt du in WhatsApp selbst und bestätigst anschließend in PostPilot.

## Anthropic (Claude) – optionale KI

Offizielle Dokumentation: https://platform.claude.com/docs

1. Konto in der Claude Console anlegen, Zahlungsmittel hinterlegen, **API-Schlüssel** erstellen. Ausgabenlimit setzen!
2. Server-Variablen: `AI_PROVIDER=anthropic`, `ANTHROPIC_API_KEY=…`, optional `ANTHROPIC_MODEL` (Standard `claude-opus-5-5`; günstiger z. B. `claude-haiku-5-5`, Qualität vorher testen).
3. Jede Person muss in PostPilot der KI-Verarbeitung zustimmen. Ohne Zustimmung oder ohne Schlüssel nutzt PostPilot die Vorlage ohne KI.

Die Anbindung nutzt strukturierte Ausgaben (JSON-Schema) und eine serverseitige Ersatzmodell-Funktion bei Ablehnungen. Weitere Anbieter können über das Interface `TextGenerator` (`src/lib/ai/types.ts`) ergänzt werden.

## Später: LinkedIn, Threads, Bluesky, Telegram, Snapchat

Im Katalog als „geplant“ geführt und in der Oberfläche als „noch nicht angeschlossen“ gekennzeichnet. Jede Plattform erhält einen eigenen Adapter in `src/lib/publish/` (Interface `PublishAdapter`) und – falls OAuth – einen `OAuthProvider`.
