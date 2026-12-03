# Build 07 — Local Image Studio (part 1)

- Build 06 CI run 144 passed at 04ec0aa59eb0c334352c271ea7fec9782246eabf.
- Added /studio: local JPEG/PNG/WebP adjustments (brightness, contrast, saturation, grayscale, rotation, flip, reset and export). No external inference or upload.
- Image file limit 15 MiB, decoded dimensions limited to 40 MP, working long edge up to 2400 pixels; Canvas filters depend on browser support. No AI generation, prompt editing or cloud gallery enabled.
- New Vercel project abhiai in the existing account, deployment dpl_8JMm85k5fdJBhYaxZAoFUXUuvsML READY from Build 06 commit. Vercel labeled first deployment production even though source ref is abhiai-v2; main branch unchanged.
- Preview configuration created: OPENROUTER_AUTO_DISCOVERY=true and AI_PUBLIC_GUEST=false. Actual production-labeled deployment has no API keys configured; configure the appropriate environment and redeploy.
- User should set OPENROUTER_API_KEY, AI_PREVIEW_TOKEN (random >=32 characters), AI_ADMIN_TOKEN (different random >=32 characters), OPENROUTER_AUTO_DISCOVERY=true and AI_PUBLIC_GUEST=false in Vercel, never share secrets in chat or source. No paid API enablement.
- Remaining gates: latest CI, browser image editor testing, live text/vision requests, free billing verification, owner authentication and Supabase setup. Do not merge main before release gates.
