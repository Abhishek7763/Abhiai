# AbhiAI

AbhiAI is a modular, production-oriented AI platform created by Abhishek.

## Production architecture

- Next.js + TypeScript + React
- Vercel AI SDK
- Supabase Auth, Postgres, Storage, pgvector and queue infrastructure
- Provider System + Model Manager
- Capability-based routing with health-aware fallback
- Secure server-side provider secret boundary
- Admin-only control plane and audit logging
- Token Intelligence and model selection modes
- Document Intelligence with private storage, parsing/OCR, page-aware chunking, embeddings and hybrid RAG
- Node document worker + Supabase queue consumer
- Public runtime health endpoint: `/api/health`

## Runtime flow

User -> AbhiAI UI -> Task Analyzer -> Context Engine -> Token Optimizer -> Model Router -> Provider/Model -> Response

Documents -> Private Storage -> Ingestion Queue -> Node Worker -> Parser/OCR -> Page-aware Chunks -> Embeddings -> pgvector/RRF -> RAG Context

## Provider security

Provider credentials are never stored in source control. The database stores only provider/key references such as `OPENAI_API_KEY`, `GEMINI_API_KEY` and `OPENROUTER_API_KEY`. Real secret values must be configured only in the deployment environment.

## Vercel setup

Recommended unique Vercel project name:

`abhi-ai-platform`

Display/brand name can remain:

`AbhiAI`

Suggested Vercel project description:

> AbhiAI — a modular multi-provider AI platform with intelligent model routing, token-aware optimization, secure admin controls, document intelligence, OCR, embeddings and hybrid RAG.

Do not commit provider API keys, Supabase service-role keys, worker secrets, or other credentials to GitHub.

## Required environment configuration

At minimum, configure the Supabase public URL/key for the web application. Provider secrets are added only when real providers are connected. The document worker additionally requires its worker secret and the configured private storage/embedding environment.

## Development

```bash
npm install
npm run dev
npm run typecheck
npm test
npm run build
```

The production health check is available at:

`GET /api/health`

The current provider-system branch is designed to be deployed only after the Supabase environment and required secrets are configured.
