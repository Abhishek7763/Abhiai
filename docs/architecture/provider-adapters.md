# AbhiAI Provider Adapter Runtime

AbhiAI keeps provider credentials server-side and routes model requests through a provider adapter selected from the provider registry.

## Supported adapters

### Gemini

Set the provider slug to `gemini`.

The runtime normalizes these base URLs:
- `https://generativelanguage.googleapis.com`
- `https://generativelanguage.googleapis.com/v1beta`
- `https://generativelanguage.googleapis.com/v1beta/openai`

The Gemini OpenAI-compatible endpoint is used with Bearer authentication.

### OpenRouter

Set the provider slug to `openrouter`.

The runtime normalizes:
- `https://openrouter.ai`
- `https://openrouter.ai/api/v1`

OpenRouter uses an OpenAI-compatible Chat Completions API, so model keys are stored as provider/model slugs.

### Generic OpenAI-compatible

Any provider that exposes `/chat/completions` can use the `openai-compatible` adapter. Store its API base URL on the provider record and its model identifier on the model record.

## Provider key security

The `provider_keys.secret_ref` field stores only an environment-variable name, never the secret itself.

Example:

```text
secret_ref = ABHIAI_PROVIDER_GEMINI_PRIMARY_KEY
```

The actual key must exist only in the server environment:

```text
ABHIAI_PROVIDER_GEMINI_PRIMARY_KEY=...
```

Never put provider keys in:
- GitHub source files
- model records
- frontend code
- `NEXT_PUBLIC_*` variables
- localStorage
- request/response headers exposed to the browser

## Routing and fallback

The router first ranks compatible models from the requested model group using:
1. required capabilities
2. model priority
3. group-member priority
4. health
5. latency
6. error rate

It then appends compatible global models as fallback candidates.

A request can therefore try multiple models before a response is returned. Once streaming has started, a mid-stream provider failure is recorded as unhealthy but is not silently replayed, which avoids duplicate/partial assistant responses.

## Token usage

When the provider returns OpenAI-compatible usage data, AbhiAI captures:
- input/prompt tokens
- output/completion tokens
- total tokens

The values are written to `messages` and `usage_logs`. Providers that do not return usage in a streaming response currently record zero rather than inventing an estimate.

## Important setup

For Gemini and OpenRouter, create provider records with slugs exactly:
- `gemini`
- `openrouter`

Then add enabled provider-key references and enabled model records. Add the models to the desired model groups, especially `abhi-default`.

Do not hard-code current model names or free-tier assumptions into application code. Model availability and quotas change over time.
