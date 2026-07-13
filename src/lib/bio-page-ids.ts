// Shared normalization + validation for the bio_pages UUID fields
// (folder_id, domain_id). Used by BioPageCard client code and by the
// `validateBioPageIds` server function, so client and server agree on what
// counts as valid.

export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type BioPageIdErrors = {
  folder_id?: string;
  domain_id?: string;
};

export type BioPageIdInput = {
  folder_id?: string | null;
  domain_id?: string | null;
  /** Sentinel value the folder <Select> uses to represent "no folder". */
  folderSentinel?: string;
};

export type BioPageIdResult = {
  ok: boolean;
  values: { folder_id: string | null; domain_id: string | null };
  errors: BioPageIdErrors;
};

function normalizeField(
  raw: string | null | undefined,
  opts: { sentinel?: string } = {},
): { value: string | null; error?: string } {
  if (raw == null) return { value: null };
  const trimmed = String(raw).trim();
  if (trimmed === "") return { value: null };
  if (opts.sentinel && trimmed === opts.sentinel) return { value: null };
  if (!UUID_RE.test(trimmed)) {
    return { value: null, error: "Must be a valid ID or left unset." };
  }
  return { value: trimmed };
}

/**
 * Normalize the two UUID-typed fields into either a real UUID string or
 * `null`, and collect any per-field errors. Empty strings and the folder
 * sentinel always become `null` — never sent to Postgres as `""`.
 */
export function normalizeBioPageIds(input: BioPageIdInput): BioPageIdResult {
  const folder = normalizeField(input.folder_id, { sentinel: input.folderSentinel });
  const domain = normalizeField(input.domain_id);

  const errors: BioPageIdErrors = {};
  if (folder.error) errors.folder_id = folder.error;
  if (domain.error) errors.domain_id = domain.error;

  return {
    ok: !folder.error && !domain.error,
    values: { folder_id: folder.value, domain_id: domain.value },
    errors,
  };
}
