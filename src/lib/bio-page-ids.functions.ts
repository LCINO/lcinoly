import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizeBioPageIds, type BioPageIdErrors } from "./bio-page-ids";

const inputSchema = z.object({
  folder_id: z.string().nullable().optional(),
  domain_id: z.string().nullable().optional(),
  folderSentinel: z.string().optional(),
});

/**
 * Server-side validation for the two UUID-typed fields on bio_pages.
 * Returns per-field error messages so the client can render them inline.
 * When both fields are unset (null/empty/sentinel) this returns
 * `{ ok: true, values: { folder_id: null, domain_id: null }, errors: {} }`.
 */
export const validateBioPageIds = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => inputSchema.parse(data))
  .handler(async ({ data }): Promise<{
    ok: boolean;
    values: { folder_id: string | null; domain_id: string | null };
    errors: BioPageIdErrors;
  }> => {
    return normalizeBioPageIds(data);
  });
