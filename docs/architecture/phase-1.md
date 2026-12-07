# AbhiAI Phase 1

## Completed in foundation branch

- Next.js App Router + TypeScript foundation
- AI capability types
- Capability-aware model selection
- Task analysis
- Token budget optimizer
- Provider abstraction
- Model group catalog
- Initial Supabase schema migration

## Security boundary

Provider secrets are server-side only. The frontend never receives raw provider API keys.

## Important

The current connected Supabase project named Abhiai is inactive. This migration is therefore stored in GitHub but is not applied to that project.

## Next

1. Activate/create the intended Supabase project.
2. Apply and verify this migration.
3. Add secure provider-key storage.
4. Add admin authorization.
5. Add real provider adapters.
6. Add streaming chat route.
