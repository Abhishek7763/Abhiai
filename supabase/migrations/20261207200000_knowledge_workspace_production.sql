create table if not exists public.embedding_configs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  base_url text not null,
  model text not null,
  secret_ref text not null,
  dimensions integer,
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.document_ingestion_jobs (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.knowledge_documents(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'queued' check (status in ('queued','processing','completed','failed')),
  attempt integer not null default 1,
  progress integer not null default 0 check (progress between 0 and 100),
  error_message text,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.document_processing_logs (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.knowledge_documents(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  stage text not null,
  status text not null check (status in ('started','completed','failed','warning')),
  message text,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);

alter table public.embedding_configs enable row level security;
alter table public.document_ingestion_jobs enable row level security;
alter table public.document_processing_logs enable row level security;

revoke all on public.embedding_configs from anon, authenticated;
revoke all on public.document_ingestion_jobs, public.document_processing_logs from anon;
grant select, insert, update on public.document_ingestion_jobs to authenticated;
grant select, insert on public.document_processing_logs to authenticated;

create policy embedding_configs_admin_read on public.embedding_configs
for select to authenticated using ((select public.is_admin()));

create policy ingestion_jobs_owner_read on public.document_ingestion_jobs
for select to authenticated using (owner_id=(select auth.uid()));

create policy ingestion_jobs_owner_insert on public.document_ingestion_jobs
for insert to authenticated with check (owner_id=(select auth.uid()));

create policy ingestion_jobs_owner_update on public.document_ingestion_jobs
for update to authenticated using (owner_id=(select auth.uid()))
with check (owner_id=(select auth.uid()));

create policy processing_logs_owner_read on public.document_processing_logs
for select to authenticated using (owner_id=(select auth.uid()));

create policy processing_logs_owner_insert on public.document_processing_logs
for insert to authenticated with check (owner_id=(select auth.uid()));

create index if not exists ingestion_jobs_document_created_idx
  on public.document_ingestion_jobs(document_id, created_at desc);
create index if not exists ingestion_jobs_owner_status_idx
  on public.document_ingestion_jobs(owner_id, status, created_at desc);
create index if not exists processing_logs_document_created_idx
  on public.document_processing_logs(document_id, created_at desc);

create or replace function public.validate_knowledge_embedding_dimension()
returns trigger
language plpgsql
security invoker
set search_path = public, extensions
as $$
declare expected integer;
begin
  if new.embedding is null then return new; end if;
  select dimensions into expected
  from public.embedding_configs
  where enabled = true and dimensions is not null
  order by updated_at desc
  limit 1;
  if expected is not null and vector_dims(new.embedding) <> expected then
    raise exception 'Embedding dimension mismatch: expected %, received %', expected, vector_dims(new.embedding);
  end if;
  return new;
end;
$$;

drop trigger if exists knowledge_embedding_dimension_guard on public.knowledge_chunks;
create trigger knowledge_embedding_dimension_guard
before insert or update of embedding on public.knowledge_chunks
for each row execute function public.validate_knowledge_embedding_dimension();

-- The vector column intentionally remains dimensionless until an embedding model is selected.
-- Once embedding_configs.dimensions is known, create a dimension-specific HNSW index:
-- create index knowledge_chunks_embedding_hnsw on public.knowledge_chunks
-- using hnsw ((embedding::vector(<DIMENSIONS>)) vector_cosine_ops);

-- Re-apply Storage policies idempotently. Private bucket access remains scoped to the uploader's folder;
-- server-side signed URLs are used after document-level RLS authorization for shared workspace members.
drop policy if exists "knowledge storage insert own folder" on storage.objects;
drop policy if exists "knowledge storage select own folder" on storage.objects;
drop policy if exists "knowledge storage delete own folder" on storage.objects;

create policy "knowledge storage insert own folder" on storage.objects
for insert to authenticated with check (
  bucket_id='abhiai-documents' and (storage.foldername(name))[1]=(select auth.uid()::text)
);
create policy "knowledge storage select own folder" on storage.objects
for select to authenticated using (
  bucket_id='abhiai-documents' and (storage.foldername(name))[1]=(select auth.uid()::text)
);
create policy "knowledge storage delete own folder" on storage.objects
for delete to authenticated using (
  bucket_id='abhiai-documents' and (storage.foldername(name))[1]=(select auth.uid()::text)
);
