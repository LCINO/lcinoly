import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { checkWebsiteDomain, type WebsiteDomainCheck } from "./website-domain";

/** Verifies one of the caller's domains and marks it verified when both checks pass. */
export const verifyWebsiteDomain = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }): Promise<WebsiteDomainCheck> => {
    // Row level security limits this to the caller's own domains.
    const { data: row, error } = await context.supabase
      .from("custom_domains")
      .select("domain")
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .single();
    if (error || !row) throw new Error("Domain not found.");

    const result = await checkWebsiteDomain(row.domain, data.id);
    if (result.dns && result.connected) {
      const { error: failed } = await context.supabase
        .from("custom_domains")
        .update({ verification_status: "verified" })
        .eq("id", data.id);
      if (failed) throw new Error(failed.message);
    }
    return result;
  });
