drop extension pg_net;
create extension pg_net with schema extensions;

revoke execute on function public.handle_new_user() from public,anon,authenticated;

create index if not exists document_ingestion_queue_document_idx
  on public.document_ingestion_queue(document_id,created_at desc);
create index if not exists document_ingestion_queue_owner_idx
  on public.document_ingestion_queue(owner_id,created_at desc);
create index if not exists document_processing_logs_owner_idx
  on public.document_processing_logs(owner_id,created_at desc);
create index if not exists knowledge_workspace_members_user_idx
  on public.knowledge_workspace_members(user_id,created_at desc);
create index if not exists knowledge_workspaces_owner_idx
  on public.knowledge_workspaces(owner_id,created_at desc);

drop index if exists public.knowledge_chunks_document_chunk_idx;