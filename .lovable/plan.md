## Fix: Midnight Indigo bar fill not rendering

**Cause**: In `src/components/chart-bar.tsx`, the `indigo` tone stops use space-separated CSS4 syntax (`rgb(129 140 248)` / `rgb(30 27 75)`). SVG `<stop stop-color>` doesn't reliably parse that form — the gradient resolves to no color, so bars render invisibly on the dark card. Only the tooltip cursor (a full-height translucent block) shows on hover, which is what screenshot 2 is actually displaying — not the bar itself.

**Change** (single file, `src/components/chart-bar.tsx`, `TONES.indigo` only):

- Top stop: `rgb(129 140 248)` → `#818CF8` (indigo-400)
- Bottom stop: `rgb(30 27 75)` → `#1E1B4B` (indigo-950)
- Keep opacities (1 / 0.95), keep the hover `activeBar` filter (brightness + indigo drop-shadow) untouched.

No other tones, no other files, no logic changes. After the fix, the 7d / 14d / 30d / 90d / Month / Quarter / Year bars all render with the Midnight Indigo gradient, and the hover state keeps the existing brightness+glow treatment.
