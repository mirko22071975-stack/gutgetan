# Technische Machbarkeit, Freigaben, Wettbewerb und Lizenzen

Stand der Recherche: Dezember 2026, auf Basis öffentlich zugänglicher offizieller Dokumentationen. Plattformbedingungen ändern sich häufig – vor dem produktiven Betrieb und vor jeder App-Prüfung erneut abgleichen. Aussagen aus Drittquellen sind als solche gekennzeichnet.

## 1. Plattformen im Überblick

| Plattform | Offizieller Weg | Automatisch möglich? | Wichtige Hürden | Kosten API |
|---|---|---|---|---|
| YouTube (Videos, Shorts) | YouTube Data API v3, `videos.insert` (Resumable Upload) | Ja | Ungeprüfte Projekte: Uploads zwangsweise privat; Audit für öffentlich & mehr Kontingent; Tageskontingent | kostenlos (Kontingent) |
| Pinterest (Bild-/Video-Pins) | Pinterest API v5 `POST /v5/pins`, Video über `/v5/media` | Ja | Trial: Pins nur für Ersteller sichtbar; Standard-Zugang nach Demo-Video | kostenlos |
| Facebook (Seiten: Beiträge, Reels, Stories) | Graph API / Video API (`/{page-id}/videos`, `/{page-id}/video_reels`) | Ja, nur Seiten | App Review (`pages_manage_posts` …), Business-Verifizierung; Reels-Limit 30/24 h | kostenlos |
| Instagram (Beiträge, Reels, Karussells, Stories) | Instagram API mit Instagram-Login, Content Publishing (Container → `media_publish`) | Ja, nur professionelle Konten | App Review; Medien öffentlich per URL; 50 Beiträge/24 h | kostenlos |
| TikTok (Videos) | Content Posting API (Direct Post) | Ja, eingeschränkt | Ohne Audit nur privat, max. 5 Nutzer/24 h; vorgeschriebene UX | kostenlos |
| WhatsApp (Status) | **keine** Status-API | Nein | – | – |

Konsequenz für Phase 1: YouTube und Pinterest sind als Adapter implementiert (bis zum Audit mit eingeschränkter Sichtbarkeit), alle anderen Plattformen laufen über eine **einfache manuelle Übergabe** (Text kopieren, Medium herunterladen bzw. über die Teilen-Funktion übergeben, anschließend bestätigen). Die Oberfläche kennzeichnet das eindeutig.

Quellen (Auswahl):
- YouTube: https://developers.google.com/youtube/v3/docs/videos/insert · https://developers.google.com/youtube/v3/guides/quota_and_compliance_audits · https://developers.google.com/youtube/v3/determine_quota_cost
- Instagram: https://developers.facebook.com/docs/instagram-platform/content-publishing/
- Facebook Reels/Video: https://developers.facebook.com/docs/video-api/guides/reels-publishing · https://developers.facebook.com/docs/video-api/guides/publishing
- TikTok: https://developers.tiktok.com/doc/content-posting-api-get-started · https://developers.tiktok.com/doc/content-posting-api-reference-direct-post · https://developers.tiktok.com/doc/content-sharing-guidelines
- Pinterest: https://developers.pinterest.com/docs/key-concepts/access-tiers/
- WhatsApp (Status als nicht unterstützt geführt): https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users

Offen bzw. widersprüchlich in den Quellen: Kontingentkosten von `videos.insert` (Google-Seiten nennen unterschiedliche Werte), ob für Facebook-Videos zusätzlich `publish_video` nötig ist, und die genauen Reels-Spezifikationen über die API. Diese Regeln sind im Katalog `verified: false` und erzeugen höchstens „Gelb“.

## 2. PWA vs. native App – Teilen-Funktion

| Funktion | Android (Chrome, installierte PWA) | iOS/iPadOS (Safari, Home-Bildschirm) | Native App (später, z. B. Capacitor) |
|---|---|---|---|
| Installieren | ja | ja | ja (Store) |
| Als **Ziel** im Teilen-Menü (Web Share Target) | ja | **nein** (WebKit-Bug 194593 seit 2019 offen) | ja (Share Extension / Intent) |
| Inhalte **aus** der App teilen (Web Share API, z. B. an WhatsApp) | ja | ja | ja |
| Hintergrund-Upload bei geschlossener App | nein | nein | eingeschränkt möglich |

PostPilot verspricht daher das Teilen-Ziel nur für Android. Unter iOS wird der Schnellmodus über „Medien auswählen“ genutzt. Eine native Hülle (Capacitor) mit Share-Extension ist für Phase 3 vorgesehen; die Next.js-Serverarchitektur bleibt dabei unverändert (die native App ruft dieselben Routen auf).

Quellen: https://web.dev/articles/web-share · https://developer.chrome.com/docs/capabilities/web-apis/web-share-target · https://bugs.webkit.org/show_bug.cgi?id=194593

## 3. Wettbewerbsanalyse (öffentlich bekannte Schwerpunkte)

