/** JPEG keeps the PDF small enough to attach to an order (PNG proofs are ~10× larger). */
const JPEG_QUALITY = 0.9;

/** Encodes a canvas as a JPEG data URL and frees its pixel buffer right away. */
export function canvasToJpeg(canvas: HTMLCanvasElement): string {
  const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
  // Large canvases otherwise hold their memory until garbage collection (notably on iOS).
  canvas.width = 0;
  canvas.height = 0;
  return dataUrl;
}

/** Re-encodes an image data URL as JPEG over a solid background (a transparent PNG becomes a compact JPEG). */
export async function flattenToJpeg(dataUrl: string, background: string): Promise<string> {
  if (dataUrl.startsWith('data:image/jpeg')) return dataUrl;
  const image = new Image();
  image.src = dataUrl;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is not available');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0);
  return canvasToJpeg(canvas);
}
