-- Production Knowledge Engine: hybrid search + queue foundation.
alter table public.knowledge_chunks
  add column if not exists search_vector tsvector
  generated always as (to_tsvector('simple', coalesce(content,''))) stored;

create index if not exists knowledge_chunks_search_vector_gin
  on public.knowledge_chunks using gin(search_vector);

create index if not exists knowledge_chunks_document_chunk_idx
  on public.knowledge_chunks(document_id, chunk_index);

create table if not exists public.document_ingestion_queue (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.document_ingestion_jobs(id) on delete cascade,
  document_id uuid not null references public.knowledge_documents(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'queued' check(status in ('queued','processing','completed','failed')),
  attempts integer not null default 0,
  max_attempts integer not null default 5,
  next_attempt_at timestamptz not null default now(),
  locked_at timestamptz,
  locked_by text,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(job_id)
);

alter table public.document_ingestion_queue enable row level security;
revoke all on public.document_ingestion_queue from anon,authenticated;
grant select on public.document_ingestion_queue to authenticated;

create policy ingestion_queue_owner_read on public.document_ingestion_queue
for select to authenticated using(owner_id=(select auth.uid()));

create index if not exists ingestion_queue_ready_idx
  on public.document_ingestion_queue(status,next_attempt_at,created_at);

create or replace function public.claim_document_ingestion_job(worker_id text)
returns table(queue_id uuid,job_id uuid,document_id uuid,owner_id uuid,attempts integer)
language plpgsql
volatile
security invoker
set search_path=public
as $$
begin
  return query
  with candidate as (
    select q.id from public.document_ingestion_queue q
    where q.status='queued'
      and q.next_attempt_at <= now()
      and q.attempts < q.max_attempts
    order by q.created_at
    for update skip locked
    limit 1
  )
  update public.document_ingestion_queue q
  set status='processing',attempts=q.attempts+1,locked_at=now(),locked_by=worker_id,updated_at=now()
  from candidate
  where q.id=candidate.id
  returning q.id,q.job_id,q.document_id,q.owner_id,q.attempts;
end;
$$;

revoke all on function public.claim_document_ingestion_job(text) from public,anon,authenticated;

-- Hybrid RRF search. Permission is enforced by SECURITY INVOKER + knowledge RLS.
create or replace function public.hybrid_match_knowledge_chunks(
  query_embedding extensions.vector,
  query_text text,
  match_count integer default 8,
  filter_workspace_id uuid default null,
  filter_document_ids uuid[] default null
)
returns table(
  id uuid,document_id uuid,chunk_index integer,content text,metadata jsonb,
  similarity double precision,keyword_rank double precision,rrf_score double precision,document_name text
)
language sql
stable
security invoker
set search_path=public,extensions
as $$
with semantic as (
  select c.id,c.document_id,c.chunk_index,c.content,c.metadata,
    1-(c.embedding <=> query_embedding) similarity,
    row_number() over(order by c.embedding <=> query_embedding) as rank
  from public.knowledge_chunks c
  join public.knowledge_documents d on d.id=c.document_id
  where c.embedding is not null
    and (filter_workspace_id is null or d.workspace_id=filter_workspace_id)
    and (filter_document_ids is null or d.id=any(filter_document_ids))
  order by c.embedding <=> query_embedding
  limit least(greatest(match_count*4,20),100)
),
keyword as (
  select c.id,
    ts_rank_cd(c.search_vector,websearch_to_tsquery('simple',coalesce(query_text,''))) as keyword_rank,
    row_number() over(order by ts_rank_cd(c.search_vector,websearch_to_tsquery('simple',coalesce(query_text,''))) desc) as rank
  from public.knowledge_chunks c
  join public.knowledge_documents d on d.id=c.document_id
  where coalesce(query_text,'') <> ''
    and c.search_vector @@ websearch_to_tsquery('simple',query_text)
    and (filter_workspace_id is null or d.workspace_id=filter_workspace_id)
    and (filter_document_ids is null or d.id=any(filter_document_ids))
  order by keyword_rank desc
  limit least(greatest(match_count*4,20),100)
)
select s.id,s.document_id,s.chunk_index,s.content,s.metadata,s.similarity,
  coalesce(k.keyword_rank,0)::double precision keyword_rank,
  (1.0/(60+s.rank)+coalesce(1.0/(60+k.rank),0))::double precision rrf_score,
  d.name document_name
from semantic s
join public.knowledge_documents d on d.id=s.document_id
left join keyword k on k.id=s.id
order by rrf_score desc
limit greatest(1,least(match_count,50));
$$;

revoke all on function public.hybrid_match_knowledge_chunks(extensions.vector,text,integer,uuid,uuid[]) from public,anon;
grant execute on function public.hybrid_match_knowledge_chunks(extensions.vector,text,integer,uuid,uuid[]) to authenticated;
