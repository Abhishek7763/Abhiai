# Build 06 — Image intelligence
Baseline Build 05 CI run 133 passed.
- Up to three JPEG/PNG/WebP images per API request, bounded by 1,400,000 base64 characters and existing request size limits.
- Browser-side decode, resize to at most 1800 pixels on the longer edge, adaptive JPEG compression to 440,000 base64 characters per image; source files up to 15 MiB. Compression can reduce small-text legibility; transparent backgrounds are flattened to white.
- Local image previews, removal, and recent conversation image context; newest images are prioritized. User can disable earlier images. Search omits previous image context.
- Image analysis stays restricted to private preview access; server checks guest authorization and selects only configured/discovered vision models. No paid provider added.
- Images persist in local browser chat history. Portable history backup intentionally exports text only. No cloud image storage introduced.
- Added mock regression tests for multi-image validation, context limits, vision routing, legacy single images and text-only export.
- Dedicated OCR (Hindi/English), live vision accuracy, actual browser compression, private workspace image integration and mobile verification are still pending.
- Main branch and production are unchanged.
