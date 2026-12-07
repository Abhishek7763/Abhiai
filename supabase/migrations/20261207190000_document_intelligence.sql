create extension if not exists vector with schema extensions;

create table if not exists public.knowledge_workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  created_at timestamptz not null default now()
);

create table if not exists public.knowledge_workspace_members (
  workspace_id uuid not null references public.knowledge_workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','editor','viewer')),
  created_at timestamptz not null default now(),
  primary key (workspace_id,user_id)
);

create table if not exists public.knowledge_documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  workspace_id uuid references public.knowledge_workspaces(id) on delete cascade,
  name text not null,
  mime_type text not null,
  file_type text not null,
  size_bytes bigint not null default 0,
  storage_path text not null unique,
  status text not null default 'processing' check (status in ('processing','ready','awaiting_embedding','failed')),
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  processed_at timestamptz
);

create table if not exists public.knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.knowledge_documents(id) on delete cascade,
  chunk_index integer not null,
  content text not null,
  metadata jsonb not null default '{}',
  embedding extensions.vector,
  created_at timestamptz not null default now(),
  unique(document_id,chunk_index)
);

create index if not exists knowledge_documents_owner_idx on public.knowledge_documents(owner_id,created_at desc);
create index if not exists knowledge_documents_workspace_idx on public.knowledge_documents(workspace_id,created_at desc);
create index if not exists knowledge_chunks_document_idx on public.knowledge_chunks(document_id,chunk_index);

alter table public.knowledge_workspaces enable row level security;
alter table public.knowledge_workspace_members enable row level security;
alter table public.knowledge_documents enable row level security;
alter table public.knowledge_chunks enable row level security;

revoke all on public.knowledge_workspaces,public.knowledge_workspace_members,public.knowledge_documents,public.knowledge_chunks from anon;
grant select,insert,update,delete on public.knowledge_workspaces,public.knowledge_workspace_members,public.knowledge_documents,public.knowledge_chunks to authenticated;

create policy knowledge_workspace_member_read on public.knowledge_workspaces
for select to authenticated using (
  owner_id = (select auth.uid()) or exists (
    select 1 from public.knowledge_workspace_members m
    where m.workspace_id = id and m.user_id = (select auth.uid())
  )
);

create policy knowledge_workspace_owner_insert on public.knowledge_workspaces
for insert to authenticated with check (owner_id = (select auth.uid()));

create policy knowledge_workspace_owner_update on public.knowledge_workspaces
for update to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));

create policy knowledge_workspace_owner_delete on public.knowledge_workspaces
for delete to authenticated using (owner_id=(select auth.uid()));

create policy knowledge_member_self_read on public.knowledge_workspace_members
for select to authenticated using (user_id=(select auth.uid()) or exists (
  select 1 from public.knowledge_workspaces w where w.id=workspace_id and w.owner_id=(select auth.uid())
));
create policy knowledge_member_owner_insert on public.knowledge_workspace_members
for insert to authenticated with check (exists (
  select 1 from public.knowledge_workspaces w where w.id=workspace_id and w.owner_id=(select auth.uid())
));
create policy knowledge_member_owner_delete on public.knowledge_workspace_members
for delete to authenticated using (exists (
  select 1 from public.knowledge_workspaces w where w.id=workspace_id and w.owner_id=(select auth.uid())
));

create policy knowledge_document_read on public.knowledge_documents
for select to authenticated using (
  owner_id=(select auth.uid()) or exists (
    select 1 from public.knowledge_workspace_members m
    where m.workspace_id=workspace_id and m.user_id=(select auth.uid())
  )
);
create policy knowledge_document_insert on public.knowledge_documents
for insert to authenticated with check (
  owner_id=(select auth.uid()) and (
    workspace_id is null or exists (
      select 1 from public.knowledge_workspace_members m
      where m.workspace_id=workspace_id and m.user_id=(select auth.uid()) and m.role in ('owner','editor')
    )
  )
);
create policy knowledge_document_update on public.knowledge_documents
for update to authenticated using (
  owner_id=(select auth.uid()) or exists (
    select 1 from public.knowledge_workspace_members m
    where m.workspace_id=workspace_id and m.user_id=(select auth.uid()) and m.role in ('owner','editor')
  )
) with check (owner_id=(select auth.uid()));
create policy knowledge_document_delete on public.knowledge_documents
for delete to authenticated using (owner_id=(select auth.uid()));

create policy knowledge_chunk_read on public.knowledge_chunks
for select to authenticated using (exists (
  select 1 from public.knowledge_documents d
  where d.id=document_id and (
    d.owner_id=(select auth.uid()) or exists (
      select 1 from public.knowledge_workspace_members m
      where m.workspace_id=d.workspace_id and m.user_id=(select auth.uid())
    )
  )
));
create policy knowledge_chunk_insert on public.knowledge_chunks
for insert to authenticated with check (exists (
  select 1 from public.knowledge_documents d where d.id=document_id and d.owner_id=(select auth.uid())
));
create policy knowledge_chunk_update on public.knowledge_chunks
for update to authenticated using (exists (
  select 1 from public.knowledge_documents d where d.id=document_id and d.owner_id=(select auth.uid())
)) with check (exists (
  select 1 from public.knowledge_documents d where d.id=document_id and d.owner_id=(select auth.uid())
));
create policy knowledge_chunk_delete on public.knowledge_chunks
for delete to authenticated using (exists (
  select 1 from public.knowledge_documents d where d.id=document_id and d.owner_id=(select auth.uid())
));

create or replace function public.match_knowledge_chunks(
  query_embedding extensions.vector,
  match_count integer default 8,
  filter_workspace_id uuid default null,
  filter_document_ids uuid[] default null
)
returns table (
  id uuid,
  document_id uuid,
  chunk_index integer,
  content text,
  metadata jsonb,
  similarity double precision,
  document_name text
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select
    c.id,c.document_id,c.chunk_index,c.content,c.metadata,
    1 - (c.embedding <=> query_embedding) as similarity,
    d.name as document_name
  from public.knowledge_chunks c
  join public.knowledge_documents d on d.id=c.document_id
  where c.embedding is not null
    and (filter_workspace_id is null or d.workspace_id=filter_workspace_id)
    and (filter_document_ids is null or d.id = any(filter_document_ids))
  order by c.embedding <=> query_embedding
  limit greatest(1,least(match_count,50));
$$;

revoke all on function public.match_knowledge_chunks(extensions.vector,integer,uuid,uuid[]) from public,anon;
grant execute on function public.match_knowledge_chunks(extensions.vector,integer,uuid,uuid[]) to authenticated;

create index if not exists knowledge_storage_path_idx on public.knowledge_documents(storage_path);

-- Storage bucket is created idempotently by the server using the Storage API.
-- Policies keep client-side uploads/downloads inside each authenticated user's folder.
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
