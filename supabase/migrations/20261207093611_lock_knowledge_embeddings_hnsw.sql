-- Live migration: lock Knowledge embeddings to verified Supabase gte-small (384d).
alter table public.knowledge_chunks
  alter column embedding type extensions.vector(384)
  using case when embedding is null then null else embedding::extensions.vector(384) end;

create index if not exists knowledge_chunks_embedding_hnsw_cosine
  on public.knowledge_chunks using hnsw (embedding vector_cosine_ops);

create or replace function public.hybrid_match_knowledge_chunks(
  query_embedding extensions.vector,
  query_text text,
  match_count integer default 8,
  filter_workspace_id uuid default null,
  filter_document_ids uuid[] default null
)
returns table(
  id uuid, document_id uuid, chunk_index integer, content text, metadata jsonb,
  similarity double precision, keyword_rank double precision, rrf_score double precision, document_name text
)
language sql stable security invoker
set search_path=public,extensions
set hnsw.iterative_scan='strict_order'
as $function$
with semantic as (
  select c.id,c.document_id,c.chunk_index,c.content,c.metadata,
    1-(c.embedding <=> query_embedding) similarity,
    row_number() over(order by c.embedding <=> query_embedding) rank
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
    ts_rank_cd(c.search_vector,websearch_to_tsquery('simple',coalesce(query_text,''))) keyword_rank,
    row_number() over(order by ts_rank_cd(c.search_vector,websearch_to_tsquery('simple',coalesce(query_text,''))) desc) rank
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
$function$;

analyze public.knowledge_chunks;
