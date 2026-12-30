-- Gemeinsam Stark – Löschfrist für das Administrationsprotokoll
-- Vom Gründer am 30.12.2026 festgelegt: Einträge werden nach 36 Monaten gelöscht.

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

  delete from public.audit_log where created_at < now() - interval '36 months';
  get diagnostics n = row_count; v := v || jsonb_build_object('verwaltungsprotokoll', n);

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
