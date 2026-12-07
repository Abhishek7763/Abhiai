# AbhiAI Document Intelligence + Knowledge Engine

## Pipeline

Upload -> MIME/extension detection -> secure private Storage -> parser/OCR -> metadata/tables/charts/attachments -> chunking -> optional embeddings -> pgvector -> permission-aware retrieval -> token-budgeted RAG context -> existing chat router/provider stack.

### Supported now

- PDF: OfficeParser text extraction, metadata/attachments, OCR foundation for scanned pages.
- DOCX, XLSX, PPTX, CSV, Markdown, HTML: OfficeParser.
- XLS: node-xlsx legacy spreadsheet parsing.
- TXT, JSON, XML: native UTF-8 extraction.
- PNG/JPEG/WebP/GIF: OCR through the OfficeParser OCR path.
- DOC/PPT: detected and explicitly held for the future conversion-worker stage instead of pretending binary legacy parsing works.

OfficeParser is deliberately server-side because document parsing is an untrusted-input boundary. Its own parser applies decompression/resource limits; AbhiAI also caps uploads at 50 MB.

## Embeddings

The embedding adapter uses an OpenAI-compatible /embeddings endpoint and is server-only:

- ABHIAI_EMBEDDING_BASE_URL
- ABHIAI_EMBEDDING_API_KEY
- ABHIAI_EMBEDDING_MODEL

If embeddings are not configured, ingestion still stores parsed chunks and marks the document awaiting_embedding; chat continues normally without RAG.

## Security

- Private Storage bucket: abhiai-documents.
- Storage paths are scoped to the authenticated user ID.
- Knowledge tables use RLS.
- Workspace membership controls shared knowledge access.
- Retrieval is performed through a security invoker SQL function, so vector search stays inside the caller's RLS boundary.
- Provider/embedding secrets never reach the browser.

## RAG and token efficiency

The chat route accepts optional workspaceId and documentIds. Retrieval selects a small number of relevant chunks according to Token Saver/Balanced/Quality mode and packs only a bounded portion of the model input budget.

The existing provider router, health-aware fallback, persistent chat and Token Intelligence systems remain the source of truth for model selection and context limits.
