// Shared bucketing for the "Clicks over time" chart. Callers hand us raw
// click rows and a bucket size ("day" | "month" | "quarter" | "year") and
// get back a densely-filled series (every bucket in the window present,
// zero-filled when there's no data) with total + unique click counts per
// bucket. `date` is the short axis label; `fullDate` is the tooltip
// header. `uniqueClicks` collapses rows by `visitor_id` — a null id counts
// as a single anonymous unique per bucket (same convention as
// `useUniqueClicks`).
export type ClicksBucket = "day" | "month" | "quarter" | "year";

export type ClickInput = {
  clicked_at: string;
  ip_hash?: string | null;
};

export type BucketedRow = {
  date: string;
  fullDate: string;
  clicks: number;
  uniqueClicks: number;
};

const MONTH_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
const MONTH_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function fmtDay(d: Date): { short: string; full: string } {
  return {
    short: d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }),
    full: d.toLocaleDateString("en-GB", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
  };
}

/** Return the earliest date the chart should query for a given bucket. */
export function bucketSince(bucket: ClicksBucket, days: number, now: Date = new Date()): Date {
  const today = startOfDay(now);
  if (bucket === "day") {
    const s = new Date(today);
    s.setDate(today.getDate() - (days - 1));
    return s;
  }
  if (bucket === "month") {
    return new Date(today.getFullYear(), today.getMonth() - 11, 1);
  }
  if (bucket === "quarter") {
    const q = Math.floor(today.getMonth() / 3);
    return new Date(today.getFullYear(), (q - 7) * 3, 1);
  }
  // year — last 5 calendar years
  return new Date(today.getFullYear() - 4, 0, 1);
}

/** Bucket count rendered for a given bucket. */
export function bucketCount(bucket: ClicksBucket, days: number): number {
  if (bucket === "day") return days;
  if (bucket === "month") return 12;
  if (bucket === "quarter") return 8;
  return 5;
}

function bucketKey(d: Date, bucket: ClicksBucket): string {
  if (bucket === "day") return startOfDay(d).toISOString().slice(0, 10);
  if (bucket === "month") return `${d.getFullYear()}-${d.getMonth()}`;
  if (bucket === "quarter") {
    return `${d.getFullYear()}-Q${Math.floor(d.getMonth() / 3) + 1}`;
  }
  return `${d.getFullYear()}`;
}

function bucketLabels(d: Date, bucket: ClicksBucket): { short: string; full: string } {
  if (bucket === "day") return fmtDay(d);
  if (bucket === "month") {
    const y = d.getFullYear();
    const m = d.getMonth();
    return {
      short: `${MONTH_SHORT[m]} '${String(y).slice(2)}`,
      full: `${MONTH_LONG[m]} ${y}`,
    };
  }
  if (bucket === "quarter") {
    const q = Math.floor(d.getMonth() / 3) + 1;
    const y = d.getFullYear();
    return { short: `Q${q} '${String(y).slice(2)}`, full: `Q${q} ${y}` };
  }
  const y = d.getFullYear();
  return { short: `${y}`, full: `${y}` };
}

function stepBucket(d: Date, bucket: ClicksBucket, i: number): Date {
  const out = new Date(d);
  if (bucket === "day") out.setDate(d.getDate() + i);
  else if (bucket === "month") out.setMonth(d.getMonth() + i);
  else if (bucket === "quarter") out.setMonth(d.getMonth() + i * 3);
  else out.setFullYear(d.getFullYear() + i);
  return out;
}

export function bucketClicks(
  rows: ClickInput[],
  bucket: ClicksBucket,
  days: number,
  now: Date = new Date(),
): BucketedRow[] {
  const since = bucketSince(bucket, days, now);
  const count = bucketCount(bucket, days);
  const idx = new Map<string, number>();
  const uniques: Array<Set<string>> = [];
  const anonymousBuckets: Set<number> = new Set();
  const out: BucketedRow[] = [];

  for (let i = 0; i < count; i++) {
    const d = stepBucket(since, bucket, i);
    const key = bucketKey(d, bucket);
    const { short, full } = bucketLabels(d, bucket);
    idx.set(key, out.length);
    uniques.push(new Set<string>());
    out.push({ date: short, fullDate: full, clicks: 0, uniqueClicks: 0 });
  }

  for (const row of rows) {
    const d = new Date(row.clicked_at);
    const key = bucketKey(d, bucket);
    const i = idx.get(key);
    if (i === undefined) continue;
    out[i].clicks += 1;
    const id = row.ip_hash?.trim();
    if (id) uniques[i].add(id);
    else anonymousBuckets.add(i);
  }

  for (let i = 0; i < out.length; i++) {
    out[i].uniqueClicks = uniques[i].size + (anonymousBuckets.has(i) ? 1 : 0);
  }

  return out;
}
