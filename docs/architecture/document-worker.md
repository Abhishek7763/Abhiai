# AbhiAI Production Document Worker

## Final architecture

The document system is intentionally split into three runtimes:
1. Next.js web runtime: auth, TUS upload, workspace/document UI, chat/RAG and admin.
2. Supabase control plane: Storage, PostgreSQL, pgvector, HNSW, keyword GIN, hybrid RRF, PGMQ and Edge Functions.
3. Dedicated Node document worker: PDF/DOC/DOCX/PPT/PPTX/XLS/XLSX parsing, OCR/conversion, chunking and embedding/index writes.

Flow:
Storage -> document row -> ingestion job -> PGMQ -> document-ingestion-consumer -> authenticated /process on Node worker -> parser/OCR -> chunks -> embed-text (gte-small, 384d) -> knowledge_chunks -> HNSW/keyword/hybrid retrieval.

## Required worker secrets
- SUPABASE_URL
- SUPABASE_SECRET_KEY
- ABHIAI_DOCUMENT_WORKER_SECRET
- Edge consumer: ABHIAI_WORKER_URL
- Edge consumer: ABHIAI_WORKER_SECRET

The secret key must never be a NEXT_PUBLIC_* variable.

## Cron/Vault activation

The current database has no Vault secrets and no Cron jobs, so production scheduling is deliberately not activated yet.

After the worker endpoint and credentials exist, store the project URL and an appropriate Edge Function credential in Vault. Supabase's current scheduling guidance uses Vault + pg_cron + pg_net for secure scheduled Edge Function calls.

Manual setup:

select vault.create_secret('<project-url>', 'project_url');
select vault.create_secret('<edge-function-key>', 'edge_function_key');

select cron.schedule(
  'abhiai-document-ingestion-consumer',
  '30 seconds',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/document-ingestion-consumer?batch=5&visibility=120',
    headers := jsonb_build_object('Content-Type','application/json','apikey',(select decrypted_secret from vault.decrypted_secrets where name = 'edge_function_key')),
    body := '{}'::jsonb,
    timeout_milliseconds := 10000
  );
  $$
);

Do not put real secret values in migrations or GitHub.

## Current safety rule

Embedding generation is fail-closed. If the embedding provider is missing, returns an incomplete batch, or returns a configured-dimension mismatch, ingestion fails instead of writing partially embedded chunks.

## Benchmark rule

A production benchmark requires real indexed documents. Until an authenticated test document is uploaded, no synthetic benchmark numbers should be reported.