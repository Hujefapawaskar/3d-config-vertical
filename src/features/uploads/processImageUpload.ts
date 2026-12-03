import type { ImageAsset } from '@/core/model/configuration';
import type { DesignRules } from '@/core/model/product';
import { createId } from '@/lib/ids';
import { api } from '@/services/api';

/**
 * Turns a file chosen by the customer into an ImageAsset:
 *
 *  1. validates type and size against the product's upload rules;
 *  2. decodes it and renders a downscaled preview raster (≤ maxPreviewPx) that every
 *     renderer uses – the editor, the 3D texture and the PDF stay fast, and the draft
 *     stays small enough to autosave;
 *  3. uploads the untouched original to the uploads API – that is what production prints.
 *
 * SVG logos are rasterized at the full preview size (they are resolution-independent).
 */

export class UploadValidationError extends Error {
  override name = 'UploadValidationError';
}

const TYPE_LABELS: Record<string, string> = {
  'image/png': 'PNG',
  'image/jpeg': 'JPG',
  'image/webp': 'WebP',
  'image/svg+xml': 'SVG',
};

export function describeAcceptedTypes(rules: DesignRules['upload']): string {
  return rules.acceptedTypes.map((type) => TYPE_LABELS[type] ?? type).join(', ');
}

export function validateImageFile(file: File, rules: DesignRules['upload']): void {
  if (!rules.acceptedTypes.includes(file.type)) {
    throw new UploadValidationError(
      `"${file.name}" is not a supported image. Use ${describeAcceptedTypes(rules)}.`,
    );
  }
  if (file.size > rules.maxBytes) {
    const limit = Math.round(rules.maxBytes / (1024 * 1024));
    throw new UploadValidationError(`"${file.name}" is larger than ${limit} MB.`);
  }
}

async function decodeImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = 'async';
    image.src = url;
    await image.decode();
    return image;
  } catch {
    throw new UploadValidationError(`"${file.name}" could not be read as an image.`);
  } finally {
    // The decoded bitmap stays usable after the URL is revoked.
    URL.revokeObjectURL(url);
  }
}

/** Intrinsic size; SVGs without width/height fall back to their viewBox aspect ratio. */
async function intrinsicSize(
  file: File,
  image: HTMLImageElement,
): Promise<{ width: number; height: number }> {
  if (file.type !== 'image/svg+xml') return { width: image.naturalWidth, height: image.naturalHeight };
  const markup = await file.text();
  const viewBox = /viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(markup);
  if (viewBox) return { width: Number(viewBox[1]), height: Number(viewBox[2]) };
  return { width: image.naturalWidth || 1000, height: image.naturalHeight || 1000 };
}

function renderPreview(
  image: HTMLImageElement,
  size: { width: number; height: number },
  maxPx: number,
  vector: boolean,
): { dataUrl: string; width: number; height: number } {
  const longest = Math.max(size.width, size.height);
  // Rasters are never upscaled; vectors are rendered at the full preview size.
  const scale = vector ? maxPx / longest : Math.min(1, maxPx / longest);
  const width = Math.max(1, Math.round(size.width * scale));
  const height = Math.max(1, Math.round(size.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, width, height);

  // WebP keeps transparency at a fraction of PNG's size; browsers that cannot encode
  // WebP return a PNG instead, which is fine too.
  const dataUrl = canvas.toDataURL('image/webp', 0.92);
  return { dataUrl, width, height };
}

export async function processImageUpload(file: File, rules: DesignRules['upload']): Promise<ImageAsset> {
  validateImageFile(file, rules);
  const image = await decodeImage(file);
  const size = await intrinsicSize(file, image);
  const vector = file.type === 'image/svg+xml';
  const preview = renderPreview(image, size, rules.maxPreviewPx, vector);

  const upload = await api.uploads.upload(file, file.name);

  return {
    id: createId('ast'),
    name: file.name,
    mimeType: file.type,
    width: preview.width,
    height: preview.height,
    src: preview.dataUrl,
    originalUrl: upload.url,
    originalWidth: vector ? undefined : size.width,
    originalHeight: vector ? undefined : size.height,
    byteSize: upload.byteSize,
  };
}
