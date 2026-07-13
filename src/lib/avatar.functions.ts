import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { AVATAR_ALLOWED_MIME, AVATAR_MAX_BYTES } from "./avatar-validation";

const AVATAR_BUCKET = "bio-backgrounds";

const inputSchema = z.object({
  path: z
    .string()
    .min(1)
    .max(512)
    // no traversal, no leading slash
    .refine((p) => !p.includes("..") && !p.startsWith("/"), "Invalid path"),
});

/**
 * Server-side verification of an avatar object the client just uploaded to
 * Supabase Storage. Confirms the object belongs to the caller and that its
 * size and MIME type match the shared avatar rules; if not, the object is
 * removed and the call throws with an inline-friendly message.
 */
export const verifyAvatarUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => inputSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { path } = data;
    const { userId, supabase } = context;

    // Path must live under the caller's own folder: "<userId>/..."
    if (!path.startsWith(`${userId}/`)) {
      throw new Error("You can only verify your own uploads.");
    }

    // List the exact object to read its metadata (size, mimetype).
    const slash = path.lastIndexOf("/");
    const dir = path.slice(0, slash);
    const file = path.slice(slash + 1);

    const { data: listing, error: listErr } = await supabase.storage
      .from(AVATAR_BUCKET)
      .list(dir, { search: file, limit: 1 });

    if (listErr) throw new Error(listErr.message || "Could not verify upload.");
    const obj = listing?.find((o) => o.name === file);
    if (!obj) throw new Error("Uploaded file could not be found.");

    const size = (obj.metadata as { size?: number } | null)?.size ?? 0;
    const mime = (obj.metadata as { mimetype?: string } | null)?.mimetype ?? "";

    const cleanup = async () => {
      await supabase.storage.from(AVATAR_BUCKET).remove([path]);
    };

    if (!AVATAR_ALLOWED_MIME.includes(mime as (typeof AVATAR_ALLOWED_MIME)[number])) {
      await cleanup();
      throw new Error("Unsupported file type. Use JPG, PNG or WebP.");
    }
    if (size > AVATAR_MAX_BYTES) {
      await cleanup();
      const mb = (size / (1024 * 1024)).toFixed(1);
      throw new Error(`File is ${mb} MB — maximum allowed is 5 MB.`);
    }

    // Bucket is private (workspace policy blocks public buckets), so return a
    // long-lived signed URL that renders in <img> tags without an auth header.
    const TEN_YEARS = 60 * 60 * 24 * 365 * 10;
    const { data: signed, error: signErr } = await supabase.storage
      .from(AVATAR_BUCKET)
      .createSignedUrl(path, TEN_YEARS);
    if (signErr || !signed?.signedUrl) {
      throw new Error(signErr?.message || "Could not generate avatar URL.");
    }
    return { publicUrl: signed.signedUrl };
  });
