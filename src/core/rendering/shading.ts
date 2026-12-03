/**
 * The GLB's base-colour texture is a flat fabric colour with baked shading (seams,
 * folds, hem shadows). We turn it into a grey "multiply" map normalized so the dominant
 * fabric tone becomes white: multiplying it over the customer's design keeps the baked
 * realism while the colours stay exactly what the customer picked.
 */
export function createShadingMap(
  source: CanvasImageSource & { width: number; height: number },
  { size = 1024, strength = 0.7 }: { size?: number; strength?: number } = {},
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0, size, size);
  const image = ctx.getImageData(0, 0, size, size);
  const data = image.data;

  // Luminance histogram → reference = 85th percentile (the clean fabric tone).
  const luminance = new Float32Array(size * size);
  const histogram = new Uint32Array(256);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const l = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    luminance[p] = l;
    histogram[Math.min(255, Math.round(l))]++;
  }
  let reference = 255;
  for (let l = 0, count = 0; l < 256; l++) {
    count += histogram[l];
    if (count >= luminance.length * 0.85) {
      reference = Math.max(l, 1);
      break;
    }
  }

  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const shade = Math.min(1, luminance[p] / reference);
    const value = Math.round(255 * (1 - strength * (1 - shade)));
    data[i] = data[i + 1] = data[i + 2] = value;
    data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}
