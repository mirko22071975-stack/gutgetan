-- =====================================================================
-- Gemeinsam Stark – Startdaten
-- Alle Gruppentexte sind PLATZHALTER (texts_are_placeholders = true),
-- bis der Gründer die Originaltexte bereitstellt. Gruppen, Kategorien,
-- Regeln und Texte sind danach vollständig in der App bearbeitbar.
-- Enthält KEINE Personen- oder Gesundheitsdaten.
-- =====================================================================

insert into public.group_categories (code, name, description, is_regional, sort) values
  ('A', 'Community und Austausch',             'Vorläufige Kategoriebeschreibung – bitte ergänzen.', false, 10),
  ('B', 'Gesundheit und Erkrankungen',         'Vorläufige Kategoriebeschreibung – bitte ergänzen.', false, 20),
  ('C', 'Soziales, Behörden und Beruf',        'Vorläufige Kategoriebeschreibung – bitte ergänzen.', false, 30),
  ('D', 'Wohlbefinden und Lebensqualität',     'Vorläufige Kategoriebeschreibung – bitte ergänzen.', false, 40),
  ('E', 'Besondere Gruppen',                   'Vorläufige Kategoriebeschreibung – bitte ergänzen.', false, 50),
  ('F', 'Regionale Vernetzung',                'Vorläufige Kategoriebeschreibung – bitte ergänzen.', true,  60)
on conflict (code) do nothing;

with g(code, sort, name, bundesland) as (values
  ('A', 1,  'Ankündigungen', null),
  ('A', 2,  'Gemeinsam Stark', null),
  ('A', 3,  'Vorstellungsrunde', null),
  ('A', 4,  'Plauderecke', null),
  ('A', 5,  'Frage-Antwort', null),
  ('A', 6,  'Buddy-Suche', null),
  ('A', 7,  'Angehörige', null),
  ('A', 8,  'Austausch SHG', null),
  ('B', 9,  'Myalgische Enzephalomyelitis – ME/CFS', null),
  ('B', 10, 'Rehakliniken', null),
  ('B', 11, 'Therapie', null),
  ('B', 12, 'Frauengesundheit', null),
  ('B', 13, 'ADHS & ME/CFS – Long Covid', null),
  ('B', 14, 'Pacing', null),
  ('B', 15, 'POTS und Kreislauf Talk', null),
  ('B', 16, 'Diagnostik', null),
  ('B', 17, 'Supplements, Natur und Alternativen', null),
  ('B', 18, 'Besser essen – besser leben!', null),
  ('C', 19, 'Pflegegrad', null),
  ('C', 20, 'Rentenversicherung', null),
  ('C', 21, 'Behördenaustausch', null),
  ('C', 22, 'Berufsgenossenschaft', null),
  ('C', 23, 'Zurück in Beruf und Alltag', null),
  ('C', 24, 'Dienst & Gesundheit – Austausch für Soldaten', null),
  ('D', 25, 'Psychische Begleitung', null),
  ('D', 26, 'Mentaltraining und Ziele/Reflexion', null),
  ('D', 27, 'Meditationen', null),
  ('D', 28, 'Fit im Kopf', null),
  ('D', 29, 'Beziehung und Partnerschaft', null),
  ('D', 30, 'Kreati Vität', null),
  ('D', 31, 'Ausflug-Urlaubtipps', null),
  ('E', 32, 'NextGen Warriors – für junge Betroffene', null),
  ('E', 33, 'Austausch U18', null),
  ('E', 34, 'Vereinsmitglieder Spezial', null),
  ('F', 35, 'Gemeinsam Stark NRW', 'Nordrhein-Westfalen'),
  ('F', 36, 'NRW Vernetzung', 'Nordrhein-Westfalen'),
  ('F', 37, 'Gemeinsam Stark Niedersachsen', 'Niedersachsen'),
  ('F', 38, 'Gemeinsam Stark Thüringen', 'Thüringen'),
  ('F', 39, 'Gemeinsam Stark Brandenburg', 'Brandenburg'),
  ('F', 40, 'Gemeinsam Stark Bremen', 'Bremen'),
  ('F', 41, 'Gemeinsam Stark Hamburg', 'Hamburg'),
  ('F', 42, 'Gemeinsam Stark Berlin', 'Berlin'),
  ('F', 43, 'Gemeinsam Stark Baden-Württemberg', 'Baden-Württemberg'),
  ('F', 44, 'Gemeinsam Stark Schleswig-Holstein', 'Schleswig-Holstein'),
  ('F', 45, 'Gemeinsam Stark Rheinland-Pfalz', 'Rheinland-Pfalz'),
  ('F', 46, 'Gemeinsam Stark Hessen', 'Hessen')
)
insert into public.groups (category_id, sort, name, bundesland, short_description, info_text, rules,
                           texts_are_placeholders)
