import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const BUCKET = "user-media";
const TEN_YEARS = 60 * 60 * 24 * 365 * 10;

const pathSchema = z
  .string()
  .min(3)
  .max(512)
  .refine((p) => !p.includes("..") && !p.startsWith("/"), "Invalid path");

/** Verify a freshly-uploaded object, enforce settings/quota, and insert a media row. */
export const registerMediaUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        path: pathSchema,
        width: z.number().int().positive().max(20000).nullable().optional(),
        height: z.number().int().positive().max(20000).nullable().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { path } = data;

    if (!path.startsWith(`${userId}/`)) {
      throw new Error("You can only register your own uploads.");
    }

    const slash = path.lastIndexOf("/");
    const dir = path.slice(0, slash);
    const file = path.slice(slash + 1);

    const { data: listing, error: listErr } = await supabase.storage
      .from(BUCKET)
      .list(dir, { search: file, limit: 1 });
    if (listErr) throw new Error(listErr.message || "Could not verify upload.");
    const obj = listing?.find((o) => o.name === file);
    if (!obj) throw new Error("Uploaded file could not be found.");

    const size = (obj.metadata as { size?: number } | null)?.size ?? 0;
    const mime = (obj.metadata as { mimetype?: string } | null)?.mimetype ?? "";

    const cleanup = async () => {
      await supabase.storage.from(BUCKET).remove([path]);
    };

    // Fetch admin-configured settings.
    const { data: settings, error: settingsErr } = await supabase
      .from("media_settings")
      .select("*")
      .eq("id", true)
      .maybeSingle();
    if (settingsErr || !settings) {
      await cleanup();
      throw new Error("Media settings unavailable. Try again shortly.");
    }

    if (size > settings.max_file_size_bytes) {
      await cleanup();
      const mb = (settings.max_file_size_bytes / (1024 * 1024)).toFixed(0);
      throw new Error(`File is too large. Maximum allowed is ${mb} MB.`);
    }

    if (
      settings.allowed_mime_types.length > 0 &&
      !settings.allowed_mime_types.includes(mime)
    ) {
      await cleanup();
      throw new Error(`Unsupported file type: ${mime || "unknown"}.`);
    }

    // Adult-content filename blocklist (server-authoritative).
    if (settings.block_adult_content && settings.adult_keyword_blocklist.length > 0) {
      const lower = file.toLowerCase();
      const hit = settings.adult_keyword_blocklist.find((k) =>
        lower.includes(k.toLowerCase()),
      );
      if (hit) {
        await cleanup();
        throw new Error("This filename is not allowed by workspace policy.");
      }
    }

    // Quota check.
    const { data: usage, error: usageErr } = await supabase.rpc("get_media_usage", {
      _user_id: userId,
    });
    if (usageErr) {
      await cleanup();
      throw new Error("Could not check storage quota.");
    }
    const used = Number(usage?.[0]?.used_bytes ?? 0);
    const quota = Number(usage?.[0]?.quota_bytes ?? 0);
    if (quota > 0 && used + size > quota) {
      await cleanup();
      const remainMb = Math.max(0, (quota - used) / (1024 * 1024)).toFixed(1);
      throw new Error(`Not enough storage. ${remainMb} MB remaining.`);
    }

    // Sign URL.
    const { data: signed, error: signErr } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(path, TEN_YEARS);
    if (signErr || !signed?.signedUrl) {
      await cleanup();
      throw new Error(signErr?.message || "Could not generate URL.");
    }

    const expiresAt = new Date(Date.now() + TEN_YEARS * 1000).toISOString();

    const displayName = file.replace(/^[a-f0-9-]{36}-/i, "");

    const { data: row, error: insErr } = await supabase
      .from("media_files")
      .insert({
        user_id: userId,
        path,
        name: displayName,
        mime_type: mime,
        size_bytes: size,
        width: data.width ?? null,
        height: data.height ?? null,
        signed_url: signed.signedUrl,
        signed_url_expires_at: expiresAt,
      })
      .select("*")
      .single();
    if (insErr) {
      await cleanup();
      throw new Error(insErr.message || "Could not save media record.");
    }
    return row;
  });

export const renameMedia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        name: z.string().trim().min(1).max(200),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("media_files")
      .update({ name: data.name })
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteMedia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ id: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row, error: fetchErr } = await supabase
      .from("media_files")
      .select("path, user_id")
      .eq("id", data.id)
      .maybeSingle();
    if (fetchErr) throw new Error(fetchErr.message);
    if (!row || row.user_id !== userId) throw new Error("Not found.");
    await supabase.storage.from(BUCKET).remove([row.path]);
    const { error: delErr } = await supabase
      .from("media_files")
      .delete()
      .eq("id", data.id);
    if (delErr) throw new Error(delErr.message);
    return { ok: true };
  });

export const deleteManyMedia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ ids: z.array(z.string().uuid()).min(1).max(200) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: rows, error: fetchErr } = await supabase
      .from("media_files")
      .select("id, path, user_id")
      .in("id", data.ids);
    if (fetchErr) throw new Error(fetchErr.message);
    const owned = (rows ?? []).filter((r) => r.user_id === userId);
    if (owned.length === 0) return { ok: true, deleted: 0 };
    const paths = owned.map((r) => r.path);
    if (paths.length > 0) {
      await supabase.storage.from(BUCKET).remove(paths);
    }
    const ids = owned.map((r) => r.id);
    const { error: delErr } = await supabase
      .from("media_files")
      .delete()
      .in("id", ids);
    if (delErr) throw new Error(delErr.message);
    return { ok: true, deleted: ids.length };
  });

/** Admin: update settings. */
export const updateMediaSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        per_user_quota_bytes: z.number().int().min(0).max(1_099_511_627_776).optional(),
        max_file_size_bytes: z.number().int().min(1024).max(10_737_418_240).optional(),
        allowed_mime_types: z.array(z.string().min(1).max(100)).max(80).optional(),
        block_adult_content: z.boolean().optional(),
        adult_keyword_blocklist: z.array(z.string().min(1).max(50)).max(200).optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");
    const patch = {
      ...data,
      updated_at: new Date().toISOString(),
      updated_by: userId,
    };
    const { error } = await supabase
      .from("media_settings")
      .update(patch)
      .eq("id", true);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminMediaTopUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("admin_media_top_users", {
      _limit: 10,
    });
    if (error) throw new Error(error.message);
    return data ?? [];
  });
