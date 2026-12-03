import { CanvasTexture, SRGBColorSpace } from 'three';

/**
 * The soft studio sweep behind the product – a white glow fading into the stage colour.
 * One definition for the screen (CSS, behind the transparent canvas) and for product shots
 * (canvas texture), so both look the same.
 */
const SWEEP_STOPS: ReadonlyArray<readonly [offset: number, color: string]> = [
  [0, '#ffffff'],
  [0.45, '#f3f5f8'],
  [1, '#e9edf2'],
];
const SWEEP_CENTER = { x: 0.5, y: 0.42 };

export const STUDIO_BACKDROP_CSS = `radial-gradient(circle at ${SWEEP_CENTER.x * 100}% ${SWEEP_CENTER.y * 100}%, ${SWEEP_STOPS.map(
  ([offset, color]) => `${color} ${offset * 100}%`,
).join(', ')})`;

/** The sweep as a background texture of the given pixel size (sRGB: shown untone-mapped). */
export function createStudioBackdropTexture(width: number, height: number): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is not available');
  const cx = width * SWEEP_CENTER.x;
  const cy = height * SWEEP_CENTER.y;
  // CSS "circle" gradients reach the farthest corner by default.
  const radius = Math.hypot(Math.max(cx, width - cx), Math.max(cy, height - cy));
  const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  SWEEP_STOPS.forEach(([offset, color]) => gradient.addColorStop(offset, color));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
