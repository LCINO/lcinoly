// Shared avatar upload validation constants and helpers.
// Used by both client-side pre-upload checks and server-side verification.

export const AVATAR_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
export const AVATAR_ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"] as const;
export const AVATAR_ALLOWED_EXT = ["jpg", "jpeg", "png", "webp"] as const;

export type AvatarValidationError =
  | { code: "too_large"; message: string }
  | { code: "bad_type"; message: string };

export function validateAvatarFile(file: {
  size: number;
  type: string;
  name?: string;
}): AvatarValidationError | null {
  if (!AVATAR_ALLOWED_MIME.includes(file.type as (typeof AVATAR_ALLOWED_MIME)[number])) {
    return {
      code: "bad_type",
      message: "Unsupported file type. Use JPG, PNG or WebP.",
    };
  }
  if (file.size > AVATAR_MAX_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return {
      code: "too_large",
      message: `File is ${mb} MB — maximum allowed is 5 MB.`,
    };
  }
  return null;
}
