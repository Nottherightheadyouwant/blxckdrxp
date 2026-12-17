export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedImageMime = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const MAX_REFERENCE_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_WORK_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_REFERENCE_IMAGES_PER_BOOKING = 4;

const EXT_BY_MIME: Record<AllowedImageMime, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function detectImageMimeFromBytes(bytes: Uint8Array): AllowedImageMime | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // WEBP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

export async function validateUploadedImage(
  file: File,
  maxBytes: number = MAX_REFERENCE_IMAGE_BYTES
): Promise<
  | { ok: true; mime: AllowedImageMime; extension: string; buffer: Buffer }
  | { ok: false; error: string }
> {
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type as AllowedImageMime)) {
    return {
      ok: false,
      error: `Unsupported file type "${file.type}". Only JPEG, PNG, and WebP images are allowed.`,
    };
  }

  if (file.size <= 0 || file.size > maxBytes) {
    const mb = Math.round(maxBytes / (1024 * 1024));
    return {
      ok: false,
      error: `Image "${file.name}" exceeds the ${mb} MB limit or is empty.`,
    };
  }

  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  const detectedMime = detectImageMimeFromBytes(bytes);

  if (!detectedMime || detectedMime !== file.type) {
    return {
      ok: false,
      error: `File "${file.name}" failed image signature verification.`,
    };
  }

  return {
    ok: true,
    mime: detectedMime,
    extension: EXT_BY_MIME[detectedMime],
    buffer: Buffer.from(arrayBuffer),
  };
}
