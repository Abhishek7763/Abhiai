# Build 04 — Premium chat workspace

## Baseline and repair
Build 03 run 123 passed 42 unit tests but failed Next.js compilation in app/admin/page.js. Repaired malformed JSX without removing diagnostics. Run 124 at b6c4ff1a92a2d26db4d277a49565ee7e0ea1f049 passed. Run 125 at f2b3083f274581799a7e4597b875e3efd23b1609 passed after the chat markup changes.

## Changes
- Original AbhiAI icon and CSS animated ring, reduced-motion support.
- New landing typography, prompt suggestions with composer focus, compact attachment and search controls.
- Dark/light design tokens, mobile sidebar backdrop and Escape dismissal, improved labels and touch targets.
- Retained chat streaming, stop, attachments, browser speech, history, import/export and existing routes.
- Typography uses Inter if locally available, then system fonts; no new external font download or package.
- CSS scoped to chat workspace; no production deployment or main branch changes.

## Remaining verification
Latest CI at CSS/checkpoint commit, actual preview rendering on phone and desktop, keyboard navigation and accessibility, attachment selection, streaming and real provider usage. Do not merge main until all required release gates pass. No paid APIs or secrets were added.
