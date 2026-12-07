create or replace function public.set_document_ingestion_visibility(message_id bigint, visibility_seconds integer)
returns boolean
language plpgsql
volatile
security invoker
set search_path=public,pgmq
as $$
begin
  if current_setting('request.jwt.claim.role', true)<>'service_role' and current_user<>'postgres' then
    return false;
  end if;
  perform pgmq.set_vt('abhiai_document_ingestion',message_id,greatest(30,least(visibility_seconds,900)));
  return true;
end;
$$;

revoke all on function public.set_document_ingestion_visibility(bigint,integer) from public,anon,authenticated;
grant execute on function public.set_document_ingestion_visibility(bigint,integer) to service_role;