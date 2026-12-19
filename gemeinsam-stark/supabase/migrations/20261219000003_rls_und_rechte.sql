-- =====================================================================
-- Gemeinsam Stark – Row-Level Security und Rechtevergabe
-- Grundsatz: Standardmäßig ist alles verboten. Erlaubt wird nur, was
-- hier ausdrücklich steht. Schreibzugriffe auf sensible Tabellen laufen
-- ausschließlich über die geprüften Funktionen.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Rechte zurücksetzen
-- ---------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;

-- RLS überall aktivieren
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
    execute format('alter table public.%I force row level security', t.tablename);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 2. Lesezugriffe (SELECT) – zusätzlich durch Richtlinien eingeschränkt
-- ---------------------------------------------------------------------
grant select on public.profiles, public.user_settings, public.admin_permissions, public.invites,
  public.membership_applications, public.consents, public.group_categories, public.groups,
  public.group_members, public.messages, public.announcements, public.announcement_targets,
  public.message_reactions, public.saved_messages, public.message_attachments, public.moderation_rules,
  public.reports, public.moderation_cases, public.sanctions, public.appeals, public.security_events,
  public.audit_log, public.founder_transfers, public.blocked_email_domains, public.community_settings
  to authenticated;
grant select on public.legal_documents to anon, authenticated;

-- Eigene, unkritische Profil- und Einstellungsfelder dürfen direkt geändert werden.
-- Status, Rolle, Freigabe usw. sind NICHT freigegeben (Schutz vor Selbst-Hochstufung).
grant update (display_name, bio, bundesland, interests, avatar_path, show_bio, show_bundesland, show_online,
              show_read_receipts, allow_contact_requests, buddy_available)
  on public.profiles to authenticated;
grant update (theme, font_scale, energy_mode, reduced_stimuli, high_contrast, notify_level, quiet_from,
              quiet_to, lockscreen_preview, digest, home_layout)
  on public.user_settings to authenticated;

-- profiles
create policy profiles_self on public.profiles for select to authenticated using (id = auth.uid());
create policy profiles_admin on public.profiles for select to authenticated
  using (private.can('members.manage') or private.can('members.approve') or private.can('members.ban')
         or private.can('security.view'));
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- user_settings: nur die Person selbst
create policy settings_self on public.user_settings for select to authenticated using (user_id = auth.uid());
create policy settings_update_self on public.user_settings for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- admin_permissions
create policy perms_read on public.admin_permissions for select to authenticated
  using (user_id = auth.uid() or private.is_founder(auth.uid()));

-- invites: Token-Hashes nur für Berechtigte
create policy invites_read on public.invites for select to authenticated using (private.can('invites.create'));

-- membership_applications
create policy applications_self on public.membership_applications for select to authenticated
  using (user_id = auth.uid());
create policy applications_admin on public.membership_applications for select to authenticated
  using (private.can('members.approve'));

create policy consents_self on public.consents for select to authenticated using (user_id = auth.uid());

-- Kategorien und Gruppen: nur für freigeschaltete Mitglieder
create policy categories_read on public.group_categories for select to authenticated
  using (private.is_approved(auth.uid()));
create policy groups_read on public.groups for select to authenticated
  using (private.is_approved(auth.uid()) and (
           (status in ('active', 'archived') and not is_youth_protected)
           or private.is_group_reader(id, auth.uid())
           or private.can('groups.manage')));

-- group_members: eigene Mitgliedschaften; Gruppenleitung sieht ihre Gruppe
create policy members_self on public.group_members for select to authenticated using (user_id = auth.uid());
create policy members_group_admin on public.group_members for select to authenticated
  using (private.can_moderate_group(group_id) or private.can('members.manage'));

-- messages: nur Mitglieder lesbarer Gruppen; Zurückgehaltenes nur für Autor und Moderation
create policy messages_read on public.messages for select to authenticated
  using (deleted_at is null and (
           (status = 'published' and private.is_group_reader(group_id, auth.uid()))
           or (status = 'held' and author_id = auth.uid() and private.is_group_reader(group_id, auth.uid()))
           or private.can_moderate_group(group_id)));

create policy reactions_read on public.message_reactions for select to authenticated
  using (private.can_read_message(message_id, auth.uid()));
create policy saved_self on public.saved_messages for select to authenticated
  using (user_id = auth.uid() and private.can_read_message(message_id, auth.uid()));
create policy attachments_read on public.message_attachments for select to authenticated
  using (scan_status = 'clean' and private.can_read_message(message_id, auth.uid()));

-- Ankündigungsverwaltung
create policy announcements_admin on public.announcements for select to authenticated
  using (private.can('announcements.publish'));
create policy announcement_targets_admin on public.announcement_targets for select to authenticated
  using (private.can('announcements.publish'));

-- Moderation und Sicherheit
create policy rules_read on public.moderation_rules for select to authenticated
  using (private.can('content.moderate') or private.can('reports.handle') or private.can('security.view'));
create policy reports_read on public.reports for select to authenticated
  using (reporter_id = auth.uid() or private.can('reports.handle') or private.can('content.moderate'));
create policy cases_read on public.moderation_cases for select to authenticated
  using (private.can('reports.handle') or private.can('content.moderate') or private.can('security.view')
         or (kind = 'suspicious_signup' and private.can('members.approve'))
         or (group_id is not null and private.can_moderate_group(group_id)));
