# AbhiAI v2 — Build 02 checkpoint

Development branch: abhiai-v2. Do not merge to main before CI, preview, live API, free-only and access-control checks pass.

## Implemented
- Previous CI run 112 passed at be2ee5bf9722c5ea051d4b6a3e388c369c6df7e8.
- OpenRouter public model catalog discovery, opt-in via server-only OPENROUTER_AUTO_DISCOVERY=true.
- Explicit :free suffix, zero prompt/completion and other reported prices, text input/output, and image capability filtering for image requests.
- Existing configured preferences take priority. Up to three eligible models; otherwise no AI request.
- Existing manual model configuration remains the default. OPENROUTER_VISION_MODELS can list verified vision models; preserve OPENROUTER_VISION_MODEL compatibility.
- Gemini, Groq, NVIDIA, Cerebras and OpenAI remain blocked by the gateway until their billing/account restrictions are verified. Do not use AI_ALLOW_PAID to bypass the policy.
- Regression tests use mocked responses, not real provider credentials.

## Preview verification
1. Confirm a free-only OpenRouter account/key and a server-side key configuration.
2. Enable OPENROUTER_AUTO_DISCOVERY=true in preview only; use an existing configured preferred model if desired.
3. Verify catalog discovery, actual text streaming, image analysis, rate-limit fallback, stop behavior and no billed requests.
4. Confirm guest restrictions, owner access and no secrets in client responses. Guest mode currently supports text only.
5. Check provider catalog pricing and account restrictions; model metadata is not a guarantee of ongoing availability or account billing.
6. Keep main unchanged until all release gates pass.

No production credentials, deployments or databases were changed by this build.
