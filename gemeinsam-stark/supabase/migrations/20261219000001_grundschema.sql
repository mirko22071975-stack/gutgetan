-- =====================================================================
-- Gemeinsam Stark – Grundschema (Phase 1)
-- Zielplattform: Supabase (PostgreSQL 15+), Region EU (Frankfurt)
-- Alle Tabellen haben Row-Level Security. Schreibende Zugriffe auf
-- sensible Tabellen erfolgen ausschließlich über geprüfte Funktionen
-- (siehe 20261219000002_funktionen.sql).
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- Aufzählungstypen
-- ---------------------------------------------------------------------
create type public.account_status as enum
  ('pending', 'needs_info', 'approved', 'rejected', 'suspicious', 'banned');
create type public.community_role as enum
  ('founder', 'community_admin', 'moderator', 'member', 'new_member');
create type public.group_access as enum ('open', 'approval', 'invite_only');
create type public.group_status as enum ('active', 'archived', 'closed');
create type public.group_member_role as enum ('member', 'moderator', 'group_admin');
create type public.membership_status as enum ('active', 'pending', 'left', 'removed', 'rejected');
create type public.message_status as enum ('published', 'held', 'removed');
create type public.message_kind as enum ('text', 'announcement', 'system');
create type public.case_status as enum ('open', 'in_progress', 'resolved', 'dismissed');
create type public.sanction_type as enum ('warning', 'mute', 'group_removal', 'community_ban');
create type public.announcement_status as enum ('draft', 'scheduled', 'published', 'withdrawn');

-- ---------------------------------------------------------------------
-- Community-Einstellungen (genau eine Zeile)
-- ---------------------------------------------------------------------
create table public.community_settings (
  id                     boolean primary key default true check (id),
  community_name         text not null default 'Gemeinsam Stark',
  tagline                text not null default 'Dein Netzwerk. Dein Wissen. Deine Gemeinschaft.',
  registration_mode      text not null default 'open_with_approval'
                         check (registration_mode in ('open_with_approval', 'invite_only')),
  new_member_days        int  not null default 14 check (new_member_days between 0 and 365),
  rate_per_minute        int  not null default 8  check (rate_per_minute > 0),
  rate_per_minute_new    int  not null default 3  check (rate_per_minute_new > 0),
  rate_per_hour          int  not null default 80 check (rate_per_hour > 0),
  hold_threshold         int  not null default 60,
  review_threshold       int  not null default 30,
  duplicate_group_limit  int  not null default 3  check (duplicate_group_limit >= 2),
  signup_burst_limit     int  not null default 20 check (signup_burst_limit > 0),
  require_admin_mfa      boolean not null default true,
  founder_transfer_delay_hours int not null default 72,
  youth_protection_concept_approved boolean not null default false,
  rules_version          int  not null default 1,
  updated_at             timestamptz not null default now()
);
insert into public.community_settings default values;

-- Rechtliche Texte: alle als prüfbedürftige Entwürfe markiert
create table public.legal_documents (
  key        text primary key
             check (key in ('impressum', 'datenschutz', 'nutzungsbedingungen', 'community_regeln',
                            'moderationsrichtlinien', 'jugendschutz', 'kontakt')),
  title      text not null,
  body       text not null,
  version    int  not null default 1,
  is_draft   boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid
);

