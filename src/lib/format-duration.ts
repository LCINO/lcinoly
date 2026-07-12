/**
 * Format a positive integer number of seconds as a compact human string
 * ("42 seconds", "3 minutes", "2 minutes 5 seconds", "1 hour 12 minutes").
 * Rounds down to the leading two units.
 */
export function formatRetryAfter(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  if (s <= 0) return "a moment";
  if (s < 60) return `${s} ${s === 1 ? "second" : "seconds"}`;
  const m = Math.floor(s / 60);
  const rs = s % 60;
  if (m < 60) {
    if (rs === 0) return `${m} ${m === 1 ? "minute" : "minutes"}`;
    return `${m} ${m === 1 ? "minute" : "minutes"} ${rs} ${rs === 1 ? "second" : "seconds"}`;
  }
  const h = Math.floor(m / 60);
  const rm = m % 60;
  if (rm === 0) return `${h} ${h === 1 ? "hour" : "hours"}`;
  return `${h} ${h === 1 ? "hour" : "hours"} ${rm} ${rm === 1 ? "minute" : "minutes"}`;
}
