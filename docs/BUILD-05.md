# Build 05 — Advanced chat experience

Previous Build 04 CI run 127 passed. Markdown renderer integration CI run 129 passed.

## Changes
- Pinned react-markdown 10.1.0 and remark-gfm 4.0.1 (MIT) for CommonMark, tables, lists, task lists and code blocks.
- Skip raw HTML; retain safe link transformation; block external inline image loading to avoid unwanted third-party requests. Code is displayed, never executed.
- Search locally stored conversations by title and message text; highlight active conversation.
- Follow streaming output near page bottom, pause following after scrolling away, and provide a jump-to-latest control.
- Waiting indicator respects reduced motion; message copy feedback and regeneration control.
- Keep and label partial replies on stop or interruption; preserve local-save failure feedback.
- No provider, database, secret or main-branch modifications.

## Verification
Run latest CI, then verify actual mobile and desktop rendering, tables and code copy, history search, scroll behavior, aborted streams and saved partial messages. Latest browser checks and live API tests remain required before merging main.
