-- =====================================================================
-- Gemeinsam Stark – Dateispeicher (Gruppenlogos) und Kontolöschung
-- =====================================================================

-- Privater Bucket: Zugriff nur über RLS bzw. kurzlebige signierte URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gruppenlogos', 'gruppenlogos', false, 1048576, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy "Gruppenlogos lesen: freigeschaltete Mitglieder" on storage.objects
  for select to authenticated using (bucket_id = 'gruppenlogos' and private.is_approved(auth.uid()));
create policy "Gruppenlogos hochladen: groups.manage" on storage.objects
  for insert to authenticated with check (bucket_id = 'gruppenlogos' and private.can('groups.manage'));
create policy "Gruppenlogos ändern: groups.manage" on storage.objects
  for update to authenticated using (bucket_id = 'gruppenlogos' and private.can('groups.manage'));
create policy "Gruppenlogos löschen: groups.manage" on storage.objects
  for delete to authenticated using (bucket_id = 'gruppenlogos' and private.can('groups.manage'));

-- Vorbereitung der Kontolöschung (aufgerufen von der Edge Function "konto-loeschen"
-- mit Service-Rolle). Eigene Nachrichtentexte werden entfernt, nicht nur anonymisiert.
create or replace function public.ops_delete_account_data(p_uid uuid)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  if exists (select 1 from public.profiles where id = p_uid and community_role = 'founder') then
    perform private.gs_fail('gruender_muss_zuerst_uebertragen');
  end if;
  update public.messages set body = null, title = null, deleted_at = now(), pinned = false
   where author_id = p_uid and not is_official;
  insert into public.security_events (kind, severity, details)
  values ('konto_geloescht', 'info', '{}'::jsonb);
end $$;
revoke execute on function public.ops_delete_account_data(uuid) from public, anon, authenticated;
grant execute on function public.ops_delete_account_data(uuid) to service_role;
