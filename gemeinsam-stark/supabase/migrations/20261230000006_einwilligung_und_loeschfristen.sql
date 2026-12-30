-- Gemeinsam Stark – Einwilligung zu Gesundheitsangaben, Mindestalter und Löschfristen
--
-- 1. Der Aufnahmeantrag verlangt jetzt zusätzlich die ausdrückliche Einwilligung in die
--    Verarbeitung freiwilliger Gesundheitsangaben (Art. 9 Abs. 2 lit. a DSGVO) und die
--    Bestätigung, mindestens 18 Jahre alt zu sein. Beides wird in public.consents festgehalten.
-- 2. private.ops_aufraeumen() löscht täglich nach den vom Gründer festgelegten Fristen:
--    Anmeldeprotokolle mit IP-Adressen 7 Tage, abgelehnte Anträge 6 Monate,
--    Sicherheitsereignisse 12 Monate, abgeschlossene Moderationsfälle 24 Monate.
--    Für das Administrationsprotokoll ist noch keine Frist festgelegt.

alter table public.consents drop constraint if exists consents_kind_check;
alter table public.consents add constraint consents_kind_check
  check (kind in ('community_regeln', 'datenschutz', 'gesundheitsangaben_freiwillig', 'mindestalter_18'));

drop function if exists public.submit_application(text, text, text, text[], boolean, uuid[], text, text);

create or replace function public.submit_application(
  p_preferred_name text, p_heard_from text, p_motivation text, p_interests text[],
  p_rules_accepted boolean, p_requested_groups uuid[] default '{}',
  p_invite_token text default null, p_honeypot text default null,
  p_health_consent boolean default false, p_adult boolean default false)
returns uuid language plpgsql security definer set search_path = public, private, pg_temp as $$
declare
  v_uid   uuid := auth.uid();
  v_prof  public.profiles;
  v_inv   public.invites;
  v_id    uuid;
  v_hash  text := private.content_fingerprint(p_motivation);
  v_score int := 0;
  v_reasons text[] := '{}';
  v_cls   record;
  v_status public.account_status := 'pending';
  s       public.community_settings := private.gs_settings();
begin
  if v_uid is null then perform private.gs_fail('nicht_angemeldet'); end if;
  select * into v_prof from public.profiles where id = v_uid;
  if v_prof.status not in ('pending', 'suspicious') then perform private.gs_fail('antrag_nicht_moeglich'); end if;
  if not exists (select 1 from auth.users where id = v_uid and email_confirmed_at is not null) then
    perform private.gs_fail('email_nicht_bestaetigt');
  end if;
  if not coalesce(p_rules_accepted, false) then perform private.gs_fail('regeln_nicht_akzeptiert'); end if;
  if not coalesce(p_adult, false) then perform private.gs_fail('mindestalter_nicht_bestaetigt'); end if;
  if not coalesce(p_health_consent, false) then perform private.gs_fail('einwilligung_gesundheit_fehlt'); end if;
  if exists (select 1 from public.membership_applications
             where user_id = v_uid and status in ('pending', 'needs_info', 'suspicious')) then
    perform private.gs_fail('antrag_existiert');
  end if;
  if (select count(*) from public.membership_applications
      where user_id = v_uid and created_at > now() - interval '1 day') >= 3 then
    perform private.gs_fail('zu_viele_versuche');
  end if;

  -- Einladung prüfen
  if p_invite_token is not null and p_invite_token <> '' then
    select * into v_inv from public.invites
     where token_hash = extensions.digest(p_invite_token, 'sha256')
       and revoked_at is null and expires_at > now() and uses < max_uses
     for update;
    if v_inv.id is null then perform private.gs_fail('einladung_ungueltig'); end if;
    update public.invites set uses = uses + 1 where id = v_inv.id;
  elsif s.registration_mode = 'invite_only' then
    perform private.gs_fail('einladung_erforderlich');
  end if;

  -- Verdachtsmerkmale (führen nur zur Markierung – die Entscheidung trifft ein Mensch)
  if coalesce(p_honeypot, '') <> '' then
    v_score := v_score + 60; v_reasons := v_reasons || text 'automatisiertes_formular';
  end if;
  if v_prof.status = 'suspicious' then
    v_score := v_score + 30; v_reasons := v_reasons || text 'auffaellige_registrierung';
  end if;
  if exists (select 1 from public.membership_applications
             where motivation_hash = v_hash and user_id <> v_uid and created_at > now() - interval '30 days') then
    v_score := v_score + 40; v_reasons := v_reasons || text 'identischer_antragstext';
  end if;
  select * into v_cls from private.classify_text(p_heard_from || ' ' || p_motivation);
  if v_cls.score >= s.review_threshold then
    v_score := v_score + v_cls.score; v_reasons := v_reasons || v_cls.reasons;
  end if;
  if p_motivation ~* '(https?://|www\.)' then
    v_score := v_score + 20; v_reasons := v_reasons || text 'link_im_antrag';
  end if;
  if v_score >= 40 then v_status := 'suspicious'; end if;

  insert into public.membership_applications
    (user_id, preferred_name, heard_from, motivation, interests, requested_groups, rules_version,
     invite_id, status, suspicion_score, suspicion_reasons, motivation_hash)
  values (v_uid, btrim(p_preferred_name), btrim(p_heard_from), btrim(p_motivation),
          coalesce(p_interests, '{}'), coalesce(p_requested_groups, '{}'), s.rules_version,
          v_inv.id, v_status, least(v_score, 100), v_reasons, v_hash)
  returning id into v_id;

  update public.profiles set display_name = left(btrim(p_preferred_name), 40),
         rules_version_accepted = s.rules_version, updated_at = now()
   where id = v_uid and char_length(btrim(p_preferred_name)) >= 2;
  insert into public.consents (user_id, kind, version) values (v_uid, 'community_regeln', s.rules_version);
  -- Ausdrückliche Einwilligung (Art. 9 Abs. 2 lit. a DSGVO), versioniert nach der Datenschutzerklärung
  insert into public.consents (user_id, kind, version)
  values (v_uid, 'gesundheitsangaben_freiwillig', coalesce((select version from public.legal_documents where key = 'datenschutz'), 1)),
         (v_uid, 'mindestalter_18', 1);

  if v_status = 'suspicious' then
    insert into public.moderation_cases (kind, severity, subject_user_id, application_id, summary)
    values ('suspicious_signup', 'medium', v_uid, v_id, 'Auffälliger Aufnahmeantrag: ' || array_to_string(v_reasons, ', '));
    perform private.log_security('auffaelliger_antrag', v_uid, 'warning', jsonb_build_object('gruende', v_reasons));
  end if;
  return v_id;