select c.id, g.sort, g.name, g.bundesland,
       '[Platzhalter] Kurzbeschreibung folgt – wird vom Gründer bereitgestellt.',
       '[Platzhalter] Ausführlicher Infotext folgt – wird vom Gründer bereitgestellt.',
       '[Platzhalter] Es gelten die allgemeinen Community-Regeln. Gruppenspezifische Regeln folgen.',
       true
  from g join public.group_categories c on c.code = g.code
on conflict (name) do nothing;

-- Sonderfälle
update public.groups set is_announcement_channel = true, posting = 'admins', auto_join = true
 where name = 'Ankündigungen';
update public.groups set auto_join = true where name in ('Gemeinsam Stark', 'Vorstellungsrunde');

-- „Vereinsmitglieder Spezial“: archiviert, bis der Gründer entscheidet
update public.groups set status = 'archived', access = 'invite_only', announcement_receive = 'explicit',
       searchable = false
 where name = 'Vereinsmitglieder Spezial';

-- „Austausch U18“: geschlossen bis Jugendschutzkonzept freigegeben (Trigger erzwingt dies)
update public.groups set is_youth_protected = true, status = 'closed'
 where name = 'Austausch U18';

-- ---------------------------------------------------------------------
-- Moderationsregeln (Startwerte – in der Sicherheitszentrale anpassbar)
-- Gewichte: ab 30 Punkte menschliche Sichtung, ab 60 Punkte zurückhalten.
-- Gespräche über Medikamente, Therapien und Nahrungsergänzung lösen
-- bewusst KEINE Regel aus.
-- ---------------------------------------------------------------------
insert into public.moderation_rules (category, pattern, weight, description) values
 ('aktienwerbung', '(aktientipp|kursziel|kursexplosion|börsenbrief|penny ?stocks?|trading[- ]?(signale?|gruppe)|kaufempfehlung)', 30, 'Typische Begriffe aus Aktien-Spam'),
 ('renditeversprechen', '([0-9]{2,4} ?% ?(rendite|gewinn|profit))|(garantierte?n? (gewinne?|rendite|einnahmen))|(passives? einkommen)|(geld verdoppeln)|(täglich [0-9]+ ?(€|euro))', 40, 'Unrealistische Gewinn- oder Renditeversprechen'),
 ('kryptowerbung', '(bitcoin|krypto|crypto|ethereum|usdt|binance|airdrop|nft|wallet|altcoin)', 20, 'Kryptowährungen (allein nur Sichtung)'),
 ('kontakt_ausserhalb', '(schreib(t|en sie)? mir (privat|eine pn|per whatsapp|auf telegram))|(wa\.me/)|(t\.me/)|(kontaktier(en sie|e|t) (mich|meinen (mentor|assistenten)))|(meinem assistenten)', 30, 'Versuch, Personen in private Kanäle zu locken'),
 ('schneeballsystem', '(schneeball|network ?marketing|mlm|empfehlungsprovision|dein eigener chef|team aufbauen und verdienen)', 30, 'Strukturvertrieb / Schneeballsysteme'),
 ('phishing', '((passwort|pin|tan|zugangsdaten)[^.]{0,40}(bestätig|eingeben|senden|mitteilen))|(konto (wird|wurde) gesperrt)|(verifizier(e|en sie) (ihr|dein) konto)', 50, 'Abfrage von Zugangsdaten'),
 ('kurzlink', '(bit\.ly|tinyurl|goo\.gl|cutt\.ly|is\.gd|rb\.gy|shorturl|t\.co/)', 30, 'Verkürzte Links verschleiern das Ziel'),
 ('produktwerbung', '(jetzt bestellen|rabattcode|gutscheincode|nur heute|sonderangebot|link in (der )?bio|preis per (pn|dm))', 25, 'Unerwünschte Produktwerbung'),
 ('vorkasse_zahlung', '(vorkasse|western union|moneygram|geschenkkarten?|paysafecard|überweis(e|en sie) (mir|vorab))', 25, 'Typische Zahlungswege bei Betrug'),
 ('heilversprechen', '((100|hundert) ?% ?(heilung|geheilt|wirksam))|(garantiert (geheilt|heilung|gesund|beschwerdefrei))|(heilt (long ?covid|me/?cfs|krebs|post ?vac)[^.]{0,20}(sicher|garantiert|komplett|vollständig))|(wundermittel)', 35, 'Irreführende Heilversprechen (Sichtung durch Menschen)'),
 ('beleidigung', '(\m(idiot|arschloch|wichser|hurensohn|missgeburt|spast|fotze|bastard)\M)', 35, 'Beleidigungen'),
 ('bedrohung', '(ich (bring|mach) dich (um|kalt|fertig))|(du wirst es bereuen)|(ich weiß,? wo du wohnst)|(ich finde dich)', 65, 'Bedrohungen'),
 ('persoenliche_daten', '((\+49|0049)[ 0-9/-]{8,})|(\mde[0-9]{2} ?([0-9]{4} ?){4}[0-9]{2})', 20, 'Telefonnummern oder IBAN im Beitrag')
