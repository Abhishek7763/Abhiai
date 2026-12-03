# Builds 09–19 development checkpoint

Verified source checkpoint: 3996884adcba90a5834de11f2a81a6b280ae8e66, GitHub Actions run 227 (47112526761), 70 tests passed, 0 failed, Next.js compilation passed. All work on abhiai-v2; no main merge or production promotion.

| Build | Implementation | Remaining gates |
|---|---|---|
| 09 | Browser Hindi/English speech recognition, editable transcript, stop and TTS, voice orb | Actual mobile permissions/voice testing; no low-latency realtime or hands-free auto-loop |
| 10 | Authenticated Wikipedia search, up to 3 queries, numbered evidence and optional AI summary | Live API, source quality/citation verification; not full-web Deep Research |
| 11 | Local HTML/CSS editor, allowlisted inert static preview, sandboxed iframe, restrictive CSP, export | Browser security and visual tests; no JS/Python execution |
| 12 | AI proposes up to 5 steps; user approves each local calculator/text stats tool | Live planning tests; no autonomous external actions |
| 13 | User-managed local preference notes, opt-in private context | Browser persistence tests; not encrypted or cloud-synced memory |
| 14 | Server-verifies Supabase user against AI_OWNER_USER_ID, private cloud chat without second token | Configure owner ID and public key, test actual sign-in/logout, RLS and cross-user isolation |
| 15 | Separate text-only stateless demo, bounded message budget, database quota configuration check | Verify actual quota RPC, abuse/limits and cost policy before enabling |
| 16 | Authenticated boolean-only deployment readiness report | Actual admin session/settings verification |
| 17 | Next 15.5.29 and React/React DOM 19.2.9, no-store API headers, deferred document parser | Full dependency audit, penetration and performance tests; Next 15 support ending soon, plan 16 upgrade |
| 18 | Install availability, offline indicator, explicit waiting-worker update | Android install, offline behavior and safe update tests |
| 19 | PBKDF2 600k SHA-256 + AES-GCM 256-bit local backup including selected chats/images/optional notes, validation and additive IndexedDB import | Browser export/restore, wrong password, tampering, storage limits; cloud DB and project recovery not included |

## Configuration and blockers

Vercel preview project abhiai inspected: OPENROUTER_AUTO_DISCOVERY and AI_PUBLIC_GUEST are the only configured env variable names returned. Configure server-only OPENROUTER_API_KEY, independent AI_PREVIEW_TOKEN and AI_ADMIN_TOKEN (>=32 random characters each), and for owner mode AI_OWNER_USER_ID (UUID), NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Do not expose secret/service-role keys in frontend. Supabase read-only policy query returned permission denied; no database changes were made. Keep guest mode disabled until actual quota and isolation tests pass. No paid providers enabled.

Build 07 AI generation/prompt-based editing and Build 08 scanned PDF direct OCR, large document retrieval remain unfinished. Full browser functionality, live AI and security testing remain release gates. Original chat identity and layout retained. Do not call v2.0 stable until gates pass.
