## Fix: Active (hovered) bar should render as purple

The screenshot shows the highlighted column painting in a bright purple gradient rather than the current indigo. Right now `barVisualProps` (in `src/components/chart-bar.tsx`) reuses the same indigo gradient for the resting and `activeBar` fills, then just adds a brightness/saturate filter — which reads as "brighter indigo," not the purple in the reference.

### Change (single file: `src/components/chart-bar.tsx`)

1. Add a second gradient renderer alongside `BarGradient` that emits a purple/violet gradient for the active state, e.g. top `#C084FC` (violet‑400) → bottom `#7C3AED` (violet‑600), with the same top‑down orientation and full opacity.
2. In `BarGradient`, also emit that active gradient as `${id}-active` inside the same `<defs>` so no call site changes are needed.
3. In `barVisualProps`, change `activeBar.fill` from `url(#${gradientId})` to `url(#${gradientId}-active)`. Keep the rounded radius. Soften the filter so purple isn't washed out: drop `brightness/saturate`, keep a purple‑tinted drop shadow (e.g. `drop-shadow(0 8px 20px rgb(168 85 247 / 0.55))`).

### Scope

- Only `src/components/chart-bar.tsx`. No changes to `ClicksOverTimeCard.tsx`, tooltip cursor, or other tones.
- Applies automatically everywhere the shared bar is used (Dashboard, Analytics, per‑link) since all three go through `barVisualProps`.
- `violet`/`teal`/`amber` tones are untouched; only the default `indigo` tone's *active* state changes visually.

### Verification

After the edit, hover a bar on the Analytics "Clicks Over Time" chart — the active column should render as the purple gradient in the screenshot, with the tooltip and indigo cursor tint unchanged.