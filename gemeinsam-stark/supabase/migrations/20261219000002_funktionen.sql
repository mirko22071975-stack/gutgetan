-- =====================================================================
-- Gemeinsam Stark – Serverseitige Logik
-- Jede Funktion mit SECURITY DEFINER prüft Berechtigungen selbst.
-- Fehlercodes sind kurze, stabile Schlüssel (z. B. 'keine_berechtigung'),
-- die die Oberfläche in verständliche deutsche Texte übersetzt.
-- =====================================================================

-- Interne Hilfsfunktionen liegen im Schema "private". Dieses Schema wird
-- NICHT über die Supabase-API veröffentlicht – die Funktionen sind nur in
-- Richtlinien und anderen Funktionen nutzbar (verhindert z. B., dass jemand
-- per API abfragt, wer Mitglied welcher Gruppe ist).
create schema if not exists private;

-- ---------------------------------------------------------------------
-- 1. Hilfsfunktionen (intern)
-- ---------------------------------------------------------------------
create or replace function private.gs_fail(code text)
returns void language plpgsql as $$
begin
  raise exception using message = code, errcode = 'P0001';
end $$;

create or replace function private.gs_settings()
returns public.community_settings
language sql stable security definer set search_path = public, private, pg_temp as $$
  select * from public.community_settings where id
$$;

create or replace function private.log_security(p_kind text, p_user uuid, p_severity text, p_details jsonb)
returns void language sql security definer set search_path = public, private, pg_temp as $$
  insert into public.security_events (kind, user_id, severity, details)
  values (p_kind, p_user, p_severity, coalesce(p_details, '{}'::jsonb));
$$;

create or replace function private.log_admin(p_action text, p_type text, p_target text, p_details jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = public, private, pg_temp as $$
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values (auth.uid(), p_action, p_type, p_target, coalesce(p_details, '{}'::jsonb));
$$;

-- Normalisierung für Duplikaterkennung: Kleinbuchstaben, nur Buchstaben/Ziffern
create or replace function private.content_fingerprint(p_text text)
returns text language sql immutable as $$
  select case when p_text is null then null
         else encode(extensions.digest(regexp_replace(lower(p_text), '[^[:alnum:]]+', '', 'g'), 'sha256'), 'hex') end
$$;

-- ---------------------------------------------------------------------
-- 2. Status- und Rechteprüfung
-- ---------------------------------------------------------------------
create or replace function private.is_approved(p_uid uuid)
returns boolean language sql stable security definer set search_path = public, private, pg_temp as $$
  select exists (select 1 from public.profiles where id = p_uid and status = 'approved')
$$;

create or replace function private.is_founder(p_uid uuid)
returns boolean language sql stable security definer set search_path = public, private, pg_temp as $$
  select exists (select 1 from public.profiles
                 where id = p_uid and status = 'approved' and community_role = 'founder')
$$;

-- Zwei-Faktor-Pflicht für Verwaltungsfunktionen (Supabase-JWT-Claim 'aal')
create or replace function private.admin_session_ok()
returns boolean language sql stable security definer set search_path = public, private, pg_temp as $$
  select not (select require_admin_mfa from public.community_settings where id)
         or coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
$$;

create or replace function private.has_perm(p_uid uuid, p_perm text)
returns boolean language sql stable security definer set search_path = public, private, pg_temp as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_uid and p.status = 'approved'
      and (
        p.community_role = 'founder'
        or (p.community_role = 'moderator' and p_perm = 'reports.handle')
        or (p.community_role in ('community_admin', 'moderator')
            and exists (select 1 from public.admin_permissions a
                        where a.user_id = p_uid and a.permission = p_perm))
      )
  )
$$;

-- Rechteprüfung für den aktuell angemeldeten Account inkl. 2FA
create or replace function private.can(p_perm text)
returns boolean language sql stable security definer set search_path = public, private, pg_temp as $$
  select private.has_perm(auth.uid(), p_perm) and private.admin_session_ok()
$$;

create or replace function private.require_perm(p_perm text)
returns void language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  if auth.uid() is null then perform private.gs_fail('nicht_angemeldet'); end if;
  if not private.has_perm(auth.uid(), p_perm) then
    perform private.gs_fail('keine_berechtigung');
  end if;
  if not private.admin_session_ok() then perform private.gs_fail('zwei_faktor_erforderlich'); end if;
end $$;

create or replace function private.require_approved()
returns uuid language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then perform private.gs_fail('nicht_angemeldet'); end if;
  if not private.is_approved(v_uid) then perform private.gs_fail('nicht_freigeschaltet'); end if;
  return v_uid;
end $$;

create or replace function private.has_active_sanction(p_uid uuid, p_type public.sanction_type, p_group uuid)
returns boolean language sql stable security definer set search_path = public, private, pg_temp as $$
  select exists (
    select 1 from public.sanctions s
    where s.user_id = p_uid and s.type = p_type and s.lifted_at is null
      and s.starts_at <= now() and (s.ends_at is null or s.ends_at > now())
      and (s.group_id is null or s.group_id = p_group)
  )
$$;

-- Aktive Mitgliedschaft in einer lesbaren Gruppe
create or replace function private.is_group_reader(p_group uuid, p_uid uuid)
returns boolean language sql stable security definer set search_path = public, private, pg_temp as $$
  select private.is_approved(p_uid) and exists (
    select 1 from public.group_members m
    join public.groups g on g.id = m.group_id
    where m.group_id = p_group and m.user_id = p_uid and m.status = 'active'
      and (g.status in ('active', 'archived'))
      and (not g.is_youth_protected
           or (select youth_protection_concept_approved from public.community_settings where id))
  )
$$;

-- Darf in einer Gruppe moderieren (Gruppen-Moderator/-Admin oder communityweit)
create or replace function private.can_moderate_group(p_group uuid)
returns boolean language sql stable security definer set search_path = public, private, pg_temp as $$
  select auth.uid() is not null and private.admin_session_ok() and private.is_approved(auth.uid()) and (
    exists (select 1 from public.group_members m
            where m.group_id = p_group and m.user_id = auth.uid()
              and m.status = 'active' and m.role in ('moderator', 'group_admin'))
    or private.has_perm(auth.uid(), 'content.moderate')
    or private.has_perm(auth.uid(), 'reports.handle')
  )
$$;

-- Darf eine Gruppe verwalten (Gruppen-Admin dieser Gruppe oder groups.manage)
create or replace function private.can_manage_group(p_group uuid)
returns boolean language sql stable security definer set search_path = public, private, pg_temp as $$
  select auth.uid() is not null and private.admin_session_ok() and private.is_approved(auth.uid()) and (
    exists (select 1 from public.group_members m
            where m.group_id = p_group and m.user_id = auth.uid()
              and m.status = 'active' and m.role = 'group_admin')
    or private.has_perm(auth.uid(), 'groups.manage')
  )
$$;

-- Darf ein Beitrag entfernt werden (Gruppen-Admin/-Moderator oder content.moderate)
create or replace function private.can_remove_in_group(p_group uuid)
returns boolean language sql stable security definer set search_path = public, private, pg_temp as $$
  select auth.uid() is not null and private.admin_session_ok() and private.is_approved(auth.uid()) and (
    exists (select 1 from public.group_members m
            where m.group_id = p_group and m.user_id = auth.uid()
              and m.status = 'active' and m.role in ('moderator', 'group_admin'))
    or private.has_perm(auth.uid(), 'content.moderate')
  )
$$;

create or replace function private.can_read_message(p_message uuid, p_uid uuid)
returns boolean language sql stable security definer set search_path = public, private, pg_temp as $$
  select exists (
    select 1 from public.messages msg
    where msg.id = p_message and msg.deleted_at is null
      and ((msg.status = 'published' and private.is_group_reader(msg.group_id, p_uid))
           or (msg.author_id = p_uid and msg.status = 'held' and private.is_group_reader(msg.group_id, p_uid)))
  )
$$;

-- Ist das Mitglied noch "neu" (Anfangsbeschränkungen)?
create or replace function private.is_new_member(p_uid uuid)
returns boolean language sql stable security definer set search_path = public, private, pg_temp as $$
  select exists (
    select 1 from public.profiles p, public.community_settings s
    where s.id and p.id = p_uid and p.community_role = 'new_member'
      and (p.approved_at is null or p.approved_at > now() - make_interval(days => s.new_member_days))
  )
$$;

create or replace function private.role_rank(p_role public.community_role)
returns int language sql immutable as $$
  select case p_role when 'founder' then 5 when 'community_admin' then 4 when 'moderator' then 3
                     when 'member' then 2 else 1 end
$$;

-- ---------------------------------------------------------------------
-- 3. Registrierung: Profil anlegen, Bot-/Massenregistrierung erkennen
-- ---------------------------------------------------------------------
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = public, private, pg_temp as $$
declare
  v_name   text := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '');
  v_recent int;
  v_status public.account_status := 'pending';
  v_domain text := lower(split_part(coalesce(new.email, ''), '@', 2));
  s        public.community_settings := private.gs_settings();
