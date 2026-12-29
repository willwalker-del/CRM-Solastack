CREATE OR REPLACE FUNCTION "public"."handle_contact_status_changed"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
  if coalesce(new.status, '') = '' or new.company_id is null then
    return new;
  end if;

  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return new;
  end if;

  update public.companies set status = new.status
  where id = new.company_id and status is distinct from new.status;
  return new;
end;
$$;

revoke all on function public.handle_contact_status_changed() from public, anon;
grant all on function public.handle_contact_status_changed() to authenticated;
grant all on function public.handle_contact_status_changed() to service_role;

-- Give a school the status its contact was just set to
create or replace trigger on_contact_status_changed
    after insert or update of status on public.contacts
    for each row execute function public.handle_contact_status_changed();
