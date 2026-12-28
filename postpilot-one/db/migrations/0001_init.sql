-- PostPilot One – Grundschema (Phase 1)
-- Läuft unverändert auf PostgreSQL 15+ (z. B. Supabase) und auf PGlite (lokale Entwicklung/Tests).
-- Jede Tabelle mit Benutzerdaten trägt user_id; alle Abfragen im Code filtern danach (strikte Datentrennung).

CREATE TABLE IF NOT EXISTS users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  display_name  text NOT NULL DEFAULT '',
  locale        text NOT NULL DEFAULT 'de' CHECK (locale IN ('de','en')),
  theme         text NOT NULL DEFAULT 'system' CHECK (theme IN ('system','light','dark')),
  plan          text NOT NULL DEFAULT 'free',
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  text NOT NULL UNIQUE,
  expires_at  timestamptz NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);

-- Einwilligungen (DSGVO): z. B. ai_processing = Inhalte an externen KI-Anbieter senden
CREATE TABLE IF NOT EXISTS user_consents (
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       text NOT NULL CHECK (kind IN ('ai_processing','model_training','content_memory')),
  granted    boolean NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, kind)
);

CREATE TABLE IF NOT EXISTS projects (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name             text NOT NULL,
  description      text NOT NULL DEFAULT '',
  audience         text NOT NULL DEFAULT '',
  logo_media_id    uuid,
  color_primary    text NOT NULL DEFAULT '#0f4c5c',
  color_accent     text NOT NULL DEFAULT '#2dd4bf',
  writing_style    text NOT NULL DEFAULT '',
  preferred_terms  text[] NOT NULL DEFAULT '{}',
  avoided_terms    text[] NOT NULL DEFAULT '{}',
  hashtags         text[] NOT NULL DEFAULT '{}',
  signature        text NOT NULL DEFAULT '',
  website_links    text[] NOT NULL DEFAULT '{}',
  affiliate_links  text[] NOT NULL DEFAULT '{}',
  partners         text NOT NULL DEFAULT '',
  expert_sources   text NOT NULL DEFAULT '',
  recurring_topics text[] NOT NULL DEFAULT '{}',
  default_platforms text[] NOT NULL DEFAULT '{}',
  archived         boolean NOT NULL DEFAULT false,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS projects_user_idx ON projects(user_id);

-- Projektbezogenes Content-Gedächtnis: jede Information mit nachvollziehbarer Herkunft
CREATE TABLE IF NOT EXISTS memory_entries (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id  uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('style','topic','fact','recipe','source','brand','phrase','published')),
  content     text NOT NULL,
  source_type text NOT NULL CHECK (source_type IN ('user_input','confirmed_post','document')),
  source_ref  text NOT NULL DEFAULT '',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS memory_project_idx ON memory_entries(project_id);

CREATE TABLE IF NOT EXISTS media_assets (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id    uuid REFERENCES projects(id) ON DELETE SET NULL,
  kind          text NOT NULL CHECK (kind IN ('video','image','audio','document','text','other')),
  role          text NOT NULL DEFAULT 'original' CHECK (role IN ('original','edited','thumbnail','logo','subtitle','recipe_card','template','source','other')),
  original_name text NOT NULL,
  mime_type     text NOT NULL,
  size_bytes    bigint NOT NULL,
  sha256        text NOT NULL,
  storage_key   text NOT NULL UNIQUE,
  width         integer,
  height        integer,
  duration_sec  double precision,
  video_codec   text,
  audio_codec   text,
  tags          text[] NOT NULL DEFAULT '{}',
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS media_user_idx ON media_assets(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS media_sha_idx ON media_assets(user_id, sha256);

-- Ein zentraler Inhalt (Kampagnen-Kern) mit Varianten je Plattform
CREATE TABLE IF NOT EXISTS content_items (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id   uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title        text NOT NULL DEFAULT '',
  body         text NOT NULL DEFAULT '',
  notes        text NOT NULL DEFAULT '',
  style        text NOT NULL DEFAULT 'project',
  source_links text[] NOT NULL DEFAULT '{}',
  platforms    text[] NOT NULL DEFAULT '{}',
  analysis     jsonb,
  status       text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','ready','scheduled','partially_published','published','archived')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS content_user_idx ON content_items(user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS content_media (
  content_id uuid NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
  media_id   uuid NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,
  position   integer NOT NULL DEFAULT 0,
  PRIMARY KEY (content_id, media_id)
);

CREATE TABLE IF NOT EXISTS post_variants (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_id   uuid NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform     text NOT NULL,
  format       text NOT NULL,
  title        text NOT NULL DEFAULT '',
  caption      text NOT NULL DEFAULT '',
  hashtags     text[] NOT NULL DEFAULT '{}',
  generated_by text NOT NULL DEFAULT 'manual',
  check_acknowledged text[] NOT NULL DEFAULT '{}',
  updated_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (content_id, platform, format)
);

CREATE TABLE IF NOT EXISTS social_accounts (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform            text NOT NULL,
  external_account_id text NOT NULL,
  display_name        text NOT NULL DEFAULT '',
  access_token_enc    text NOT NULL,
  refresh_token_enc   text,
  token_expires_at    timestamptz,
  scopes              text NOT NULL DEFAULT '',
  settings            jsonb NOT NULL DEFAULT '{}'::jsonb,
  status              text NOT NULL DEFAULT 'connected' CHECK (status IN ('connected','expired','revoked')),
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, platform, external_account_id)
);

CREATE TABLE IF NOT EXISTS oauth_states (
  state         text PRIMARY KEY,
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform      text NOT NULL,
  code_verifier text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- Veröffentlichungsaufträge: ein Auftrag je Variante und Zielkonto (idempotency_key UNIQUE)
CREATE TABLE IF NOT EXISTS publish_jobs (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  variant_id       uuid NOT NULL REFERENCES post_variants(id) ON DELETE CASCADE,
  account_id       uuid REFERENCES social_accounts(id) ON DELETE SET NULL,
  platform         text NOT NULL,
  mode             text NOT NULL CHECK (mode IN ('api','manual')),
  idempotency_key  text NOT NULL UNIQUE,
  status           text NOT NULL CHECK (status IN ('ready','scheduled','uploading','processing','published','manual_action_required','failed','cancelled')),
  visibility       text NOT NULL DEFAULT 'private',
  options          jsonb NOT NULL DEFAULT '{}'::jsonb,
  scheduled_at     timestamptz,
  attempts         integer NOT NULL DEFAULT 0,
  last_error       text,
  external_post_id text,
  external_url     text,
  confirmed_manually boolean NOT NULL DEFAULT false,
  started_at       timestamptz,
  finished_at      timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS jobs_due_idx ON publish_jobs(status, scheduled_at);
CREATE INDEX IF NOT EXISTS jobs_user_idx ON publish_jobs(user_id, created_at DESC);

-- Sicherheitsrelevante Ereignisse ohne Inhalte oder Zugangsdaten
CREATE TABLE IF NOT EXISTS audit_log (
  id         bigserial PRIMARY KEY,
  user_id    uuid,
  action     text NOT NULL,
  target     text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key          text PRIMARY KEY,
  count        integer NOT NULL,
  window_start timestamptz NOT NULL
);
