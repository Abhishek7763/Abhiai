# Production document processing

## Processing flow
1. Browser uploads to the authenticated Next.js route.
2. File is detected and stored in the private abhiai-documents bucket.
3. A document ingestion job records queued/processing/completed/failed state.
4. Parser extracts text, metadata, tables and attachments.
5. OCR is a provider adapter for scanned PDF/image input.
6. Text is chunked and embeddings are generated server-side.
7. Chunks are stored in pgvector.
8. RAG retrieves only permission-approved chunks and packs them inside the Token Intelligence budget.
9. Chat returns source metadata in X-AbhiAI-RAG-Sources.

## Legacy DOC/PPT
DOC and PPT are detected but are not executed by the web process. The LegacyOfficeConverter interface is ready for an isolated worker/LibreOffice service. This prevents untrusted office binaries from becoming a server-process execution boundary.

## Vector index
The schema keeps the vector column dimensionless until an embedding model is selected. Once the model output dimension is validated, create a dimension-specific HNSW cosine index. Supabase recommends HNSW as the default vector index for production semantic search. Keep the configured embedding model consistent for ingestion and query embeddings.

## Security test plan
- Owner can list/read/delete their own documents.
- Workspace member can retrieve workspace documents.
- Non-member cannot retrieve workspace documents.
- A document ID from another user cannot be used to create a download URL.
- match_knowledge_chunks is SECURITY INVOKER, so document/chunk RLS remains active during vector retrieval.
- Provider and embedding secrets never leave server-side code.

## Failure/retry
A failed job records the stage and error message. Owners can retry from the document API. The retry path rebuilds chunks and embeddings and replaces the document's prior chunks.