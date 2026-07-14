# Media Library — Blueprint

A new dashboard page where each user can upload, preview, rename, and delete their own files (images, videos, SVGs, PDFs, etc.), see a live storage usage bar, and get automatic WebP conversion for JPG/PNG uploads. Admins configure the per-user quota, per-file size cap, allowed MIME types, and an adult-content block from the admin dashboard.

## 1. Storage bucket

- New **private** bucket `user-media` (created via `supabase--storage_create_bucket`).
- Object path convention: `<user_id>/<uuid>-<safe-filename>`.
- Served through **10-year signed URLs** (same pattern already used for avatars).
- RLS on `storage.objects`: users can `SELECT / INSERT / UPDATE / DELETE` only rows where `bucket_id = 'user-media'` AND `(storage.foldername(name))[1] = auth.uid()::text`.

## 2. New tables (Midnight Indigo, all with RLS + GRANTs)

**`media_files`** — one row per uploaded object
- `user_id`, `path` (unique), `name`, `mime_type`, `size_bytes`, `width`, `height`, `signed_url`, `signed_url_expires_at`
- Owner-only CRUD via RLS.

**`media_settings`** (singleton row, admin-managed)
- `per_user_quota_bytes` (default 500 MB)
- `max_file_size_bytes` (default 50 MB)
- `allowed_mime_types` (text[], default images/videos/pdf/svg)
- `block_adult_content` (bool, default true)
- Public SELECT (client needs it to validate before upload), admin-only UPDATE.

Per-user usage is computed by `sum(size_bytes)` from `media_files` in a `security definer` function `get_media_usage()`.

## 3. Dashboard page — `/dashboard/media`

Layout in the existing Midnight Indigo language (not a copy of Google Drive / Dropbox):

- **Usage ring + bar** at the top: `used / quota`, remaining, file count. Live-updates via realtime on `media_files`.
- **Uploader**: drag-and-drop zone + button. Multi-file. Shows per-file progress, MIME check, size check, adult-content check (client-side heuristic: filename + optional NSFW keyword list from `media_settings`; hard block is server-side on the record insert).
- **WebP toggle** in the uploader header — default **on**. Converts `image/jpeg` and `image/png` to `image/webp` in-browser via `<canvas>.toBlob('image/webp', 0.9)` before upload. SVG / GIF / already-WebP / videos / PDFs bypass conversion. Original filename is preserved with `.webp` suffix.
- **Grid**: thumbnails for images/video (poster frame), icon tiles for PDF/SVG/other. Each tile has a menu: Copy URL, Rename, Replace, Download, Delete.
- **Filters**: type (image / video / doc / other), search by name, sort by date/size/name.
- **Empty state** with a short "what you can upload" summary pulled from `media_settings`.

## 4. Upload flow

1. Client reads `media_settings` (cached) → validates MIME, size, filename against blocklist.
2. If image & WebP toggle on → convert via canvas.
3. Upload directly to Supabase Storage using the browser client (`user-media/<uid>/<uuid>-name`).
4. Call server fn `registerMediaUpload({ path })` — it re-`list()`s the object, verifies size + mime + ownership against `media_settings` (server-authoritative), enforces quota (`get_media_usage() + size <= per_user_quota_bytes`), enforces adult-content block, then inserts the `media_files` row and returns a signed URL.
5. On failure the server fn deletes the orphan object and throws an inline message. Same pattern as `verifyAvatarUpload`.

## 5. Admin dashboard — `/dashboard/admin/media`

New admin route under the existing `_admin` layout:
- Sliders / inputs for `per_user_quota_bytes` and `max_file_size_bytes` (MB units in UI).
- Multi-select chips for allowed MIME categories (Images, Videos, PDFs, SVG, Audio, Archives, Other).
- Toggle for `block_adult_content` + editable keyword blocklist.
- Read-only usage summary: top 10 users by storage, total project storage used.
- Saved via `updateMediaSettings` server fn gated by `has_role('admin')`.

## 6. Navigation & metadata

- New sidebar entry "Media" (Lucide `FolderOpen` or `Image` — TBD in build).
- Route file: `src/routes/_authenticated/dashboard.media.tsx`.
- Admin route: `src/routes/_authenticated/_admin/dashboard.admin.media.tsx`.
- Head title/description set per route.

## Technical section

- Files added:
  - `supabase/migrations/*` — bucket-less migration for `media_files`, `media_settings`, `get_media_usage()`, RLS, GRANTs, storage.objects policies.
  - Bucket via `supabase--storage_create_bucket("user-media", public=false)`.
  - `src/lib/media.functions.ts` — `registerMediaUpload`, `renameMedia`, `deleteMedia`, `getMediaUsage`, `listMedia`, `updateMediaSettings` (admin), `getMediaSettings`.
  - `src/lib/webp.ts` — canvas conversion helper (skip when unsupported / non-raster).
  - `src/components/MediaUploader.tsx`, `MediaGrid.tsx`, `MediaTile.tsx`, `MediaUsageRing.tsx`.
  - `src/routes/_authenticated/dashboard.media.tsx` — Query-based list + realtime subscription.
  - `src/routes/_authenticated/_admin/dashboard.admin.media.tsx`.
- Uploads use the browser `supabase.storage.from('user-media').upload(...)` (respects RLS); server fn does the authoritative post-upload verification and DB insert.
- Signed URLs cached in `media_files.signed_url` with a background refresh when `signed_url_expires_at < now() + 30d` (10-year expiry keeps this rare).
- Realtime: subscribe to `media_files` filtered by `user_id = auth.uid()` for live grid + usage bar updates.
- WebP conversion is skipped for `image/svg+xml`, `image/gif`, `image/webp`, and any non-image MIME. Alpha PNGs still convert (WebP supports alpha).
- No Node-only deps: canvas + `<video>` poster frame + Supabase JS only.

Confirm and I'll start with the migration + bucket, then wire the page.
