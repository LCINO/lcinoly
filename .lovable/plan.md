# Clicks Over Time — four upgrades

This touches the shared `ClicksOverTimeCard` plus all three call sites (dashboard home, analytics, per-link). Grouped by feature; each item lists the concrete change.

## 1. Accessibility (bars + chart region)

`src/components/ClicksOverTimeCard.tsx` and `src/components/chart-bar.tsx`:

- Wrap the `ResponsiveContainer` in a `<figure>` with `role="img"` and a dynamic `aria-label` summarizing the range (e.g. "Bar chart: 30 daily clicks totals, min 0, max 42, total 187").
- Render an `sr-only` `<table>` with `<caption>`, one row per bar (date + clicks + unique clicks), so screen-reader users get the raw numbers without navigating SVG.
- Per-bar: pass a `shape` function to `<Bar>` that renders `<g role="img" tabIndex={0} aria-label="03 Jul: 12 clicks (4 unique)">` around the rounded rect, plus a `:focus-visible` outline via a `<rect>` stroke.
- Add `focus-visible:outline` styles to the figure container.

## 2. Unique clicks in the tooltip

Data plumbing:

- Extend `ClicksSeriesRow` to allow an optional `uniqueClicks` field.
- `src/components/chart-clicks-tooltip.tsx` (`ClicksTooltip`): when the hovered row has `uniqueClicks`, show a second line "Unique: N" under Clicks.
- Each call site adds a second pass that groups distinct `visitor_id` per day and merges into the series:
  - `dashboard.analytics.tsx`: extend the existing clicks query select to `clicked_at, visitor_id`, bucket unique `visitor_id` per day.
  - `dashboard.links.$linkId.index.tsx`: same treatment on the per-link series.
  - `dashboard.index.tsx`: same on the aggregated dashboard series.
- If `visitor_id` is null for a row it's counted as a single anonymous unique per day (existing convention in `useUniqueClicks`).

## 3. Mouse-wheel zoom

New small hook + inline UI, no new deps:

- `src/components/ClicksOverTimeCard.tsx`: internal `useState<[number, number] | null>` for `[startIdx, endIdx]` into `data`. `null` = full range.
- Attach `onWheel` to the chart wrapper: wheel-up narrows the window around the cursor's x-position, wheel-down widens; clamps at `[0, data.length]` and minimum window of 3 points.
- Shift+wheel pans the window instead of zooming.
- Small "Reset zoom" pill appears (top-right of chart area) when zoomed; clicking clears state.
- Preserves page scroll: only calls `preventDefault` when the wheel event happens over the chart AND would actually change the window (avoids trapping scroll at the extremes).
- Passes the sliced `data` to `<BarChart>`/`<LineChart>` and updates the a11y summary + sr-only table to match the visible window.

## 4. Month / Quarter / Year pills

New aggregation modes alongside today's day pills. Implemented per call site since each owns its query:

- `ClicksOverTimeCard` gets an optional `bucket?: "day" | "month" | "quarter" | "year"` prop. It only affects axis label formatting and the sr-only table row labels — bucketing itself happens in the route (it owns the query).
- New shared helper `src/lib/clicks-bucketing.ts`:
  - `bucketClicks(rows: {clicked_at: string, visitor_id?: string|null}[], bucket, windowStart, windowEnd)` → `ClicksSeriesRow[]` with `date`, `fullDate`, `clicks`, `uniqueClicks`.
  - Label formats: month "Jul 2026", quarter "Q3 2026", year "2026".
- Each call site adds a `bucket` state alongside `range`:
  - Analytics: existing `Tabs` gains a second row of pills (Month / Quarter / Year). Selecting one switches `bucket` and widens the fetch window (Month=12 months, Quarter=8 quarters, Year=5 years). Day pills (7/14/30/90) still use `bucket="day"`.
  - Dashboard home + per-link: same pattern, same window defaults.
- `X-axis` label formatter reads `bucket` and picks the right stringifier.

## Technical notes

- Recharts `<Bar shape>`: return a `<g>` with an inner rounded `<path>`; keep the same `radius: [10,10,0,0]` and gradient fill so the visual doesn't shift.
- Zoom slicing happens after bucketing, so wheel-zoom works in every mode.
- Query windows for month+ modes will hit up to ~5 years × 10k row cap; we'll bump `.limit(50000)` for those and add an `order` index hint (existing `idx_clicks_link_clicked_at` covers it).
- Unique-clicks-per-day is computed client-side from the same rows we already fetch — no extra roundtrip except for the wider month/quarter/year windows.
- No schema changes, no new deps.

## Files edited

- `src/components/ClicksOverTimeCard.tsx`
- `src/components/chart-bar.tsx`
- `src/components/chart-clicks-tooltip.tsx`
- `src/lib/clicks-bucketing.ts` (new)
- `src/routes/_authenticated/dashboard.analytics.tsx`
- `src/routes/_authenticated/dashboard.index.tsx`
- `src/routes/_authenticated/dashboard.links.$linkId.index.tsx`

Confirm and I'll build it in one pass.
