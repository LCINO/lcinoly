// Central config. Replace BASE_URL with a custom domain when ready — only this file needs to change.
export const BASE_URL =
  typeof window !== "undefined" ? window.location.origin : "";

export function buildShortUrl(shortCode: string): string {
  return `${BASE_URL}/${shortCode}`;
}
