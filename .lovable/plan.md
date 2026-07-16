# Plan: Distinguish Total vs Unique Clicks in Bar Charts

## Goal
Make it visually obvious which bars represent **Total clicks** vs **Unique clicks** on the "Clicks over time" chart across Dashboard, Analytics, and per-link pages. Keep the existing purple gradient as the identity color for Total; introduce a distinct second color for Unique.

## Color mapping
- **Total clicks** → purple gradient `#C084FC → #7C3AED` (current `indigo` tone, unchanged).
- **Unique clicks** → teal gradient `#5EEAD4 → #0D9488` (new `teal` tone stops, replacing the current placeholder teal in `TONES`).
- Hover/active state keeps the existing purple glow for Total; Unique gets its own brighter teal active gradient so hover still tells them apart.

Rationale: purple and teal are complementary on both light and dark surfaces, both pass contrast on the card background, and Unique is always ≤ Total so the shorter teal bar reads as a subset next to the taller purple bar.

## Changes

### 1. `src/components/chart-bar.tsx`
- Update `TONES.teal` to `{ top: "#5EEAD4", topOpacity: 1, bottom: "#0D9488", bottomOpacity: 1 }` at full opacity to match the solid-fill treatment we use for indigo.
- In `BarGradient`, emit the `${id}-active` gradient using the tone's own stops (currently hard-coded purple) so a teal bar hovers teal, not purple. Indigo tone keeps today's purple active gradient.

### 2. `src/components/ClicksOverTimeCard.tsx`
- Add optional props: `uniqueBarKey?: string`, `uniqueBarName?: string` (default "Unique").
- When `uniqueBarKey` is set, in the bar variant:
  - Render a second `<BarGradient id={uniqueGradientId} tone="teal" />` inside the same `<defs>`.
  - Render a second `<Bar dataKey={uniqueBarKey} name={uniqueBarName} {...barVisualProps(uniqueGradientId)} />` after the Total bar so Recharts groups them side-by-side per bucket.
  - Keep the existing `AccessibleBar` shape for both bars.
- Legend already picks up bar names automatically, so both series show with their colored swatches.

### 3. Wire it in at the three call sites
- `src/routes/_authenticated/dashboard.index.tsx`: pass `uniqueBarKey="uniqueClicks"` (data already carries it).
- `src/routes/_authenticated/dashboard.analytics.tsx`: same.
- `src/routes/_authenticated/dashboard.links.$linkId.index.tsx`: same, if the row shape includes `uniqueClicks`; otherwise leave single-bar.

### 4. Tests
- Extend `src/components/__tests__/chart-bar.test.tsx` with a case asserting `<BarGradient tone="teal" />` emits `#5EEAD4 → #0D9488` for both resting and `-active` gradients.

## Out of scope
- `MonthlyClicksChart.tsx` (area chart, already uses two distinguishable strokes) — no change.
- Tooltip / cursor styling.
- Other tones (`violet`, `amber`).

## Verification
- `bunx vitest run src/components/__tests__/chart-bar.test.tsx` passes.
- Visually: on the Analytics "Clicks over time" bar chart each bucket shows a taller purple Total bar next to a shorter teal Unique bar, with the legend labeling both.
