import {
  CanvasTexture,
  ClampToEdgeWrapping,
  LinearFilter,
  LinearMipmapLinearFilter,
  SRGBColorSpace,
} from 'three';

/** A square 2D canvas laid out in the model's UV space, uploaded as a colour texture. */
export interface AtlasSurface {
  size: number;
  ctx: CanvasRenderingContext2D;
  texture: CanvasTexture;
  dispose(): void;
}

export function createAtlasSurface(size: number, anisotropy: number): AtlasSurface {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  // Every pixel is painted on each redraw, so an opaque context saves blending work.
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Canvas 2D is not available');

  const texture = new CanvasTexture(canvas);
  // glTF convention: UV v grows downwards like canvas rows, so the image is NOT flipped.
  texture.flipY = false;
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = ClampToEdgeWrapping;
  texture.wrapT = ClampToEdgeWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = anisotropy;

  return {
    size,
    ctx,
    texture,
    dispose() {
      texture.dispose();
      // Releases the backing store now instead of whenever the canvas is collected.
      canvas.width = 0;
      canvas.height = 0;
    },
  };
}
