# 2. Datenmodell

Relationales Modell in PostgreSQL. Vollständige Definition: `supabase/migrations/20261219000001_grundschema.sql`.
Jede Tabelle hat Row-Level Security (RLS), siehe Kapitel 3.

```
auth.users (Supabase) 1──1 profiles 1──1 user_settings
                              │
     ┌──────────┬─────────────┼───────────────┬───────────────┬───────────────┐
     │          │             │               │               │               │
admin_permissions  membership_applications  group_members  sanctions     consents
                    │   └── invites            │   │          appeals
                    │                          │   │
                    │       group_categories 1─n groups 1─n messages ─┬─ message_reactions
                    │                                  │      │       ├─ saved_messages
                    │                                  │      │       ├─ message_attachments (Phase 2)
                    │                                  │      │       └─ reports
                    │      announcements 1─n announcement_targets ─── (je Gruppe genau eine Nachricht)
                    │
moderation_cases (verweist auf Nachricht, Gruppe, Person, Meldung oder Antrag)
moderation_rules · security_events · audit_log · founder_transfers · community_settings · legal_documents · blocked_email_domains
```

## Tabellen

| Bereich (aus dem Auftrag) | Tabelle | Wesentliche Felder |
|---|---|---|
| Benutzerkonten | `auth.users` (Supabase) | E-Mail, Passwort-Hash (bcrypt, von Supabase), Bestätigung |
| Benutzerprofile | `profiles` | Anzeigename, Status, Community-Rolle, freiwillige Angaben samt Sichtbarkeitsschaltern. **Keine** Pflichtfelder für Klarname, Geburtsdatum, Telefon, Adresse oder Diagnose |
| Rollen | `profiles.community_role`, `group_members.role` | founder, community_admin, moderator, member, new_member bzw. member, moderator, group_admin je Gruppe |
| Berechtigungen | `admin_permissions` | 12 einzeln vergebbare Rechte, z. B. `members.approve`, `members.ban`, `announcements.publish` |
| Community-Einstellungen | `community_settings` | Registrierungsmodus, Grenzwerte für Spam-Schutz, 2FA-Pflicht, Jugendschutz-Freigabe, Regelversion |
| Gruppenkategorien / Gruppen | `group_categories`, `groups` | Name, Logo, Kurz- und Infotext, Regeln, Kategorie, Zugang, Status, Suchbarkeit, Mitgliederzahl sichtbar, Ankündigungsempfang, Jugendschutz, Platzhalter-Kennzeichen |
| Gruppenmitgliedschaften und Beitrittsanfragen | `group_members` | Status `pending` = Beitrittsanfrage, `active`, `left`, `removed`; eigene Benachrichtigung und Stummschaltung |
| Aufnahmeanfragen | `membership_applications` | Antworten auf die Aufnahmefragen, gewünschte Gruppen, Verdachtsmerkmale, Rückfrage und Antwort, Entscheidung |
| Nachrichten | `messages` | Text, Antwort auf, Status (veröffentlicht, zurückgehalten, entfernt), offiziell, angeheftet, Prüfpunktzahl und -gründe, Inhalts-Fingerabdruck, Suchindex |
| Anhänge | `message_attachments` | vorbereitet für Phase 2, sichtbar erst nach Virenscan |
| Reaktionen / Gespeicherte | `message_reactions`, `saved_messages` | |
| Ankündigungen / Ziele | `announcements`, `announcement_targets` | Zielauswahl als JSON, Primärschlüssel (Ankündigung, Gruppe) **verhindert Doppelungen** |
| Suchindex | `messages.search` (tsvector, deutsch) | wird automatisch aktualisiert, gelöschte Texte werden sofort leer |
| Einladungen | `invites` | nur **Hash** des Tokens, Ablaufdatum, Nutzungszahl, Widerruf |
| Einwilligungen | `consents` | Art, Version, Zeitpunkt, Widerruf |
| Meldungen / Moderationsfälle | `reports`, `moderation_cases` | Fälle enthalten nur Gründe, **keine Nachrichtentexte** |
| Sperren | `sanctions` | Verwarnung, Stummschaltung, Entfernung aus Gruppe, Community-Sperre; befristet; Aufhebung mit Begründung |
| Überprüfungsanträge | `appeals` | |
| Sicherheitsereignisse | `security_events` | ohne Nachrichtentexte und Passwörter |
| Administrationsprotokoll | `audit_log` | wer, was, wann |
| Gründerübertragung | `founder_transfers` | Wartezeit, abbrechbar |
| Rechtstexte | `legal_documents` | versioniert, als Entwurf gekennzeichnet |

**Noch nicht angelegt** (folgen mit der jeweiligen Phase): Wissensbibliothek und Dokumentenberechtigungen (Phase 2),
Kontakt- und Buddy-Anfragen, private Nachrichten, Veranstaltungen und Teilnahmen sowie Push-Abonnements (Phase 3).
Sie werden in eigenen Migrationen ergänzt.

## Datensparsamkeit
- Die E-Mail-Adresse liegt nur in `auth.users`. Sehen können sie nur die Person selbst und die Verwaltung mit dem Recht `members.approve`.
- Andere Mitglieder sehen über die Ansicht `member_profiles` nur Anzeigename und freigegebene Angaben. Das gilt nur, wenn sie eine aktive Gruppe teilen. Die Ankündigungsgruppe zählt dabei nicht.
- Suchanfragen werden nicht gespeichert.
- Statistiken im Dashboard sind ausschließlich Summen.