Die folgende Einordnung beruht auf den öffentlich beworbenen Schwerpunkten der Anbieter und ist bewusst allgemein gehalten. Funktionen und Preise vor einer Entscheidung auf den offiziellen Seiten prüfen. Es wurden keine Designs oder Inhalte übernommen.

| Anbieter | Schwerpunkt | Beobachtung / Lücke, die PostPilot adressiert |
|---|---|---|
| Buffer | einfache Planung für mehrere Kanäle, KI-Assistent | wenig fachliche Prüfung, kein projektbezogenes Gedächtnis |
| Hootsuite | Enterprise: Planung, Inbox, Social Listening | mächtig, aber komplex und teuer für Einzelpersonen |
| Later | visuelle Planung, Instagram-Fokus, Link-in-Bio | stark visuell, wenig für wissensbasierte Inhalte |
| Metricool | Planung plus ausführliche Analysen | Schwerpunkt Kennzahlen, weniger Texterstellung je Projekt |
| Publer | Planung, Massenplanung, Wiederverwendung | Fokus Planung, keine fachlichen Checks |
| Repurpose.io | automatische Weiterverteilung von Videos zwischen Plattformen | Automatisierung, aber kaum Text-/Qualitätsprüfung |
| Postiz | Open Source (AGPL-3.0), selbst hostbar, Planung, KI | siehe Lizenzabschnitt |
| OpusClip | KI-Zuschnitt langer Videos zu Kurzclips | anderes Kernproblem (Schnitt), ergänzbar statt Konkurrenz |
| Predis.ai | KI-generierte Beiträge und Grafiken | generiert viel, Gefahr unbelegter Aussagen |

Abgeleitete Alleinstellungsmerkmale für PostPilot One:
1. **Projektbezogenes Content-Gedächtnis** mit sichtbarer Herkunft jeder Information.
2. **Ehrlicher Content-Check** mit deutschem Fokus (Heilmittelwerbung, Werbekennzeichnung, Quellen) – mit Begründung und ohne Sicherheitsversprechen.
3. **Wissenschaftlicher Fachmodus** (Phase 2) für Gesundheits- und Wissenschaftskommunikation.
4. **Schnellmodus** mit einem einzigen, klaren Ablauf statt vieler Menüs.
5. **Keine Simulation**: Status nur mit echter Beitrags-ID oder ausdrücklicher Bestätigung.

## 4. Open-Source-Komponenten und Lizenzen

| Komponente | Lizenz | Einsatz | Bewertung |
|---|---|---|---|
| Next.js, React | MIT | Grundgerüst | unproblematisch, Lizenzhinweis beibehalten |
| Tailwind CSS | MIT | Styling | unproblematisch |
| node-postgres (`pg`) | MIT | DB-Treiber | unproblematisch |
| PGlite (`@electric-sql/pglite`) | Apache-2.0 / PostgreSQL-Lizenz | eingebettete DB (Entwicklung/Tests) | unproblematisch |
| Zod | MIT | Validierung | unproblematisch |
| Anthropic SDK | MIT | KI-Anbindung | unproblematisch (API-Nutzung kostenpflichtig) |
| Vitest | MIT | Tests | unproblematisch |
| FFmpeg | LGPL-2.1+ (je nach Build GPL) | Medienprüfung als **externes Programm** | Aufruf als separater Prozess; bei Weitergabe eines eigenen FFmpeg-Builds Lizenzpflichten beachten |
| **Postiz** | **AGPL-3.0** | **nicht verwendet** | Siehe unten |

**Postiz:** Die AGPL-3.0 verpflichtet bei Bereitstellung einer veränderten bzw. darauf aufbauenden Software über ein Netzwerk dazu, den vollständigen Quellcode dieser Software den Nutzern unter AGPL zur Verfügung zu stellen. Für ein späteres kommerzielles, nicht quelloffenes Angebot ist eine Code-Übernahme daher **nicht empfehlenswert**. Optionen: (a) Postiz nur als Inspirationsquelle für Abläufe nutzen (keine Code-Übernahme) – so umgesetzt; (b) Postiz unverändert als getrennten Dienst betreiben und nur über eine API ansprechen – die Abgrenzung ist juristisch nicht trivial; vor einer solchen Entscheidung anwaltlich prüfen lassen; (c) kommerzielle Lizenz beim Anbieter anfragen.
Quelle: https://github.com/gitroomhq/postiz-app (Lizenzabschnitt der README)

## 5. Fazit

Die Phase-1-Ziele sind mit offiziellen Mitteln umsetzbar. Die größten Abhängigkeiten liegen nicht in der Technik, sondern in den **Prüfprozessen der Plattformen** (Google-Audit, Meta App Review, TikTok-Audit, Pinterest Standard Access). Diese setzen eine öffentlich erreichbare Instanz mit Datenschutzerklärung und Impressum voraus – siehe [OFFENE-PUNKTE.md](OFFENE-PUNKTE.md).
