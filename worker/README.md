# AbhiAI Document Worker

This is the non-Vercel Node.js processing runtime for Knowledge/Document ingestion.

Architecture:

Supabase Storage
→ document_ingestion_queue
→ PGMQ
→ Supabase Edge Function `document-ingestion-consumer`
→ authenticated POST `/process`
→ this Node worker
→ parser/OCR/chunker
→ Supabase embedding endpoint
→ knowledge_chunks
→ HNSW/RAG

The worker is intentionally separate from the Next.js web application because PDF/DOCX/PPTX/XLSX/OCR processing is Node-oriented and should not be forced into an Edge runtime.

Required server-only environment:

- `SUPABASE_URL`
- `SUPABASE_SECRET_KEY` (or legacy service role key during migration)
- `SUPABASE_SECRET_KEY` must never be exposed to the browser.
- `ABHIAI_DOCUMENT_WORKER_SECRET`

The Edge consumer additionally needs:

- `ABHIAI_WORKER_URL=https://<worker-host>/process`
- `ABHIAI_WORKER_SECRET=<same secret>`

Do not commit any secret values.