-- ---------------------------------------------------------------------
-- Benutzerprofile (1:1 zu auth.users). E-Mail bleibt in auth.users.
-- Bewusst KEINE Pflichtfelder für Klarname, Geburtsdatum, Telefon,
-- Adresse oder Diagnosen.
-- ---------------------------------------------------------------------
create table public.profiles (
  id                  uuid primary key references auth.users (id) on delete cascade,
  display_name        text not null check (char_length(display_name) between 2 and 40),
  status              public.account_status not null default 'pending',
  community_role      public.community_role not null default 'new_member',
  bio                 text check (char_length(bio) <= 500),
  bundesland          text,
  interests           text[] not null default '{}',
  avatar_path         text,
  show_bio            boolean not null default false,
  show_bundesland     boolean not null default false,
  show_online         boolean not null default false,
  show_read_receipts  boolean not null default false,
  allow_contact_requests boolean not null default false,
  buddy_available     boolean not null default false,
  rules_version_accepted int,
  approved_at         timestamptz,
  approved_by         uuid references public.profiles (id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
-- Es gibt höchstens EINEN Gründer-Account.
create unique index profiles_one_founder on public.profiles ((true)) where community_role = 'founder';
create index profiles_created_at on public.profiles (created_at);

-- Persönliche Einstellungen (nur für die Person selbst sichtbar)
create table public.user_settings (
  user_id            uuid primary key references public.profiles (id) on delete cascade,
  theme              text not null default 'system' check (theme in ('system', 'light', 'dark')),
  font_scale         numeric(3,2) not null default 1.00 check (font_scale between 0.9 and 1.8),
  energy_mode        boolean not null default false,
  reduced_stimuli    boolean not null default false,
  high_contrast      boolean not null default false,
  notify_level       text not null default 'mentions'
                     check (notify_level in ('all', 'mentions', 'replies', 'important', 'none')),
  quiet_from         time,
  quiet_to           time,
  lockscreen_preview boolean not null default false,
  digest             text not null default 'none' check (digest in ('none', 'daily', 'weekly')),
  home_layout        jsonb not null default '[]'::jsonb,
  updated_at         timestamptz not null default now()
);

-- Individuell vergebene Verwaltungsrechte (Gründer vergibt)
create table public.admin_permissions (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  permission text not null check (permission in (
    'members.approve',      -- Mitgliedsanträge bearbeiten
    'members.manage',       -- Mitglieder verwalten, verwarnen, communityweit stummschalten
    'members.ban',          -- Mitglieder communityweit sperren
    'groups.manage',        -- Gruppen/Kategorien verwalten, Gruppen-Admins ernennen
    'content.moderate',     -- Beiträge communityweit freigeben/entfernen
    'reports.handle',       -- Meldungen/Moderationsfälle bearbeiten
    'announcements.publish',-- Ankündigungen, Multi-Gruppen-Posting
    'knowledge.manage',     -- Wissensbibliothek (Phase 2)
    'security.view',        -- Sicherheitszentrale einsehen
    'invites.create',       -- Einladungslinks erstellen
    'settings.manage',      -- Community-Einstellungen, rechtliche Texte
    'data.export'           -- Konfiguration/Daten exportieren
  )),
  granted_by uuid references public.profiles (id),
  granted_at timestamptz not null default now(),
  primary key (user_id, permission)
);

-- ---------------------------------------------------------------------
-- Einladungen (Token wird nur gehasht gespeichert)
-- ---------------------------------------------------------------------
create table public.invites (
  id          uuid primary key default gen_random_uuid(),
  token_hash  bytea not null unique,
  note        text check (char_length(note) <= 200),
  max_uses    int not null default 1 check (max_uses between 1 and 500),
  uses        int not null default 0,
  expires_at  timestamptz not null,
  revoked_at  timestamptz,
  created_by  uuid not null references public.profiles (id),
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Mitgliedsanträge (Aufnahme) – getrennt vom Gruppenbeitritt
-- ---------------------------------------------------------------------
create table public.membership_applications (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles (id) on delete cascade,
  preferred_name    text not null check (char_length(preferred_name) between 1 and 40),
  heard_from        text not null check (char_length(heard_from) between 1 and 500),
  motivation        text not null check (char_length(motivation) between 1 and 1500),
  interests         text[] not null default '{}',
  requested_groups  uuid[] not null default '{}',
  rules_version     int not null,
  invite_id         uuid references public.invites (id),
  status            public.account_status not null default 'pending',
  suspicion_score   int not null default 0,
  suspicion_reasons text[] not null default '{}',
  admin_question    text,
  applicant_answer  text check (char_length(applicant_answer) <= 1500),
  decided_by        uuid references public.profiles (id),
  decided_at        timestamptz,
  decision_note     text,
  motivation_hash   text not null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create unique index applications_one_open_per_user on public.membership_applications (user_id)
  where status in ('pending', 'needs_info', 'suspicious');
create index applications_status on public.membership_applications (status, created_at);

create table public.blocked_email_domains (
  domain text primary key check (domain = lower(domain))
);

-- Einwilligungen (versioniert, widerrufbar)
create table public.consents (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  kind       text not null check (kind in ('community_regeln', 'datenschutz', 'gesundheitsangaben_freiwillig')),
  version    int not null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz
);

-- ---------------------------------------------------------------------
-- Gruppenstruktur (nicht im Programmcode verankert)
-- ---------------------------------------------------------------------
create table public.group_categories (
  id          uuid primary key default gen_random_uuid(),
  code        text unique,
  name        text not null unique check (char_length(name) between 2 and 80),
  description text,
  is_regional boolean not null default false,
  sort        int not null default 0,
  created_at  timestamptz not null default now()
);

create table public.groups (
  id                   uuid primary key default gen_random_uuid(),
  category_id          uuid not null references public.group_categories (id),
  name                 text not null unique check (char_length(name) between 2 and 80),
  short_description    text not null default '' check (char_length(short_description) <= 300),
  info_text            text not null default '' check (char_length(info_text) <= 5000),
  rules                text not null default '' check (char_length(rules) <= 5000),
  texts_are_placeholders boolean not null default true,
  logo_path            text,
  access               public.group_access not null default 'open',
  posting              text not null default 'all' check (posting in ('all', 'admins')),
  status               public.group_status not null default 'active',
  searchable           boolean not null default true,
  show_member_count    boolean not null default true,
  announcement_receive text not null default 'all' check (announcement_receive in ('all', 'explicit')),
  is_youth_protected   boolean not null default false,
  is_announcement_channel boolean not null default false,
  auto_join            boolean not null default false,
  bundesland           text,
  sort                 int not null default 0,
  merged_into          uuid references public.groups (id),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index groups_category on public.groups (category_id, sort);

create table public.group_members (
  group_id     uuid not null references public.groups (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  role         public.group_member_role not null default 'member',
  status       public.membership_status not null default 'active',
  self_muted   boolean not null default false,
  notify_level text not null default 'inherit'
               check (notify_level in ('inherit', 'all', 'mentions', 'replies', 'important', 'none')),
  last_read_at timestamptz not null default now(),
  joined_at    timestamptz not null default now(),
  decided_by   uuid references public.profiles (id),
  primary key (group_id, user_id)
);
create index group_members_user on public.group_members (user_id, status);

-- ---------------------------------------------------------------------
-- Nachrichten
-- ---------------------------------------------------------------------
create table public.announcements (
  id            uuid primary key default gen_random_uuid(),
  author_id     uuid not null references public.profiles (id),
  title         text not null check (char_length(title) between 1 and 200),
  body          text not null check (char_length(body) between 1 and 8000),
  important     boolean not null default false,
  pin           boolean not null default false,
  target_spec   jsonb not null default '{}'::jsonb,
  status        public.announcement_status not null default 'draft',
  scheduled_at  timestamptz,
  published_at  timestamptz,
  withdrawn_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table public.messages (
  id                 uuid primary key default gen_random_uuid(),
  group_id           uuid not null references public.groups (id) on delete cascade,
  author_id          uuid references public.profiles (id) on delete set null,
  kind               public.message_kind not null default 'text',
  title              text check (char_length(title) <= 200),
  body               text check (char_length(body) <= 8000),
  reply_to           uuid references public.messages (id) on delete set null,
  status             public.message_status not null default 'published',
  is_official        boolean not null default false,
  important          boolean not null default false,
  announcement_id    uuid references public.announcements (id) on delete set null,
  pinned             boolean not null default false,
  moderation_score   int not null default 0,
  moderation_reasons text[] not null default '{}',
  content_hash       text,
  created_at         timestamptz not null default now(),
  edited_at          timestamptz,
  deleted_at         timestamptz,
  search             tsvector generated always as
                     (to_tsvector('german', coalesce(title, '') || ' ' || coalesce(body, ''))) stored
);
create index messages_group_time on public.messages (group_id, created_at desc);
create index messages_author_time on public.messages (author_id, created_at desc);
create index messages_hash_time on public.messages (content_hash, created_at desc);
create index messages_search on public.messages using gin (search);

create table public.announcement_targets (
  announcement_id uuid not null references public.announcements (id) on delete cascade,
  group_id        uuid not null references public.groups (id) on delete cascade,
  message_id      uuid references public.messages (id) on delete set null,
  status          text not null default 'published' check (status in ('published', 'withdrawn', 'skipped')),
  published_at    timestamptz not null default now(),
  primary key (announcement_id, group_id)   -- verhindert doppelte Veröffentlichung
);

create table public.message_reactions (
  message_id uuid not null references public.messages (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  emoji      text not null check (char_length(emoji) between 1 and 16),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

create table public.saved_messages (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  message_id uuid not null references public.messages (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, message_id)
);

-- Anhänge (Phase 2: Upload, Virenscan, Bibliothek) – Struktur bereits angelegt
create table public.message_attachments (
  id           uuid primary key default gen_random_uuid(),
  message_id   uuid not null references public.messages (id) on delete cascade,
  storage_path text not null,
  file_name    text not null,
  mime_type    text not null,
  size_bytes   bigint not null check (size_bytes > 0 and size_bytes <= 26214400),
  sha256       text,
  scan_status  text not null default 'pending' check (scan_status in ('pending', 'clean', 'infected', 'rejected')),
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Moderation & Sicherheit
-- ---------------------------------------------------------------------
create table public.moderation_rules (
  id          uuid primary key default gen_random_uuid(),
  category    text not null,
  pattern     text not null,          -- POSIX-Regex, Groß-/Kleinschreibung egal
  weight      int  not null check (weight between 1 and 100),
  description text not null,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  message_id  uuid references public.messages (id) on delete set null,
  reason      text not null check (reason in ('spam', 'werbung', 'betrug', 'beleidigung', 'belaestigung',
                                              'bedrohung', 'heilversprechen', 'persoenliche_daten', 'sonstiges')),
  note        text check (char_length(note) <= 1000),
  status      public.case_status not null default 'open',
  created_at  timestamptz not null default now()
);

create table public.moderation_cases (
  id              uuid primary key default gen_random_uuid(),
  kind            text not null check (kind in ('held_message', 'review_message', 'report', 'spam',
                                                'suspicious_signup', 'link_review', 'appeal')),
  status          public.case_status not null default 'open',
  severity        text not null default 'medium' check (severity in ('low', 'medium', 'high')),
  group_id        uuid references public.groups (id) on delete set null,
  message_id      uuid references public.messages (id) on delete set null,
  subject_user_id uuid references public.profiles (id) on delete set null,
  report_id       uuid references public.reports (id) on delete set null,
  application_id  uuid references public.membership_applications (id) on delete set null,
  summary         text not null,       -- nur Gründe/Kategorien, keine Nachrichtentexte
  created_at      timestamptz not null default now(),
  resolved_by     uuid references public.profiles (id),
  resolved_at     timestamptz,
  resolution      text
);
create index moderation_cases_open on public.moderation_cases (status, created_at desc);

create table public.sanctions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  type        public.sanction_type not null,
  group_id    uuid references public.groups (id) on delete cascade,
  reason      text not null check (char_length(reason) between 3 and 1000),
  issued_by   uuid references public.profiles (id),
  starts_at   timestamptz not null default now(),
  ends_at     timestamptz,
  lifted_by   uuid references public.profiles (id),
  lifted_at   timestamptz,
  lift_reason text
);
create index sanctions_user on public.sanctions (user_id);

create table public.appeals (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  sanction_id uuid references public.sanctions (id) on delete cascade,
  message_id  uuid references public.messages (id) on delete set null,
  text        text not null check (char_length(text) between 5 and 2000),
  status      public.case_status not null default 'open',
  decided_by  uuid references public.profiles (id),
  decided_at  timestamptz,
  decision    text,
  created_at  timestamptz not null default now()
);

-- Sicherheitsereignisse: niemals Nachrichtentexte oder Passwörter speichern
create table public.security_events (
  id         bigint generated always as identity primary key,
  kind       text not null,
  severity   text not null default 'info' check (severity in ('info', 'warning', 'critical')),
  user_id    uuid references public.profiles (id) on delete set null,
  details    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index security_events_time on public.security_events (created_at desc);

-- Administrationsprotokoll (nur anhängen)
create table public.audit_log (
  id          bigint generated always as identity primary key,
  actor_id    uuid references public.profiles (id) on delete set null,
  action      text not null,
  target_type text,
  target_id   text,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index audit_log_time on public.audit_log (created_at desc);

-- Übertragung der Gründerrolle (mit Wartezeit, abbrechbar)
create table public.founder_transfers (
  id           uuid primary key default gen_random_uuid(),
  from_user    uuid not null references public.profiles (id),
  to_user      uuid not null references public.profiles (id),
  status       text not null default 'pending' check (status in ('pending', 'completed', 'cancelled')),
  accept_after timestamptz not null,
  created_at   timestamptz not null default now(),
  completed_at timestamptz
);
create unique index founder_transfers_one_pending on public.founder_transfers ((true)) where status = 'pending';
