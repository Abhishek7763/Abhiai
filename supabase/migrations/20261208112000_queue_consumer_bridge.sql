create or replace function public.read_document_ingestion_messages(
  visibility_timeout_seconds integer default 120,
  batch_size integer default 5
)
returns table(
  msg_id bigint,
  read_ct bigint,
  enqueued_at timestamptz,
  vt timestamptz,
  message jsonb
)
language sql
volatile
security invoker
set search_path=public,pgmq
as $$
  select r.msg_id,r.read_ct,r.enqueued_at,r.vt,r.message
  from pgmq.read(
    'abhiai_document_ingestion',
    greatest(30,least(visibility_timeout_seconds,900)),
    greatest(1,least(batch_size,20))
  ) r
  where current_setting('request.jwt.claim.role', true) = 'service_role'
     or current_user = 'postgres';
$$;

create or replace function public.delete_document_ingestion_message(message_id bigint)
returns boolean
language sql
volatile
security invoker
set search_path=public,pgmq
as $$
  select case
    when current_setting('request.jwt.claim.role', true) = 'service_role'
      or current_user = 'postgres'
    then pgmq.delete('abhiai_document_ingestion', message_id)
    else false
  end;
$$;

create or replace function public.archive_document_ingestion_message(message_id bigint)
returns boolean
language sql
volatile
security invoker
set search_path=public,pgmq
as $$
  select case
    when current_setting('request.jwt.claim.role', true) = 'service_role'
      or current_user = 'postgres'
    then pgmq.archive('abhiai_document_ingestion', message_id)
    else false
  end;
$$;

revoke all on function public.read_document_ingestion_messages(integer,integer) from public,anon,authenticated;
revoke all on function public.delete_document_ingestion_message(bigint) from public,anon,authenticated;
revoke all on function public.archive_document_ingestion_message(bigint) from public,anon,authenticated;

grant execute on function public.read_document_ingestion_messages(integer,integer) to service_role;
grant execute on function public.delete_document_ingestion_message(bigint) to service_role;
grant execute on function public.archive_document_ingestion_message(bigint) to service_role;