end $$;

revoke execute on function public.submit_application(text, text, text, text[], boolean, uuid[], text, text, boolean, boolean)
  from public, anon;
grant execute on function public.submit_application(text, text, text, text[], boolean, uuid[], text, text, boolean, boolean)
  to authenticated;

-- ---------------------------------------------------------------------
-- Löschfristen (läuft täglich über pg_cron, siehe betrieb/installieren.sh)
-- ---------------------------------------------------------------------
create or replace function private.ops_aufraeumen()
returns jsonb language plpgsql security definer set search_path = public, private, pg_temp as $$
declare
  v jsonb := '{}'::jsonb;
  n bigint;
begin
  delete from public.membership_applications
   where status = 'rejected' and coalesce(decided_at, updated_at) < now() - interval '6 months';
  get diagnostics n = row_count; v := v || jsonb_build_object('antraege', n);

  delete from public.security_events where created_at < now() - interval '12 months';
  get diagnostics n = row_count; v := v || jsonb_build_object('sicherheitsereignisse', n);

  delete from public.moderation_cases
   where status in ('resolved', 'dismissed') and resolved_at < now() - interval '24 months';
  get diagnostics n = row_count; v := v || jsonb_build_object('moderationsfaelle', n);

  -- Technische Protokolle des Anmeldedienstes (enthalten IP-Adressen): 7 Tage
  begin
    if to_regclass('auth.audit_log_entries') is not null then
      execute 'delete from auth.audit_log_entries where created_at < now() - interval ''7 days''';
      get diagnostics n = row_count; v := v || jsonb_build_object('anmeldeprotokoll', n);
    end if;
    if exists (select 1 from information_schema.columns
                where table_schema = 'auth' and table_name = 'sessions' and column_name = 'ip') then
      execute 'update auth.sessions set ip = null, user_agent = null
                where ip is not null and created_at < now() - interval ''7 days''';
      get diagnostics n = row_count; v := v || jsonb_build_object('sitzungen_ip_entfernt', n);
    end if;
  exception when others then
    perform private.log_security('aufraeumen_fehlgeschlagen', null, 'warning',
                                 jsonb_build_object('bereich', 'anmeldeprotokoll', 'fehler', sqlerrm));
  end;
  return v;
end $$;
revoke execute on function private.ops_aufraeumen() from public, anon, authenticated;
