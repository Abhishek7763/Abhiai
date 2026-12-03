# Build 03 — API Control Center

Previous baseline: Build 02 CI run 117 passed at 85c419777ae8bc0f131d5b40b4c037dd37df6266.

## Changes
- Admin routing status now reflects actual strict free-only policy rather than AI_ALLOW_PAID.
- Configured models show vision capability and individual runtime health. Discovery readiness is distinct from verified model availability.
- Admin-only, same-origin, instance-rate-limited POST /api/admin/check-connection reads the configured OpenRouter key metadata using GET https://openrouter.ai/api/v1/key. No inference call, no key/label/user ID returned.
- Daily/monthly reported cost and remaining credit are monetary metadata, not remaining request quota. Account free tier is not a guarantee of zero cost.
- Existing encrypted provider settings retained; other providers remain blocked.
- Four additional unit tests use mocked responses.

## Release gates
Verify latest CI; then verify admin login/logout, existing encrypted settings, valid/missing/rejected API keys, free-model catalog, live chat/vision, fallback and mobile layout in a separate preview. Real provider account/key and billing configuration must be checked; do not enable other providers without appropriate no-billing safeguards. Runtime counters and rate limits are per-instance, not distributed. No production configuration, database or main branch changes were made.