create policy sanctions_read on public.sanctions for select to authenticated
  using (user_id = auth.uid() or private.can('members.manage') or private.can('members.ban')
         or private.can('reports.handle') or (group_id is not null and private.can_moderate_group(group_id)));
create policy appeals_read on public.appeals for select to authenticated
  using (user_id = auth.uid() or private.can('reports.handle') or private.can('members.manage'));
create policy security_events_read on public.security_events for select to authenticated
  using (private.can('security.view'));
create policy audit_read on public.audit_log for select to authenticated
  using (private.is_founder(auth.uid()) and private.admin_session_ok() or private.can('security.view'));
create policy transfers_read on public.founder_transfers for select to authenticated
  using (from_user = auth.uid() or to_user = auth.uid());
create policy blocked_domains_read on public.blocked_email_domains for select to authenticated
  using (private.can('security.view'));
create policy settings_admin_read on public.community_settings for select to authenticated
  using (private.can('settings.manage') or private.can('security.view'));

create policy legal_read on public.legal_documents for select to anon, authenticated using (true);

-- ---------------------------------------------------------------------
-- 3. Öffentliche Mitgliederansicht – nur freigegebene Felder, nur für
--    Mitglieder, die eine Gruppe teilen (erschwert Datensammeln).
-- ---------------------------------------------------------------------
create or replace view public.member_profiles with (security_barrier = true) as
select p.id, p.display_name, p.avatar_path, p.community_role,
       case when p.show_bio then p.bio end as bio,
       case when p.show_bundesland then p.bundesland end as bundesland,
       p.show_online, p.allow_contact_requests
  from public.profiles p
 where p.status = 'approved'
   and private.is_approved(auth.uid())
   and (p.id = auth.uid()
        or exists (select 1 from public.group_members a join public.group_members b on a.group_id = b.group_id
                    join public.groups g on g.id = a.group_id and not g.is_announcement_channel
                    where a.user_id = auth.uid() and a.status = 'active'
                      and b.user_id = p.id and b.status = 'active')
        or private.can('members.manage'));
revoke all on public.member_profiles from anon, public;
grant select on public.member_profiles to authenticated;

-- ---------------------------------------------------------------------
-- 4. Funktionen für angemeldete Personen freigeben
-- ---------------------------------------------------------------------
grant execute on function
  public.submit_application(text, text, text, text[], boolean, uuid[], text, text),
  public.answer_application_question(text),
  public.decide_application(uuid, text, text),
  public.create_invite(int, int, text),
  public.revoke_invite(uuid),
  public.set_community_role(uuid, public.community_role),
  public.set_permission(uuid, text, boolean),
  public.set_group_role(uuid, uuid, public.group_member_role),
  public.initiate_founder_transfer(uuid),
  public.cancel_founder_transfer(),
  public.accept_founder_transfer(),
  public.admin_save_group(jsonb),
  public.update_group_texts(uuid, text, text, text),
  public.admin_save_category(uuid, text, text, int, boolean),
  public.admin_merge_groups(uuid, uuid),
  public.join_group(uuid),
  public.leave_group(uuid),
  public.decide_join_request(uuid, uuid, boolean),
  public.mark_group_read(uuid),
  public.set_group_notifications(uuid, text, boolean),
  public.my_groups(),
  public.group_directory(),
  public.signup_group_choices(),
  public.send_message(uuid, text, uuid),
  public.edit_message(uuid, text),
  public.delete_own_message(uuid),
  public.toggle_reaction(uuid, text),
  public.toggle_saved(uuid),
  public.pin_message(uuid, boolean),
  public.search_content(text, uuid, timestamptz, int),
  public.resolve_announcement_targets(jsonb),
  public.save_announcement(uuid, text, text, boolean, boolean, jsonb, timestamptz),
  public.publish_announcement(uuid),
  public.withdraw_announcement(uuid),
  public.report_message(uuid, text, text),
  public.moderate_message(uuid, text, text),
  public.resolve_case(uuid, public.case_status, text),
  public.issue_sanction(uuid, public.sanction_type, uuid, text, int),
  public.lift_sanction(uuid, text),
  public.request_review(uuid, uuid, text),
  public.admin_dashboard_stats(),
  public.admin_list_applications(text),
  public.admin_list_members(text, text),
  public.my_join_requests(),
  public.admin_update_settings(jsonb),
  public.admin_save_legal(text, text, text),
  public.accept_current_rules(),
  public.export_my_data()
to authenticated;

grant execute on function public.public_community_info() to anon, authenticated;

-- Schema "private": nur für Richtlinien nutzbar, nicht per API erreichbar.
revoke all on schema private from public, anon;
revoke execute on all functions in schema private from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.is_approved(uuid), private.is_founder(uuid), private.has_perm(uuid, text),
  private.can(text), private.admin_session_ok(), private.is_group_reader(uuid, uuid),
  private.can_moderate_group(uuid), private.can_manage_group(uuid), private.can_remove_in_group(uuid),
  private.can_read_message(uuid, uuid)
  to authenticated;
-- ops_* Funktionen (Gründer einrichten/wiederherstellen, geplante Ankündigungen)
-- sind ausschließlich im SQL-Editor bzw. per pg_cron als Datenbankeigentümer ausführbar.

-- ---------------------------------------------------------------------
-- 5. Echtzeit (Supabase Realtime beachtet RLS bei postgres_changes)
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.messages, public.message_reactions;
  end if;
end $$;
