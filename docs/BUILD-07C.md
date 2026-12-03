# Build 07C — Original branding and background

- Recovered exact original `public/branding/abhiai-official-mark.svg` (12,226 bytes; Git blob c64beee543739412c65baf6dc934c588aa287260) from AbhiAI-main.zip. The UI now references this full source, not the temporary low-resolution rendition.
- Square SVG app icon and favicon derived from the official mark; manifest and offline cache version updated. Original separate 512px PNG icon and custom font files are not reinstalled in this build.
- Adapted the original Three.js Structure Flow particle geometry, camera, rotation, color and mask. 15,000 particles desktop; 5,000 on small screens with capped device pixel ratio and approximately 30 FPS. Stops in hidden tabs, reduced-motion mode and on context loss; graceful fallback without WebGL. Reload after changing reduced-motion preference if animation was disabled at initialization.
- No AI API, database, authentication or main-branch changes. Existing composer and previous functionality retained.
- Browser visual and GPU testing are required, particularly on Android. Preview deployment and CI must be verified separately; no stable release claim.