;

-- Beispielhafte Wegwerf-E-Mail-Domains (erweiterbar)
insert into public.blocked_email_domains (domain) values
  ('mailinator.com'), ('guerrillamail.com'), ('10minutemail.com'), ('trashmail.com'),
  ('yopmail.com'), ('tempmail.com'), ('temp-mail.org'), ('wegwerfmail.de'), ('sharklasers.com')
on conflict do nothing;

-- ---------------------------------------------------------------------
-- Rechtliche Texte: ausschließlich Entwürfe – vor dem Start prüfen lassen
-- ---------------------------------------------------------------------
insert into public.legal_documents (key, title, body) values
 ('impressum', 'Impressum',
  'ENTWURF – NOCH NICHT GÜLTIG. Die rechtlich verantwortliche Betreiberstruktur (Person, Verein o. Ä.), Anschrift und Kontaktdaten müssen vor dem öffentlichen Start vom Gründer festgelegt und hier eingetragen werden.'),
 ('datenschutz', 'Datenschutzerklärung',
  'ENTWURF – PRÜFBEDÜRFTIG. Diese App verarbeitet möglicherweise Gesundheitsdaten (Art. 9 DSGVO). Verantwortliche Stelle, Rechtsgrundlagen, Auftragsverarbeiter (z. B. Hosting in der EU), Speicherdauer, Betroffenenrechte und Beschwerderecht werden vor dem Start ergänzt und rechtlich geprüft.'),
 ('nutzungsbedingungen', 'Nutzungsbedingungen', 'ENTWURF – PRÜFBEDÜRFTIG. Wird vor dem Start ergänzt.'),
 ('community_regeln', 'Community-Regeln',
  E'ENTWURF – vom Gründer zu bestätigen.\n\n1. Wir gehen respektvoll miteinander um.\n2. Wir unterstützen uns gegenseitig.\n3. Keine Beleidigungen, keine Diskriminierung, keine Belästigung.\n4. Keine unerwünschte Werbung – insbesondere keine Aktien- oder Kryptowährungswerbung.\n5. Keine betrügerischen Angebote und keine unzulässigen Heilversprechen.\n6. Erfahrungen zu Medikamenten, Therapien und Nahrungsergänzung sind willkommen – als persönliche Erfahrung, nicht als Verkaufsangebot.\n7. Gib keine Gesundheitsdaten anderer Personen weiter.\n8. Teile fremde Beiträge nicht ohne Erlaubnis außerhalb der Gruppe.\n9. Schütze deine eigene Privatsphäre: Telefonnummern und Adressen gehören nicht in Gruppen.\n10. Der Austausch ersetzt keine ärztliche Beratung.\n\nModerationsentscheidungen kannst du überprüfen lassen.'),
 ('moderationsrichtlinien', 'Moderationsrichtlinien', 'ENTWURF – wird gemeinsam mit dem Moderationsteam erarbeitet. Grundsätze: nachvollziehbar, verhältnismäßig, keine dauerhafte Sperre allein aufgrund automatischer Bewertung.'),
 ('jugendschutz', 'Jugendschutz', 'ENTWURF – Angebote für Minderjährige bleiben geschlossen, bis ein geprüftes Jugendschutzkonzept vorliegt.'),
 ('kontakt', 'Kontakt', 'ENTWURF – Kontaktmöglichkeit wird vom Gründer festgelegt.')
on conflict (key) do nothing;

-- Mitgelieferte Gruppenbilder (wie Migration 20261230000008, für Neuinstallationen)
update public.groups g set logo_path = v.pfad, updated_at = now()
from (values
  ('Rentenversicherung',                    'app:gruppenbilder/rentenversicherung.webp'),
  ('Myalgische Enzephalomyelitis – ME/CFS', 'app:gruppenbilder/me-cfs.webp'),
  ('Frauengesundheit',                      'app:gruppenbilder/frauengesundheit.webp'),
  ('Gemeinsam Stark Thüringen',             'app:gruppenbilder/thueringen.webp'),
  ('Psychische Begleitung',                 'app:gruppenbilder/psychische-begleitung.webp')
) as v(name, pfad)
where g.name = v.name and g.logo_path is null;
