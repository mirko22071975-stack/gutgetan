-- Gemeinsam Stark – Korrektur: geplante Ankündigungen über die Zeitsteuerung (pg_cron)
--
-- Fehler (gefunden im Ende-zu-Ende-Test auf dem eigenen Server): Die Zeitsteuerung läuft ohne
-- angemeldete Person. Die Zielgruppen-Auflösung prüfte aber die Rechte der angemeldeten Person
-- und brach mit „nicht_angemeldet“ ab. Geplante Ankündigungen wurden deshalb nie veröffentlicht.
--
-- Lösung: Die Auflösung selbst liegt jetzt im internen Schema (ohne Rechteprüfung, von außen
-- nicht aufrufbar). Die öffentliche Funktion prüft weiterhin die Rechte. Die Zeitsteuerung prüft
-- vor dem Veröffentlichen, ob die verfassende Person das Recht noch besitzt.

create or replace function private.announcement_targets(p_spec jsonb)
returns table (group_id uuid, group_name text, category text, reason text)
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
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

create or replace function public.resolve_announcement_targets(p_spec jsonb)
returns table (group_id uuid, group_name text, category text, reason text)
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  perform private.require_perm('announcements.publish');
  return query select * from private.announcement_targets(p_spec);
end $$;

create or replace function private.gs_publish_announcement(p_id uuid)
returns int language plpgsql security definer set search_path = public, private, pg_temp as $$
declare a public.announcements; t record; v_mid uuid; v_n int := 0;
begin
  select * into a from public.announcements where id = p_id for update;
  for t in select * from private.announcement_targets(a.target_spec) loop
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

create or replace function private.ops_publish_due_announcements()
returns int language plpgsql security definer set search_path = public, private, pg_temp as $$
declare a record; v_n int := 0;
begin
  for a in select id, author_id from public.announcements
            where status = 'scheduled' and scheduled_at <= now() for update skip locked loop
    if private.has_perm(a.author_id, 'announcements.publish') then
      perform private.gs_publish_announcement(a.id); v_n := v_n + 1;
    else
      -- Recht wurde zwischenzeitlich entzogen: nicht veröffentlichen, zurück in den Entwurf
      update public.announcements set status = 'draft', updated_at = now() where id = a.id;
      perform private.log_security('geplante_ankuendigung_ohne_recht', a.author_id, 'warning',
                                   jsonb_build_object('announcement', a.id));
    end if;
  end loop;
  return v_n;
end $$;

revoke all on function private.announcement_targets(jsonb) from public, anon, authenticated;
revoke all on function private.ops_publish_due_announcements() from public, anon, authenticated;
