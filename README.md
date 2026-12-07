# AbhiAI

AbhiAI is a modular AI platform created by Abhishek.

## Foundation

- Next.js + TypeScript
- React
- Tailwind CSS
- Vercel AI SDK
- Provider/model adapter architecture
- Server-side secret boundary
- Capability-based model routing

## Development

Install dependencies and run the local app:

npm install
npm run dev

Type-check before committing:

npm run typecheck

## Architecture direction

User -> AbhiAI UI -> Task Analyzer -> Context Engine -> Token Optimizer -> Model Router -> Provider/Model -> Response

The current branch is the foundation branch. Provider keys, Supabase persistence, authentication, document intelligence, voice, tools and advanced routing will be added as isolated modules.
