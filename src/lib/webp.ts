// Client-side helper: convert raster images (JPG/PNG) to WebP via <canvas>.
// SVG, GIF, existing WebP and non-image types are passed through unchanged.

const RASTER_CONVERTIBLE = new Set(["image/jpeg", "image/png"]);

export function shouldConvertToWebp(file: File): boolean {
  return RASTER_CONVERTIBLE.has(file.type);
}

export async function convertImageToWebp(
  file: File,
  quality = 0.9,
): Promise<{ file: File; converted: boolean }> {
  if (!shouldConvertToWebp(file)) return { file, converted: false };
  try {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { file, converted: false };
    ctx.drawImage(bitmap, 0, 0);
    const blob: Blob | null = await new Promise((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/webp", quality),
    );
    if (!blob) return { file, converted: false };
    // Guard against browsers that silently fall back to PNG.
    if (blob.type !== "image/webp") return { file, converted: false };
    const baseName = file.name.replace(/\.[^.]+$/, "");
    const webpFile = new File([blob], `${baseName}.webp`, {
      type: "image/webp",
      lastModified: Date.now(),
    });
    return { file: webpFile, converted: true };
  } catch {
    return { file, converted: false };
  }
}

export async function getImageDimensions(
  file: File,
): Promise<{ width: number; height: number } | null> {
  if (!file.type.startsWith("image/")) return null;
  try {
    const bitmap = await createImageBitmap(file);
    return { width: bitmap.width, height: bitmap.height };
  } catch {
    return null;
  }
}
