# AbhiAI Provider System

The runtime now has a server-only provider registry.

Flow:
1. classify the request;
2. load enabled providers/models from Supabase;
3. read only a server-side secret reference from provider_keys;
4. resolve that reference from a server environment secret;
5. choose the highest-priority compatible model;
6. stream through the provider adapter.

Raw provider API keys are never stored in public.provider_keys and never sent to the browser.

The first runtime adapter remains OpenAI-compatible. Native provider adapters can be added later without changing the router contract.