begin
  if v_name is null or char_length(v_name) < 2 then v_name := 'Neues Mitglied'; end if;
  v_name := left(v_name, 40);

  select count(*) into v_recent from public.profiles where created_at > now() - interval '10 minutes';
  if v_recent >= s.signup_burst_limit then
    v_status := 'suspicious';
    perform private.log_security('registrierungswelle', null, 'warning',
      jsonb_build_object('registrierungen_10min', v_recent + 1));
  end if;
  if exists (select 1 from public.blocked_email_domains where domain = v_domain) then
    v_status := 'suspicious';
    perform private.log_security('wegwerf_email_domain', null, 'info', jsonb_build_object('domain', v_domain));
  end if;

  insert into public.profiles (id, display_name, status) values (new.id, v_name, v_status);
  insert into public.user_settings (user_id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------
-- 4. Inhaltsprüfung (regelbasiert, kontextbezogen, korrigierbar)
-- ---------------------------------------------------------------------
create or replace function private.classify_text(p_text text, out score int, out reasons text[])
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare r record;
begin
  score := 0; reasons := '{}';
  if p_text is null or p_text = '' then return; end if;
  for r in select category, max(weight) as weight from public.moderation_rules
           where active and p_text ~* pattern group by category loop
    score := score + r.weight;
    reasons := reasons || r.category;
  end loop;
  score := least(score, 100);
end $$;

-- ---------------------------------------------------------------------
-- 5. Aufnahmeantrag
-- ---------------------------------------------------------------------
create or replace function public.submit_application(
  p_preferred_name text, p_heard_from text, p_motivation text, p_interests text[],
  p_rules_accepted boolean, p_requested_groups uuid[] default '{}',
  p_invite_token text default null, p_honeypot text default null)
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

  if v_status = 'suspicious' then
    insert into public.moderation_cases (kind, severity, subject_user_id, application_id, summary)
    values ('suspicious_signup', 'medium', v_uid, v_id, 'Auffälliger Aufnahmeantrag: ' || array_to_string(v_reasons, ', '));
    perform private.log_security('auffaelliger_antrag', v_uid, 'warning', jsonb_build_object('gruende', v_reasons));
  end if;
  return v_id;
end $$;

create or replace function public.answer_application_question(p_answer text)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  update public.membership_applications
     set applicant_answer = btrim(p_answer), status = 'pending', updated_at = now()
   where user_id = auth.uid() and status = 'needs_info';
  if not found then perform private.gs_fail('keine_rueckfrage_offen'); end if;
  update public.profiles set status = 'pending' where id = auth.uid() and status = 'needs_info';
end $$;

-- Gruppenbeitritt (intern, ohne Rechteprüfung des Aufrufers)
create or replace function private.gs_join(p_group uuid, p_uid uuid, p_force_active boolean default false)
returns public.membership_status language plpgsql security definer set search_path = public, private, pg_temp as $$
declare g public.groups; v_status public.membership_status;
begin
  select * into g from public.groups where id = p_group;
  if g.id is null or g.status <> 'active' then return null; end if;
  if g.is_youth_protected then return null; end if;   -- nie automatisch
  if g.access = 'invite_only' and not p_force_active then return null; end if;
  v_status := case when g.access = 'open' or p_force_active then 'active' else 'pending' end;
  insert into public.group_members (group_id, user_id, status)
  values (p_group, p_uid, v_status)
  on conflict (group_id, user_id) do update
     set status = excluded.status, joined_at = now(), last_read_at = now()
   where public.group_members.status in ('left', 'rejected');
  return v_status;
end $$;

create or replace function public.decide_application(p_application uuid, p_decision text, p_note text default null)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare a public.membership_applications; g uuid;
begin
  perform private.require_perm('members.approve');
  select * into a from public.membership_applications where id = p_application for update;
  if a.id is null then perform private.gs_fail('nicht_gefunden'); end if;
  if a.status not in ('pending', 'needs_info', 'suspicious') then perform private.gs_fail('bereits_entschieden'); end if;
  if a.user_id = auth.uid() then perform private.gs_fail('keine_berechtigung'); end if;

  if p_decision = 'approve' then
    update public.membership_applications
       set status = 'approved', decided_by = auth.uid(), decided_at = now(), decision_note = p_note, updated_at = now()
     where id = a.id;
    update public.profiles set status = 'approved', approved_at = now(), approved_by = auth.uid(), updated_at = now()
     where id = a.user_id;
    for g in select id from public.groups where auto_join and status = 'active' and not is_youth_protected loop
      perform private.gs_join(g, a.user_id, true);
    end loop;
    foreach g in array a.requested_groups loop
      perform private.gs_join(g, a.user_id, false);
    end loop;
  elsif p_decision = 'needs_info' then
    if coalesce(btrim(p_note), '') = '' then perform private.gs_fail('rueckfrage_fehlt'); end if;
    update public.membership_applications
       set status = 'needs_info', admin_question = p_note, updated_at = now() where id = a.id;
    update public.profiles set status = 'needs_info' where id = a.user_id;
  elsif p_decision = 'reject' then
    update public.membership_applications
       set status = 'rejected', decided_by = auth.uid(), decided_at = now(), decision_note = p_note, updated_at = now()
     where id = a.id;
    update public.profiles set status = 'rejected' where id = a.user_id;
  elsif p_decision = 'suspicious' then
    update public.membership_applications set status = 'suspicious', decision_note = p_note, updated_at = now()
     where id = a.id;
    insert into public.moderation_cases (kind, severity, subject_user_id, application_id, summary)
    values ('suspicious_signup', 'medium', a.user_id, a.id, 'Von der Verwaltung als verdächtig markiert');
  else
    perform private.gs_fail('ungueltige_entscheidung');
  end if;

  update public.moderation_cases set status = 'resolved', resolved_by = auth.uid(), resolved_at = now(),
         resolution = 'Antrag: ' || p_decision
   where application_id = a.id and status in ('open', 'in_progress') and p_decision <> 'suspicious';
  perform private.log_admin('antrag_' || p_decision, 'application', a.id::text, '{}'::jsonb);
end $$;

-- Einladungslink erzeugen: Rohtoken wird nur einmal zurückgegeben
create or replace function public.create_invite(p_hours int default 168, p_max_uses int default 1, p_note text default null)
returns text language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v_token text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  perform private.require_perm('invites.create');
  if p_hours not between 1 and 24 * 90 then perform private.gs_fail('ungueltige_dauer'); end if;
  insert into public.invites (token_hash, note, max_uses, expires_at, created_by)
  values (extensions.digest(v_token, 'sha256'), p_note, p_max_uses, now() + make_interval(hours => p_hours), auth.uid());
  perform private.log_admin('einladung_erstellt', 'invite', null,
    jsonb_build_object('stunden', p_hours, 'max', p_max_uses));
  return v_token;
end $$;

create or replace function public.revoke_invite(p_invite uuid)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.require_perm('invites.create');
  update public.invites set revoked_at = now() where id = p_invite and revoked_at is null;
  perform private.log_admin('einladung_widerrufen', 'invite', p_invite::text);
end $$;

-- ---------------------------------------------------------------------
-- 6. Rollen & Rechte
-- ---------------------------------------------------------------------
create or replace function public.set_community_role(p_user uuid, p_role public.community_role)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v_target public.profiles;
begin
  if not private.is_founder(auth.uid()) then perform private.gs_fail('keine_berechtigung'); end if;
  if not private.admin_session_ok() then perform private.gs_fail('zwei_faktor_erforderlich'); end if;
  if p_role = 'founder' then perform private.gs_fail('gruenderrolle_nur_per_uebertragung'); end if;
  select * into v_target from public.profiles where id = p_user;
  if v_target.id is null or v_target.status <> 'approved' then perform private.gs_fail('nicht_gefunden'); end if;
  if v_target.community_role = 'founder' then perform private.gs_fail('gruender_geschuetzt'); end if;
  update public.profiles set community_role = p_role, updated_at = now() where id = p_user;
  if p_role not in ('community_admin', 'moderator') then
    delete from public.admin_permissions where user_id = p_user;
  end if;
  perform private.log_admin('rolle_gesetzt', 'profile', p_user::text, jsonb_build_object('rolle', p_role));
end $$;

create or replace function public.set_permission(p_user uuid, p_perm text, p_grant boolean)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  if not private.is_founder(auth.uid()) then perform private.gs_fail('keine_berechtigung'); end if;
  if not private.admin_session_ok() then perform private.gs_fail('zwei_faktor_erforderlich'); end if;
  if not exists (select 1 from public.profiles where id = p_user and status = 'approved'
                 and community_role in ('community_admin', 'moderator')) then
    perform private.gs_fail('nur_fuer_admins_und_moderatoren');
  end if;
  if p_grant then
    insert into public.admin_permissions (user_id, permission, granted_by) values (p_user, p_perm, auth.uid())
    on conflict do nothing;
  else
    delete from public.admin_permissions where user_id = p_user and permission = p_perm;
  end if;
  perform private.log_admin(case when p_grant then 'recht_vergeben' else 'recht_entzogen' end,
                           'profile', p_user::text, jsonb_build_object('recht', p_perm));
end $$;

create or replace function public.set_group_role(p_group uuid, p_user uuid, p_role public.group_member_role)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  if not private.can_manage_group(p_group) then perform private.gs_fail('keine_berechtigung'); end if;
  -- Gruppen-Admins ernennen darf nur, wer groups.manage hat
  if p_role = 'group_admin' and not private.has_perm(auth.uid(), 'groups.manage') then
    perform private.gs_fail('keine_berechtigung');
  end if;
  if exists (select 1 from public.group_members where group_id = p_group and user_id = p_user and role = 'group_admin')
     and not private.has_perm(auth.uid(), 'groups.manage') then
    perform private.gs_fail('keine_berechtigung');
  end if;
  if not private.is_approved(p_user) then perform private.gs_fail('nicht_gefunden'); end if;
  insert into public.group_members (group_id, user_id, role, status, decided_by)
  values (p_group, p_user, p_role, 'active', auth.uid())
  on conflict (group_id, user_id) do update set role = excluded.role, status = 'active', decided_by = auth.uid();
  perform private.log_admin('gruppenrolle_gesetzt', 'group', p_group::text,
    jsonb_build_object('user', p_user, 'rolle', p_role));
end $$;

-- Gründerrolle übertragen: Gründer startet, Empfänger bestätigt nach Wartezeit
create or replace function public.initiate_founder_transfer(p_to uuid)
returns uuid language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v_id uuid;
begin
  if not private.is_founder(auth.uid()) then perform private.gs_fail('keine_berechtigung'); end if;
  if not private.admin_session_ok() then perform private.gs_fail('zwei_faktor_erforderlich'); end if;
  if not exists (select 1 from public.profiles where id = p_to and status = 'approved'
                 and community_role = 'community_admin') then
    perform private.gs_fail('empfaenger_muss_community_admin_sein');
  end if;
  insert into public.founder_transfers (from_user, to_user, accept_after)
  values (auth.uid(), p_to, now() + make_interval(hours => (private.gs_settings()).founder_transfer_delay_hours))
  returning id into v_id;
  perform private.log_security('gruenderuebertragung_gestartet', auth.uid(), 'critical', jsonb_build_object('an', p_to));
  perform private.log_admin('gruenderuebertragung_gestartet', 'profile', p_to::text);
  return v_id;
end $$;

create or replace function public.cancel_founder_transfer()
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  update public.founder_transfers set status = 'cancelled'
   where status = 'pending' and (from_user = auth.uid() or to_user = auth.uid());
  if not found then perform private.gs_fail('nicht_gefunden'); end if;
  perform private.log_security('gruenderuebertragung_abgebrochen', auth.uid(), 'warning', '{}'::jsonb);
end $$;

create or replace function public.accept_founder_transfer()
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare t public.founder_transfers;
begin
  select * into t from public.founder_transfers where status = 'pending' and to_user = auth.uid() for update;
  if t.id is null then perform private.gs_fail('nicht_gefunden'); end if;
  if not private.admin_session_ok() then perform private.gs_fail('zwei_faktor_erforderlich'); end if;
  if now() < t.accept_after then perform private.gs_fail('wartezeit_laeuft'); end if;
  update public.profiles set community_role = 'community_admin' where id = t.from_user;
  update public.profiles set community_role = 'founder' where id = t.to_user;
  insert into public.admin_permissions (user_id, permission, granted_by)
  select t.from_user, p, t.to_user from unnest(array['members.approve','members.manage','groups.manage',
    'content.moderate','reports.handle','announcements.publish','security.view']) p
  on conflict do nothing;
  update public.founder_transfers set status = 'completed', completed_at = now() where id = t.id;
  perform private.log_security('gruenderuebertragung_abgeschlossen', auth.uid(), 'critical',
    jsonb_build_object('von', t.from_user));
  perform private.log_admin('gruenderuebertragung_abgeschlossen', 'profile', t.to_user::text);
end $$;

-- Betreiberfunktionen: NUR mit Service-Rolle / SQL-Editor ausführbar (siehe Doku)
create or replace function private.ops_bootstrap_founder(p_email text)
returns uuid language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v_uid uuid;
begin
  if exists (select 1 from public.profiles where community_role = 'founder') then
    perform private.gs_fail('gruender_existiert_bereits');
  end if;
  select id into v_uid from auth.users where lower(email) = lower(p_email) and email_confirmed_at is not null;
  if v_uid is null then perform private.gs_fail('account_nicht_gefunden_oder_unbestaetigt'); end if;
  update public.profiles set community_role = 'founder', status = 'approved', approved_at = now() where id = v_uid;
  update public.membership_applications set status = 'approved', decided_at = now()
   where user_id = v_uid and status in ('pending', 'needs_info', 'suspicious');
  perform private.gs_join(g.id, v_uid, true) from public.groups g where g.status = 'active' and not g.is_youth_protected;
  insert into public.security_events (kind, user_id, severity) values ('gruender_eingerichtet', v_uid, 'critical');
  return v_uid;
end $$;

create or replace function private.ops_recover_founder(p_new_founder uuid, p_reason text)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  if coalesce(char_length(p_reason), 0) < 10 then perform private.gs_fail('begruendung_erforderlich'); end if;
  if not exists (select 1 from public.profiles where id = p_new_founder and status = 'approved') then
    perform private.gs_fail('nicht_gefunden');
  end if;
  update public.profiles set community_role = 'community_admin' where community_role = 'founder';
  update public.profiles set community_role = 'founder' where id = p_new_founder;
  insert into public.security_events (kind, user_id, severity, details)
  values ('gruenderrolle_wiederhergestellt', p_new_founder, 'critical', jsonb_build_object('begruendung', p_reason));
end $$;

-- ---------------------------------------------------------------------
-- 7. Gruppen
-- ---------------------------------------------------------------------
create or replace function private.youth_guard()
returns trigger language plpgsql as $$
begin
  if new.is_youth_protected and new.status = 'active'
     and not (select youth_protection_concept_approved from public.community_settings where id) then
    raise exception using message = 'jugendschutzkonzept_fehlt', errcode = 'P0001';
  end if;
  if new.is_youth_protected then
    new.searchable := false;
    new.announcement_receive := 'explicit';
    new.access := 'invite_only';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger groups_youth_guard before insert or update on public.groups
  for each row execute function private.youth_guard();

create or replace function public.admin_save_group(p jsonb)
returns uuid language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v_id uuid := nullif(p ->> 'id', '')::uuid;
begin
  perform private.require_perm('groups.manage');
  if v_id is null then
    insert into public.groups (category_id, name, short_description, info_text, rules, access, posting,
                               status, searchable, show_member_count, announcement_receive, bundesland, sort,
                               texts_are_placeholders, is_youth_protected)
    values ((p ->> 'category_id')::uuid, p ->> 'name', coalesce(p ->> 'short_description', ''),
            coalesce(p ->> 'info_text', ''), coalesce(p ->> 'rules', ''),
            coalesce((p ->> 'access')::public.group_access, 'open'), coalesce(p ->> 'posting', 'all'),
            coalesce((p ->> 'status')::public.group_status, 'active'), coalesce((p ->> 'searchable')::boolean, true),
            coalesce((p ->> 'show_member_count')::boolean, true), coalesce(p ->> 'announcement_receive', 'all'),
            p ->> 'bundesland', coalesce((p ->> 'sort')::int, 0),
            coalesce((p ->> 'texts_are_placeholders')::boolean, false),
            coalesce((p ->> 'is_youth_protected')::boolean, false))
    returning id into v_id;
    perform private.log_admin('gruppe_erstellt', 'group', v_id::text, jsonb_build_object('name', p ->> 'name'));
  else
    update public.groups g set
      category_id          = coalesce((p ->> 'category_id')::uuid, g.category_id),
      name                 = coalesce(p ->> 'name', g.name),
      short_description    = coalesce(p ->> 'short_description', g.short_description),
      info_text            = coalesce(p ->> 'info_text', g.info_text),
      rules                = coalesce(p ->> 'rules', g.rules),
      access               = coalesce((p ->> 'access')::public.group_access, g.access),
      posting              = coalesce(p ->> 'posting', g.posting),
      status               = coalesce((p ->> 'status')::public.group_status, g.status),
      searchable           = coalesce((p ->> 'searchable')::boolean, g.searchable),
      show_member_count    = coalesce((p ->> 'show_member_count')::boolean, g.show_member_count),
      announcement_receive = coalesce(p ->> 'announcement_receive', g.announcement_receive),
      bundesland           = coalesce(p ->> 'bundesland', g.bundesland),
      sort                 = coalesce((p ->> 'sort')::int, g.sort),
      logo_path            = coalesce(p ->> 'logo_path', g.logo_path),
      texts_are_placeholders = coalesce((p ->> 'texts_are_placeholders')::boolean, g.texts_are_placeholders),
      is_youth_protected   = coalesce((p ->> 'is_youth_protected')::boolean, g.is_youth_protected)
    where g.id = v_id;
    if not found then perform private.gs_fail('nicht_gefunden'); end if;
    perform private.log_admin('gruppe_geaendert', 'group', v_id::text, p - 'info_text' - 'rules');
  end if;
  return v_id;
end $$;

-- Gruppen-Admins dürfen Texte und Regeln IHRER Gruppe ändern
create or replace function public.update_group_texts(p_group uuid, p_short text, p_info text, p_rules text)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  if not private.can_manage_group(p_group) then perform private.gs_fail('keine_berechtigung'); end if;
  update public.groups set short_description = coalesce(p_short, short_description),
         info_text = coalesce(p_info, info_text), rules = coalesce(p_rules, rules),
         texts_are_placeholders = false
   where id = p_group;
  perform private.log_admin('gruppentexte_geaendert', 'group', p_group::text);
end $$;

create or replace function public.admin_save_category(p_id uuid, p_name text, p_description text, p_sort int, p_regional boolean)
returns uuid language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v_id uuid := p_id;
begin
  perform private.require_perm('groups.manage');
  if v_id is null then
    insert into public.group_categories (name, description, sort, is_regional)
    values (p_name, p_description, coalesce(p_sort, 0), coalesce(p_regional, false)) returning id into v_id;
  else
    update public.group_categories set name = coalesce(p_name, name), description = coalesce(p_description, description),
           sort = coalesce(p_sort, sort), is_regional = coalesce(p_regional, is_regional) where id = v_id;
  end if;
  perform private.log_admin('kategorie_gespeichert', 'category', v_id::text, jsonb_build_object('name', p_name));
  return v_id;
end $$;

-- Zusammenführen: Quelle wird archiviert, aktive Mitglieder werden übernommen.
-- Alte Nachrichten bleiben in der (archivierten) Quellgruppe, damit private
-- Inhalte nicht unbeabsichtigt einem anderen Personenkreis sichtbar werden.
create or replace function public.admin_merge_groups(p_source uuid, p_target uuid)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.require_perm('groups.manage');
  if p_source = p_target then perform private.gs_fail('ungueltig'); end if;
  insert into public.group_members (group_id, user_id, role, status)
  select p_target, user_id, 'member', 'active' from public.group_members
   where group_id = p_source and status = 'active'
  on conflict (group_id, user_id) do nothing;
  update public.groups set status = 'archived', merged_into = p_target where id = p_source;
  perform private.log_admin('gruppen_zusammengefuehrt', 'group', p_source::text, jsonb_build_object('ziel', p_target));
end $$;

create or replace function public.join_group(p_group uuid)
returns public.membership_status language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v_uid uuid := private.require_approved(); v_status public.membership_status; g public.groups;
begin
  select * into g from public.groups where id = p_group;
  if g.id is null or g.status <> 'active' or g.is_youth_protected or g.access = 'invite_only' then
    perform private.gs_fail('gruppe_nicht_beitretbar');
  end if;
  if exists (select 1 from public.group_members where group_id = p_group and user_id = v_uid and status = 'removed') then
    perform private.gs_fail('aus_gruppe_entfernt');
  end if;
  -- Bei Gruppen mit Freigabe entsteht eine Anfrage (Status 'pending'),
  -- die der Gruppen-Admin unter my_join_requests() sieht.
  v_status := private.gs_join(p_group, v_uid, false);
  return coalesce(v_status, (select status from public.group_members where group_id = p_group and user_id = v_uid));
end $$;

create or replace function public.leave_group(p_group uuid)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  if exists (select 1 from public.groups where id = p_group and is_announcement_channel) then
    perform private.gs_fail('ankuendigungen_nicht_verlassbar');
  end if;
  update public.group_members set status = 'left', role = 'member'
   where group_id = p_group and user_id = auth.uid() and status in ('active', 'pending');
  if not found then perform private.gs_fail('nicht_mitglied'); end if;
  delete from public.saved_messages s using public.messages m
   where s.message_id = m.id and m.group_id = p_group and s.user_id = auth.uid();
end $$;

create or replace function public.decide_join_request(p_group uuid, p_user uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  if not private.can_manage_group(p_group) then perform private.gs_fail('keine_berechtigung'); end if;
  update public.group_members set status = case when p_approve then 'active'::public.membership_status
                                               else 'rejected'::public.membership_status end,
         decided_by = auth.uid(), joined_at = now()
   where group_id = p_group and user_id = p_user and status = 'pending';
  if not found then perform private.gs_fail('nicht_gefunden'); end if;
  perform private.log_admin(case when p_approve then 'beitritt_freigegeben' else 'beitritt_abgelehnt' end,
                           'group', p_group::text, jsonb_build_object('user', p_user));
end $$;

create or replace function public.mark_group_read(p_group uuid)
returns void language sql security definer set search_path = public, private, pg_temp as $$
  update public.group_members set last_read_at = now()
   where group_id = p_group and user_id = auth.uid() and status = 'active';
$$;

create or replace function public.set_group_notifications(p_group uuid, p_level text, p_muted boolean)
returns void language sql security definer set search_path = public, private, pg_temp as $$
  update public.group_members set notify_level = coalesce(p_level, notify_level), self_muted = coalesce(p_muted, self_muted)
   where group_id = p_group and user_id = auth.uid();
$$;

-- Übersicht der eigenen Gruppen mit ungelesenen Nachrichten
create or replace function public.my_groups()
returns table (group_id uuid, name text, category text, logo_path text, role public.group_member_role,
               unread bigint, last_message_at timestamptz, self_muted boolean, is_announcement_channel boolean,
               group_status public.group_status)
language sql stable security definer set search_path = public, private, pg_temp as $$
  select g.id, g.name, c.name, g.logo_path, m.role,
         (select count(*) from public.messages x
           where x.group_id = g.id and x.status = 'published' and x.deleted_at is null
             and x.created_at > m.last_read_at and x.author_id is distinct from auth.uid()),
         (select max(x.created_at) from public.messages x where x.group_id = g.id and x.status = 'published'),
         m.self_muted, g.is_announcement_channel, g.status
    from public.group_members m
    join public.groups g on g.id = m.group_id
    join public.group_categories c on c.id = g.category_id
   where m.user_id = auth.uid() and m.status = 'active' and private.is_group_reader(g.id, auth.uid())
   order by g.is_announcement_channel desc, 7 desc nulls last, g.name
$$;

-- Gruppenverzeichnis für freigeschaltete Mitglieder
create or replace function public.group_directory()
returns table (id uuid, name text, short_description text, category_id uuid, category text, category_sort int,
               is_regional boolean, access public.group_access, status public.group_status, member_count bigint,
               my_status public.membership_status, texts_are_placeholders boolean, logo_path text,
               is_youth_protected boolean, sort int)
language sql stable security definer set search_path = public, private, pg_temp as $$
  select g.id, g.name, g.short_description, c.id, c.name, c.sort, c.is_regional, g.access, g.status,
         case when g.show_member_count then
           (select count(*) from public.group_members m where m.group_id = g.id and m.status = 'active') end,
         (select m.status from public.group_members m where m.group_id = g.id and m.user_id = auth.uid()),
         g.texts_are_placeholders, g.logo_path, g.is_youth_protected, g.sort
    from public.groups g join public.group_categories c on c.id = g.category_id
   where private.is_approved(auth.uid()) and g.status in ('active', 'closed')
   order by c.sort, g.sort, g.name
$$;

-- Für den Aufnahmeantrag: nur Namen und Kategorien (keine Inhalte)
create or replace function public.signup_group_choices()
returns table (id uuid, name text, category text, category_sort int, access public.group_access)
language sql stable security definer set search_path = public, private, pg_temp as $$
  select g.id, g.name, c.name, c.sort, g.access
    from public.groups g join public.group_categories c on c.id = g.category_id
   where auth.uid() is not null and g.status = 'active' and not g.is_youth_protected
     and g.access <> 'invite_only' and not g.auto_join
   order by c.sort, g.sort, g.name
$$;

-- ---------------------------------------------------------------------
-- 8. Nachrichten senden – mit mehrstufigem Spam-Schutz
-- ---------------------------------------------------------------------
create or replace function public.send_message(p_group uuid, p_body text, p_reply_to uuid default null)
returns table (message_id uuid, status public.message_status, notice text)
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare
  v_uid     uuid := private.require_approved();
  s         public.community_settings := private.gs_settings();
  g         public.groups;
  v_body    text := btrim(coalesce(p_body, ''));
  v_hash    text;
  v_new     boolean := private.is_new_member(v_uid);
  v_cls     record;
  v_score   int;
  v_reasons text[];
  v_status  public.message_status := 'published';
  v_count   int;
  v_limit   int;
  v_groups  int;
  v_authors int;
  v_id      uuid;
  v_notice  text := null;
  v_case    text := null;
  v_sev     text := 'medium';
begin
  select * into g from public.groups where id = p_group;
  if not private.is_group_reader(p_group, v_uid) or g.status <> 'active' then
    perform private.gs_fail('kein_zugriff');
  end if;
  if g.posting = 'admins' and not private.can_manage_group(p_group) then
    perform private.gs_fail('nur_admins_duerfen_schreiben');
  end if;
  if private.has_active_sanction(v_uid, 'mute', p_group) then perform private.gs_fail('stummgeschaltet'); end if;
  if v_body = '' then perform private.gs_fail('leere_nachricht'); end if;
  if char_length(v_body) > 4000 then perform private.gs_fail('nachricht_zu_lang'); end if;
  if p_reply_to is not null and not exists (select 1 from public.messages where id = p_reply_to and group_id = p_group) then
    perform private.gs_fail('antwort_ungueltig');
  end if;

  -- Stufe A: Nachrichtenfrequenz (bei neuen oder auffälligen Konten strenger)
  select count(*) into v_count from public.messages
   where author_id = v_uid and created_at > now() - interval '1 minute';
  v_limit := s.rate_per_minute;
  if v_new or exists (select 1 from public.moderation_cases c where c.subject_user_id = v_uid and c.kind = 'spam'
                        and c.created_at > now() - interval '24 hours') then
    v_limit := s.rate_per_minute_new;
  end if;
  if v_count >= v_limit then
    perform private.log_security('nachrichtenfrequenz', v_uid, 'info', jsonb_build_object('pro_minute', v_count));
    perform private.gs_fail('zu_schnell');
  end if;
  select count(*) into v_count from public.messages
   where author_id = v_uid and created_at > now() - interval '1 hour';
  if v_count >= s.rate_per_hour then
    perform private.log_security('nachrichtenfrequenz_stunde', v_uid, 'warning', jsonb_build_object('pro_stunde', v_count));
    perform private.gs_fail('zu_schnell');
  end if;

  -- Stufe B: Inhaltsprüfung
  select * into v_cls from private.classify_text(v_body);
  v_score := v_cls.score; v_reasons := v_cls.reasons;

  -- Stufe C: identische Massennachrichten (gruppenübergreifend / mehrere Konten)
  v_hash := private.content_fingerprint(v_body);
  if char_length(v_body) >= 25 then
    select count(distinct group_id) + case when bool_or(group_id = p_group) then 0 else 1 end
      into v_groups from public.messages
     where author_id = v_uid and content_hash = v_hash and created_at > now() - interval '24 hours';
    if coalesce(v_groups, 1) >= s.duplicate_group_limit then
      v_score := 100; v_reasons := v_reasons || text 'massennachricht_mehrere_gruppen'; v_case := 'spam'; v_sev := 'high';
    end if;
    select count(distinct author_id) into v_authors from public.messages
     where content_hash = v_hash and author_id <> v_uid and created_at > now() - interval '1 hour';
    if v_authors >= 2 then
      v_score := 100; v_reasons := v_reasons || text 'gleicher_text_mehrere_konten'; v_case := 'spam'; v_sev := 'high';
    end if;
  end if;

  -- Stufe D: Anfangsbeschränkung – Links neuer Mitglieder werden geprüft
  if v_new and v_body ~* '(https?://|www\.|[a-z0-9-]+\.(com|de|net|org|io|me|ly|info|biz|xyz)(/|\s|$))' then
    v_status := 'held'; v_reasons := v_reasons || text 'link_neues_mitglied';
    v_case := coalesce(v_case, 'link_review'); v_sev := case when v_case = 'spam' then 'high' else 'low' end;
  end if;

  -- Stufe E: offener Spam-Verdacht → weitere Beiträge vorläufig prüfen
  if exists (select 1 from public.moderation_cases c where c.subject_user_id = v_uid and c.kind = 'spam'
               and c.status in ('open', 'in_progress')) then
    v_status := 'held'; v_reasons := v_reasons || text 'offener_spamverdacht'; v_case := coalesce(v_case, 'spam');
  end if;

  if v_score >= s.hold_threshold then
    v_status := 'held';
    v_case := coalesce(v_case, 'held_message');
    v_sev := case when v_score >= 90 then 'high' else v_sev end;
  elsif v_score >= s.review_threshold and v_case is null then
    v_case := 'review_message'; v_sev := 'low';   -- veröffentlicht, aber Menschen schauen drauf
  end if;

  insert into public.messages (group_id, author_id, body, reply_to, status, moderation_score, moderation_reasons, content_hash)
  values (p_group, v_uid, v_body, p_reply_to, v_status, v_score, v_reasons, v_hash)
  returning id into v_id;

  if v_case is not null then
    insert into public.moderation_cases (kind, severity, group_id, message_id, subject_user_id, summary)
    values (v_case, v_sev, p_group, v_id, v_uid,
            'Automatische Prüfung (Punktzahl ' || v_score || '): ' || array_to_string(v_reasons, ', '));
    if v_case = 'spam' then
      perform private.log_security('spamverdacht', v_uid, 'warning',
        jsonb_build_object('gruende', v_reasons, 'gruppe', p_group));
    end if;
  end if;
  if v_status = 'held' then
    v_notice := 'Dein Beitrag wird kurz von der Moderation geprüft und danach freigegeben.';
  end if;

  update public.group_members set last_read_at = now() where group_id = p_group and user_id = v_uid;
  return query select v_id, v_status, v_notice;
end $$;

create or replace function public.edit_message(p_message uuid, p_body text)
returns public.message_status language plpgsql security definer set search_path = public, private, pg_temp as $$
declare m public.messages; v_cls record; v_body text := btrim(coalesce(p_body, ''));
        v_status public.message_status; s public.community_settings := private.gs_settings();
begin
  perform private.require_approved();
  select * into m from public.messages where id = p_message for update;
  if m.id is null or m.author_id <> auth.uid() or m.deleted_at is not null or m.status = 'removed' or m.is_official then
    perform private.gs_fail('keine_berechtigung');
  end if;
  if v_body = '' or char_length(v_body) > 4000 then perform private.gs_fail('ungueltige_nachricht'); end if;
  if private.has_active_sanction(auth.uid(), 'mute', m.group_id) then perform private.gs_fail('stummgeschaltet'); end if;
  select * into v_cls from private.classify_text(v_body);
  v_status := case when v_cls.score >= s.hold_threshold
                    or (private.is_new_member(auth.uid()) and v_body ~* '(https?://|www\.)') then 'held'
                   else m.status end;
  update public.messages set body = v_body, edited_at = now(), status = v_status,
         moderation_score = v_cls.score, moderation_reasons = v_cls.reasons, content_hash = private.content_fingerprint(v_body)
   where id = m.id;
  if v_status = 'held' and m.status <> 'held' then
    insert into public.moderation_cases (kind, severity, group_id, message_id, subject_user_id, summary)
    values ('held_message', 'medium', m.group_id, m.id, m.author_id,
            'Bearbeiteter Beitrag zurückgehalten: ' || array_to_string(v_cls.reasons, ', '));
  end if;
  return v_status;
end $$;

-- Eigene Nachricht löschen: Text wird sofort entfernt (auch aus dem Suchindex)
create or replace function public.delete_own_message(p_message uuid)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  update public.messages set body = null, title = null, deleted_at = now(), pinned = false
   where id = p_message and author_id = auth.uid() and deleted_at is null and not is_official;
  if not found then perform private.gs_fail('keine_berechtigung'); end if;
  delete from public.saved_messages where message_id = p_message;
  delete from public.message_reactions where message_id = p_message;
end $$;

create or replace function public.toggle_reaction(p_message uuid, p_emoji text)
returns boolean language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v_uid uuid := private.require_approved();
begin
  if not private.can_read_message(p_message, v_uid) then perform private.gs_fail('kein_zugriff'); end if;
  if p_emoji not in ('👍', '❤️', '🤗', '💪', '🙏', '😊', '😢', '💡') then perform private.gs_fail('reaktion_ungueltig'); end if;
  delete from public.message_reactions where message_id = p_message and user_id = v_uid and emoji = p_emoji;
  if found then return false; end if;
  insert into public.message_reactions (message_id, user_id, emoji) values (p_message, v_uid, p_emoji);
  return true;
end $$;

create or replace function public.toggle_saved(p_message uuid)
returns boolean language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v_uid uuid := private.require_approved();
begin
  delete from public.saved_messages where message_id = p_message and user_id = v_uid;
  if found then return false; end if;
  if not private.can_read_message(p_message, v_uid) then perform private.gs_fail('kein_zugriff'); end if;
  insert into public.saved_messages (user_id, message_id) values (v_uid, p_message);
  return true;
end $$;

create or replace function public.pin_message(p_message uuid, p_pinned boolean)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v_group uuid;
begin
  select group_id into v_group from public.messages where id = p_message and deleted_at is null and status = 'published';
  if v_group is null or not private.can_manage_group(v_group) then perform private.gs_fail('keine_berechtigung'); end if;
  update public.messages set pinned = p_pinned where id = p_message;
  perform private.log_admin(case when p_pinned then 'angeheftet' else 'losgeloest' end, 'message', p_message::text);
end $$;

-- ---------------------------------------------------------------------
-- 9. Suche (Vorabversion: Nachrichten & Gruppenbeschreibungen)
-- SECURITY INVOKER: Row-Level Security filtert jedes Ergebnis.
-- Suchanfragen werden nicht gespeichert.
-- ---------------------------------------------------------------------
create or replace function public.search_content(p_query text, p_group uuid default null,
                                                 p_since timestamptz default null, p_limit int default 30)
returns table (kind text, id uuid, group_id uuid, group_name text, title text, snippet text,
               created_at timestamptz, is_official boolean, rank real)
language sql stable security invoker set search_path = public, private, pg_temp as $$
  with q as (select websearch_to_tsquery('german', left(coalesce(p_query, ''), 200)) as tsq)
  (select 'nachricht'::text, m.id, m.group_id, g.name, m.title,
          ts_headline('german', coalesce(m.body, ''), q.tsq,
                      'MaxWords=30, MinWords=10, StartSel=«, StopSel=», HighlightAll=false'),
          m.created_at, m.is_official, ts_rank(m.search, q.tsq)
     from public.messages m
     join public.groups g on g.id = m.group_id
     cross join q
    where m.search @@ q.tsq and g.searchable and m.status = 'published' and m.deleted_at is null
      and (p_group is null or m.group_id = p_group)
      and (p_since is null or m.created_at >= p_since))
  union all
  (select 'gruppe', g.id, g.id, g.name, g.name, g.short_description, g.created_at, false,
          ts_rank(to_tsvector('german', g.name || ' ' || g.short_description || ' ' || g.info_text), q.tsq)
     from public.groups g cross join q
    where to_tsvector('german', g.name || ' ' || g.short_description || ' ' || g.info_text) @@ q.tsq
      and g.searchable and g.status = 'active' and p_group is null)
  order by 9 desc, 7 desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100)
$$;

-- ---------------------------------------------------------------------
-- 10. Zentrale Ankündigungen / Multi-Gruppen-Posting
-- target_spec: {"announcement_channel":bool, "all":bool, "regional":bool,
--               "categories":[uuid], "groups":[uuid]}
-- ---------------------------------------------------------------------
create or replace function public.resolve_announcement_targets(p_spec jsonb)
returns table (group_id uuid, group_name text, category text, reason text)
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  perform private.require_perm('announcements.publish');
  return query
  with explicit as (
    select (jsonb_array_elements_text(coalesce(p_spec -> 'groups', '[]'::jsonb)))::uuid as gid
  ), cand as (
    select g.id, 'einzeln ausgewählt' as why, 1 as prio from public.groups g where g.id in (select gid from explicit)
    union all
    select g.id, 'Ankündigungsgruppe', 2 from public.groups g
     where coalesce((p_spec ->> 'announcement_channel')::boolean, false) and g.is_announcement_channel
    union all
    select g.id, 'alle Gruppen', 3 from public.groups g
     where coalesce((p_spec ->> 'all')::boolean, false) and g.announcement_receive = 'all'
    union all
    select g.id, 'alle regionalen Gruppen', 4 from public.groups g join public.group_categories c on c.id = g.category_id
     where coalesce((p_spec ->> 'regional')::boolean, false) and c.is_regional and g.announcement_receive = 'all'
    union all
    select g.id, 'Kategorie', 5 from public.groups g
     where g.category_id in (select (jsonb_array_elements_text(coalesce(p_spec -> 'categories', '[]'::jsonb)))::uuid)
       and g.announcement_receive = 'all'
  )
  select distinct on (g.id) g.id, g.name, c.name, cand.why
    from cand join public.groups g on g.id = cand.id join public.group_categories c on c.id = g.category_id
   where g.status = 'active'
     and (not g.is_youth_protected or (select youth_protection_concept_approved from public.community_settings where id))
   order by g.id, cand.prio;
end $$;

create or replace function public.save_announcement(p_id uuid, p_title text, p_body text, p_important boolean,
                                                    p_pin boolean, p_targets jsonb, p_scheduled_at timestamptz default null)
returns uuid language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v_id uuid := p_id; a public.announcements;
begin
  perform private.require_perm('announcements.publish');
  if v_id is null then
    insert into public.announcements (author_id, title, body, important, pin, target_spec, scheduled_at)
    values (auth.uid(), btrim(p_title), btrim(p_body), coalesce(p_important, false), coalesce(p_pin, false),
            coalesce(p_targets, '{}'::jsonb), p_scheduled_at)
    returning id into v_id;
  else
    select * into a from public.announcements where id = v_id for update;
    if a.id is null then perform private.gs_fail('nicht_gefunden'); end if;
    if a.status = 'withdrawn' then perform private.gs_fail('zurueckgezogen'); end if;
    update public.announcements set title = btrim(p_title), body = btrim(p_body),
           important = coalesce(p_important, important), pin = coalesce(p_pin, pin),
           target_spec = case when a.status = 'published' then target_spec else coalesce(p_targets, target_spec) end,
           scheduled_at = case when a.status = 'published' then scheduled_at else p_scheduled_at end,
           updated_at = now()
     where id = v_id;
    if a.status = 'published' then  -- bereits veröffentlichte Beiträge überall aktualisieren
      update public.messages set title = btrim(p_title), body = btrim(p_body), edited_at = now(),
             important = coalesce(p_important, important), pinned = coalesce(p_pin, pinned)
       where announcement_id = v_id and deleted_at is null and status = 'published';
    end if;
  end if;
  perform private.log_admin('ankuendigung_gespeichert', 'announcement', v_id::text);
  return v_id;
end $$;

create or replace function private.gs_publish_announcement(p_id uuid)
returns int language plpgsql security definer set search_path = public, private, pg_temp as $$
declare a public.announcements; t record; v_mid uuid; v_n int := 0;
begin
  select * into a from public.announcements where id = p_id for update;
  for t in select * from public.resolve_announcement_targets(a.target_spec) loop
    insert into public.announcement_targets (announcement_id, group_id) values (a.id, t.group_id)
    on conflict do nothing;
    if found then
      insert into public.messages (group_id, author_id, kind, title, body, is_official, important, pinned,
                                   announcement_id, content_hash)
      values (t.group_id, a.author_id, 'announcement', a.title, a.body, true, a.important, a.pin, a.id,
              private.content_fingerprint(a.body))
      returning id into v_mid;
      update public.announcement_targets set message_id = v_mid where announcement_id = a.id and group_id = t.group_id;
      v_n := v_n + 1;
    end if;
  end loop;
  update public.announcements set status = 'published', published_at = now(), updated_at = now() where id = a.id;
  return v_n;
end $$;

create or replace function public.publish_announcement(p_id uuid)
returns int language plpgsql security definer set search_path = public, private, pg_temp as $$
declare a public.announcements; v_n int;
begin
  perform private.require_perm('announcements.publish');
  select * into a from public.announcements where id = p_id for update;
  if a.id is null then perform private.gs_fail('nicht_gefunden'); end if;
  if a.status not in ('draft', 'scheduled') then perform private.gs_fail('bereits_veroeffentlicht'); end if;
  if not exists (select 1 from public.resolve_announcement_targets(a.target_spec)) then
    perform private.gs_fail('keine_zielgruppen');
  end if;
  if a.scheduled_at is not null and a.scheduled_at > now() then
    update public.announcements set status = 'scheduled' where id = a.id;
    perform private.log_admin('ankuendigung_geplant', 'announcement', a.id::text);
    return 0;
  end if;
  v_n := private.gs_publish_announcement(a.id);
  perform private.log_admin('ankuendigung_veroeffentlicht', 'announcement', a.id::text, jsonb_build_object('gruppen', v_n));
  return v_n;
end $$;

-- Für pg_cron (z. B. jede Minute): geplante Ankündigungen veröffentlichen
create or replace function private.ops_publish_due_announcements()
returns int language plpgsql security definer set search_path = public, private, pg_temp as $$
declare a record; v_n int := 0;
begin
  for a in select id from public.announcements where status = 'scheduled' and scheduled_at <= now() loop
    perform private.gs_publish_announcement(a.id); v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

create or replace function public.withdraw_announcement(p_id uuid)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.require_perm('announcements.publish');
  update public.announcements set status = 'withdrawn', withdrawn_at = now() where id = p_id and status <> 'withdrawn';
  if not found then perform private.gs_fail('nicht_gefunden'); end if;
  update public.messages set status = 'removed', pinned = false where announcement_id = p_id;
  update public.announcement_targets set status = 'withdrawn' where announcement_id = p_id;
  perform private.log_admin('ankuendigung_zurueckgezogen', 'announcement', p_id::text);
end $$;

-- ---------------------------------------------------------------------
-- 11. Meldungen, Moderation, Sanktionen, Überprüfungsanträge
-- ---------------------------------------------------------------------
create or replace function public.report_message(p_message uuid, p_reason text, p_note text default null)
returns uuid language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v_uid uuid := private.require_approved(); m public.messages; v_id uuid;
begin
  if not private.can_read_message(p_message, v_uid) then perform private.gs_fail('kein_zugriff'); end if;
  select * into m from public.messages where id = p_message;
  if m.author_id = v_uid then perform private.gs_fail('eigene_nachricht'); end if;
  if (select count(*) from public.reports where reporter_id = v_uid and created_at > now() - interval '1 hour') >= 20 then
    perform private.gs_fail('zu_viele_meldungen');
  end if;
  insert into public.reports (reporter_id, message_id, reason, note) values (v_uid, p_message, p_reason, p_note)
  returning id into v_id;
  insert into public.moderation_cases (kind, severity, group_id, message_id, subject_user_id, report_id, summary)
  values ('report', case when p_reason in ('bedrohung', 'betrug') then 'high' else 'medium' end,
          m.group_id, m.id, m.author_id, v_id, 'Meldung durch Mitglied: ' || p_reason);
  return v_id;
end $$;

create or replace function public.moderate_message(p_message uuid, p_action text, p_note text default null)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare m public.messages;
begin
  select * into m from public.messages where id = p_message for update;
  if m.id is null then perform private.gs_fail('nicht_gefunden'); end if;
  if p_action = 'approve' then
    if not private.can_remove_in_group(m.group_id) then perform private.gs_fail('keine_berechtigung'); end if;
    update public.messages set status = 'published' where id = m.id and status = 'held';
  elsif p_action = 'remove' then
    if not private.can_remove_in_group(m.group_id) then perform private.gs_fail('keine_berechtigung'); end if;
    update public.messages set status = 'removed', pinned = false where id = m.id;
    delete from public.saved_messages where message_id = m.id;
  else
    perform private.gs_fail('ungueltige_aktion');
  end if;
  update public.moderation_cases set status = 'resolved', resolved_by = auth.uid(), resolved_at = now(),
         resolution = case when p_action = 'approve' then 'freigegeben' else 'entfernt' end
                      || coalesce(': ' || p_note, '')
   where message_id = m.id and status in ('open', 'in_progress');
  update public.reports set status = 'resolved' where message_id = m.id and status in ('open', 'in_progress');
  perform private.log_admin('beitrag_' || p_action, 'message', m.id::text, jsonb_build_object('gruppe', m.group_id));
end $$;

create or replace function public.resolve_case(p_case uuid, p_status public.case_status, p_resolution text)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare c public.moderation_cases;
begin
  select * into c from public.moderation_cases where id = p_case for update;
  if c.id is null then perform private.gs_fail('nicht_gefunden'); end if;
  if not (private.can('reports.handle') or private.can('content.moderate')
          or (c.group_id is not null and private.can_moderate_group(c.group_id))) then
    perform private.gs_fail('keine_berechtigung');
  end if;
  update public.moderation_cases set status = p_status, resolution = p_resolution,
         resolved_by = case when p_status in ('resolved', 'dismissed') then auth.uid() end,
         resolved_at = case when p_status in ('resolved', 'dismissed') then now() end
   where id = c.id;
  if c.report_id is not null and p_status in ('resolved', 'dismissed') then
    update public.reports set status = p_status where id = c.report_id;
  end if;
  perform private.log_admin('fall_' || p_status, 'case', c.id::text);
end $$;

create or replace function public.issue_sanction(p_user uuid, p_type public.sanction_type, p_group uuid,
                                                 p_reason text, p_hours int default null)
returns uuid language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v_target public.profiles; v_actor public.profiles; v_id uuid;
begin
  select * into v_target from public.profiles where id = p_user;
  select * into v_actor from public.profiles where id = auth.uid();
  if v_target.id is null then perform private.gs_fail('nicht_gefunden'); end if;
  if v_target.community_role = 'founder' then perform private.gs_fail('gruender_geschuetzt'); end if;
  if p_user = auth.uid() then perform private.gs_fail('keine_berechtigung'); end if;
  if v_actor.community_role <> 'founder'
     and private.role_rank(v_target.community_role) >= private.role_rank(v_actor.community_role)
     and v_target.community_role not in ('member', 'new_member') then
    perform private.gs_fail('keine_berechtigung');
  end if;

  if p_type = 'community_ban' then
    perform private.require_perm('members.ban');
  elsif p_group is null then
    perform private.require_perm('members.manage');
  elsif p_type = 'group_removal' then
    if not private.can_manage_group(p_group) then perform private.gs_fail('keine_berechtigung'); end if;
    if exists (select 1 from public.group_members where group_id = p_group and user_id = p_user and role = 'group_admin')
       and not private.has_perm(auth.uid(), 'groups.manage') then
      perform private.gs_fail('keine_berechtigung');
    end if;
  else
    if not private.can_remove_in_group(p_group) then perform private.gs_fail('keine_berechtigung'); end if;
  end if;

  insert into public.sanctions (user_id, type, group_id, reason, issued_by, ends_at)
  values (p_user, p_type, case when p_type = 'community_ban' then null else p_group end, p_reason, auth.uid(),
          case when p_hours is not null then now() + make_interval(hours => p_hours) end)
  returning id into v_id;

  if p_type = 'community_ban' then
    update public.profiles set status = 'banned', updated_at = now() where id = p_user;
    update public.messages set status = 'held' where author_id = p_user and status = 'published'
       and created_at > now() - interval '24 hours'
       and exists (select 1 from public.moderation_cases c where c.subject_user_id = p_user and c.kind = 'spam');
    perform private.log_security('mitglied_gesperrt', p_user, 'warning', jsonb_build_object('von', auth.uid()));
  elsif p_type = 'group_removal' then
    update public.group_members set status = 'removed', role = 'member' where group_id = p_group and user_id = p_user;
  end if;
  perform private.log_admin('sanktion_' || p_type, 'profile', p_user::text,
    jsonb_build_object('gruppe', p_group, 'stunden', p_hours));
  return v_id;
end $$;

create or replace function public.lift_sanction(p_sanction uuid, p_reason text)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare s public.sanctions;
begin
  select * into s from public.sanctions where id = p_sanction and lifted_at is null for update;
  if s.id is null then perform private.gs_fail('nicht_gefunden'); end if;
  if s.type = 'community_ban' then perform private.require_perm('members.ban');
  elsif s.group_id is null then perform private.require_perm('members.manage');
  elsif not private.can_manage_group(s.group_id) then perform private.gs_fail('keine_berechtigung');
  end if;
  update public.sanctions set lifted_at = now(), lifted_by = auth.uid(), lift_reason = p_reason where id = s.id;
  if s.type = 'community_ban' and not private.has_active_sanction(s.user_id, 'community_ban', null) then
    update public.profiles set status = 'approved' where id = s.user_id and status = 'banned';
  elsif s.type = 'group_removal' then
    update public.group_members set status = 'left' where group_id = s.group_id and user_id = s.user_id and status = 'removed';
  end if;
  perform private.log_admin('sanktion_aufgehoben', 'sanction', s.id::text);
end $$;

-- Mitglieder dürfen eine Überprüfung beantragen (auch im gesperrten Zustand)
create or replace function public.request_review(p_sanction uuid, p_message uuid, p_text text)
returns uuid language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v_id uuid;
begin
  if auth.uid() is null then perform private.gs_fail('nicht_angemeldet'); end if;
  if p_sanction is not null and not exists (select 1 from public.sanctions where id = p_sanction and user_id = auth.uid()) then
    perform private.gs_fail('nicht_gefunden');
  end if;
  if p_message is not null and not exists (select 1 from public.messages where id = p_message and author_id = auth.uid()) then
    perform private.gs_fail('nicht_gefunden');
  end if;
  if (select count(*) from public.appeals where user_id = auth.uid() and created_at > now() - interval '1 day') >= 3 then
    perform private.gs_fail('zu_viele_versuche');
  end if;
  insert into public.appeals (user_id, sanction_id, message_id, text) values (auth.uid(), p_sanction, p_message, p_text)
  returning id into v_id;
  insert into public.moderation_cases (kind, severity, subject_user_id, message_id, summary)
  values ('appeal', 'medium', auth.uid(), p_message, 'Antrag auf Überprüfung einer Moderationsentscheidung');
  return v_id;
end $$;

-- ---------------------------------------------------------------------
-- 12. Verwaltungsübersichten (aggregiert, ohne Gesundheitsdaten)
-- ---------------------------------------------------------------------
create or replace function public.admin_dashboard_stats()
returns jsonb language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  if not private.admin_session_ok() then perform private.gs_fail('zwei_faktor_erforderlich'); end if;
  if not (private.can('members.approve') or private.can('security.view') or private.can('groups.manage')) then
    perform private.gs_fail('keine_berechtigung');
  end if;
  return jsonb_build_object(
    'registriert',        (select count(*) from public.profiles),
    'freigeschaltet',     (select count(*) from public.profiles where status = 'approved'),
    'ausstehend',         (select count(*) from public.membership_applications where status in ('pending', 'needs_info')),
    'verdaechtig',        (select count(*) from public.membership_applications where status = 'suspicious'),
    'gesperrt',           (select count(*) from public.profiles where status = 'banned'),
    'aktive_gruppen',     (select count(*) from public.groups where status = 'active'),
    'offene_faelle',      (select count(*) from public.moderation_cases where status in ('open', 'in_progress')),
    'zurueckgehalten',    (select count(*) from public.messages where status = 'held' and deleted_at is null),
    'offene_meldungen',   (select count(*) from public.reports where status in ('open', 'in_progress')),
    'nachrichten_7_tage', (select count(*) from public.messages where created_at > now() - interval '7 days'),
    'sicherheitswarnungen_7_tage', (select count(*) from public.security_events
                                    where severity <> 'info' and created_at > now() - interval '7 days')
  );
end $$;

create or replace function public.admin_list_applications(p_status text default 'open')
returns table (id uuid, user_id uuid, email text, email_confirmed boolean, preferred_name text, heard_from text,
               motivation text, interests text[], status public.account_status, suspicion_score int,
               suspicion_reasons text[], admin_question text, applicant_answer text, created_at timestamptz,
               invited boolean)
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  perform private.require_perm('members.approve');
  return query
  select a.id, a.user_id, u.email::text, u.email_confirmed_at is not null, a.preferred_name, a.heard_from, a.motivation,
         a.interests, a.status, a.suspicion_score, a.suspicion_reasons, a.admin_question, a.applicant_answer,
         a.created_at, a.invite_id is not null
    from public.membership_applications a join auth.users u on u.id = a.user_id
   where (p_status = 'open' and a.status in ('pending', 'needs_info', 'suspicious'))
      or (p_status = 'all')
   order by a.status = 'suspicious', a.created_at;
end $$;

create or replace function public.admin_list_members(p_search text default null, p_status text default null)
returns table (id uuid, display_name text, status public.account_status, community_role public.community_role,
               created_at timestamptz, approved_at timestamptz, permissions text[], group_count bigint)
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  if not private.admin_session_ok() then perform private.gs_fail('zwei_faktor_erforderlich'); end if;
  if not (private.can('members.manage') or private.can('members.approve') or private.can('members.ban')) then
    perform private.gs_fail('keine_berechtigung');
  end if;
  return query
  select p.id, p.display_name, p.status, p.community_role, p.created_at, p.approved_at,
         coalesce((select array_agg(permission order by permission) from public.admin_permissions a where a.user_id = p.id), '{}'),
         (select count(*) from public.group_members m where m.user_id = p.id and m.status = 'active')
    from public.profiles p
   where (p_search is null or p.display_name ilike '%' || p_search || '%')
     and (p_status is null or p.status::text = p_status)
   order by private.role_rank(p.community_role) desc, p.display_name
   limit 500;
end $$;

-- Ausstehende Beitrittsanfragen der Gruppen, die ich verwalte
create or replace function public.my_join_requests()
returns table (group_id uuid, group_name text, user_id uuid, display_name text, requested_at timestamptz)
language sql stable security definer set search_path = public, private, pg_temp as $$
  select g.id, g.name, p.id, p.display_name, m.joined_at
    from public.group_members m join public.groups g on g.id = m.group_id join public.profiles p on p.id = m.user_id
   where m.status = 'pending' and private.can_manage_group(g.id)
   order by m.joined_at
$$;

-- Community-Einstellungen ändern (nur Gründer bzw. settings.manage)
create or replace function public.admin_update_settings(p jsonb)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.require_perm('settings.manage');
  if p ? 'youth_protection_concept_approved' and not private.is_founder(auth.uid()) then
    perform private.gs_fail('nur_gruender');
  end if;
  if p ? 'require_admin_mfa' and not private.is_founder(auth.uid()) then
    perform private.gs_fail('nur_gruender');
  end if;
  update public.community_settings c set
    registration_mode     = coalesce(p ->> 'registration_mode', c.registration_mode),
    new_member_days       = coalesce((p ->> 'new_member_days')::int, c.new_member_days),
    rate_per_minute       = coalesce((p ->> 'rate_per_minute')::int, c.rate_per_minute),
    rate_per_minute_new   = coalesce((p ->> 'rate_per_minute_new')::int, c.rate_per_minute_new),
    rate_per_hour         = coalesce((p ->> 'rate_per_hour')::int, c.rate_per_hour),
    hold_threshold        = coalesce((p ->> 'hold_threshold')::int, c.hold_threshold),
    review_threshold      = coalesce((p ->> 'review_threshold')::int, c.review_threshold),
    duplicate_group_limit = coalesce((p ->> 'duplicate_group_limit')::int, c.duplicate_group_limit),
    signup_burst_limit    = coalesce((p ->> 'signup_burst_limit')::int, c.signup_burst_limit),
    require_admin_mfa     = coalesce((p ->> 'require_admin_mfa')::boolean, c.require_admin_mfa),
    youth_protection_concept_approved = coalesce((p ->> 'youth_protection_concept_approved')::boolean,
                                                 c.youth_protection_concept_approved),
    updated_at = now()
  where c.id;
  perform private.log_admin('einstellungen_geaendert', 'settings', null, p);
end $$;

create or replace function public.admin_save_legal(p_key text, p_title text, p_body text)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.require_perm('settings.manage');
  insert into public.legal_documents (key, title, body, updated_by) values (p_key, p_title, p_body, auth.uid())
  on conflict (key) do update set title = excluded.title, body = excluded.body, version = legal_documents.version + 1,
     updated_at = now(), updated_by = auth.uid(), is_draft = true;
  if p_key = 'community_regeln' then
    update public.community_settings set rules_version = rules_version + 1 where id;
  end if;
  perform private.log_admin('rechtstext_geaendert', 'legal', p_key);
end $$;

-- Erneute Regelbestätigung nach wesentlicher Änderung
create or replace function public.accept_current_rules()
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v int := (private.gs_settings()).rules_version;
begin
  if auth.uid() is null then perform private.gs_fail('nicht_angemeldet'); end if;
  update public.profiles set rules_version_accepted = v where id = auth.uid();
  insert into public.consents (user_id, kind, version) values (auth.uid(), 'community_regeln', v);
end $$;

-- Öffentliche Basisinformationen (auch vor der Anmeldung)
create or replace function public.public_community_info()
returns jsonb language sql stable security definer set search_path = public, private, pg_temp as $$
  select jsonb_build_object('name', community_name, 'tagline', tagline, 'registration_mode', registration_mode,
                            'rules_version', rules_version)
    from public.community_settings where id
$$;

-- Eigene Daten exportieren (DSGVO Art. 15/20) – ohne fremde Inhalte
create or replace function public.export_my_data()
returns jsonb language sql stable security definer set search_path = public, private, pg_temp as $$
  select jsonb_build_object(
    'exportiert_am', now(),
    'profil', (select to_jsonb(p) from public.profiles p where p.id = auth.uid()),
    'einstellungen', (select to_jsonb(s) from public.user_settings s where s.user_id = auth.uid()),
    'antraege', (select coalesce(jsonb_agg(to_jsonb(a) - 'motivation_hash'), '[]') from public.membership_applications a where a.user_id = auth.uid()),
    'einwilligungen', (select coalesce(jsonb_agg(to_jsonb(c)), '[]') from public.consents c where c.user_id = auth.uid()),
    'gruppen', (select coalesce(jsonb_agg(jsonb_build_object('gruppe', g.name, 'status', m.status, 'seit', m.joined_at)), '[]')
                  from public.group_members m join public.groups g on g.id = m.group_id where m.user_id = auth.uid()),
    'nachrichten', (select coalesce(jsonb_agg(jsonb_build_object('gruppe', g.name, 'text', x.body, 'zeit', x.created_at, 'status', x.status)), '[]')
                      from public.messages x join public.groups g on g.id = x.group_id
                     where x.author_id = auth.uid() and x.deleted_at is null),
    'sanktionen', (select coalesce(jsonb_agg(to_jsonb(s) - 'issued_by' - 'lifted_by'), '[]') from public.sanctions s where s.user_id = auth.uid())
  ) where auth.uid() is not null
$$;
