import { isReservedCode } from "@/lib/agent/reserved";

// Shared validation + normalization for short codes / custom aliases.
//
// We allow Unicode letters, numbers, emoji and pictographs, plus `-` and `_`.
// We reject anything that would break URL routing (whitespace, control chars,
// and reserved URL characters).
//
// Every alias is NFC-normalized before validation and before insert/uniqueness
// checks, so visually-identical strings encoded differently (e.g. "é" as
// U+00E9 vs "e" + U+0301) collapse to the same stored value.

// Forbidden: whitespace, control chars, and URL-reserved / structural chars.
const FORBIDDEN_ALIAS_CHARS = /[\s\p{Cc}\p{Cf}/\\?#&=+%"'<>@:;,]/u;

export const ALIAS_MIN_CODEPOINTS = 1;
export const ALIAS_MAX_CODEPOINTS = 32;
export const ALIAS_MAX_BYTES = 128;

export function normalizeAlias(raw: string): string {
  return raw.normalize("NFC").trim();
}

export function codepointLength(s: string): number {
  // Array.from splits by code point (surrogate-pair safe). Not fully grapheme
  // aware, but good enough for a hard upper bound.
  return Array.from(s).length;
}

export function byteLength(s: string): number {
  return new TextEncoder().encode(s).length;
}

export type AliasValidation =
  | { ok: true; value: string }
  | { ok: false; error: string };

export function validateAlias(raw: string): AliasValidation {
  const value = normalizeAlias(raw);
  if (value.length === 0) {
    return { ok: false, error: "Alias cannot be empty" };
  }
  const cp = codepointLength(value);
  if (cp < ALIAS_MIN_CODEPOINTS) {
    return { ok: false, error: `Alias must be at least ${ALIAS_MIN_CODEPOINTS} character` };
  }
  if (cp > ALIAS_MAX_CODEPOINTS) {
    return { ok: false, error: `Alias must be at most ${ALIAS_MAX_CODEPOINTS} characters` };
  }
  if (byteLength(value) > ALIAS_MAX_BYTES) {
    return { ok: false, error: "Alias is too long" };
  }
  if (isReservedCode(value)) {
    return { ok: false, error: `"${value}" is reserved, please choose another alias` };
  }
  if (FORBIDDEN_ALIAS_CHARS.test(value)) {
    return {
      ok: false,
      error: "Alias cannot contain spaces or URL-reserved characters (/, ?, #, &, =, %, etc.)",
    };
  }
  return { ok: true, value };
}
