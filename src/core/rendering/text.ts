import type { TextLayer } from '@/core/model/configuration';
import { cssFont, ensureFontLoaded, isFontReady, type FontSpec } from '@/core/rendering/fonts';
import { onRenderResourcesChanged } from '@/core/rendering/resources';
import type { Ctx2D } from '@/core/rendering/types';

/**
 * Text layout shared by every renderer. Text is always shaped at a fixed reference size
 * and then scaled, so glyph shapes and metrics are identical in the 2D editor, the 3D
 * texture and the PDF regardless of zoom level or output resolution.
 */

export const TEXT_LINE_HEIGHT = 1.2;
const REFERENCE_PX = 200;

export type TextSpec = FontSpec & Pick<TextLayer, 'text' | 'fontSize'>;

export interface TextLayout {
  /** Box size in millimeters. */
  width: number;
  height: number;
  lineHeight: number;
  lines: Array<{ text: string; width: number }>;
}

let measuringContext: Ctx2D | null = null;
function getMeasuringContext(): Ctx2D {
  if (!measuringContext) {
    measuringContext =
      typeof OffscreenCanvas !== 'undefined'
        ? new OffscreenCanvas(8, 8).getContext('2d')!
        : document.createElement('canvas').getContext('2d')!;
  }
  return measuringContext;
}

// Layout cache – cleared when fonts finish loading (metrics change from fallback to real font).
const cache = new Map<string, TextLayout>();
onRenderResourcesChanged(() => cache.clear());

export function layoutText(spec: TextSpec): TextLayout {
  const key = `${cssFont(spec, REFERENCE_PX)}|${spec.fontSize}|${spec.text}`;
  const cached = cache.get(key);
  if (cached) return cached;

  if (!isFontReady(spec)) void ensureFontLoaded(spec);
  const ctx = getMeasuringContext();
  ctx.font = cssFont(spec, REFERENCE_PX);
  const scale = spec.fontSize / REFERENCE_PX;
  const lines = spec.text.split('\n').map((text) => ({ text, width: ctx.measureText(text).width * scale }));
  const lineHeight = spec.fontSize * TEXT_LINE_HEIGHT;
  const layout: TextLayout = {
    width: Math.max(spec.fontSize * 0.5, ...lines.map((line) => line.width)),
    height: lines.length * lineHeight,
    lineHeight,
    lines,
  };
  cache.set(key, layout);
  return layout;
}

/** Draws a text layer centered on the origin (caller applies position/rotation/opacity). */
export function drawTextContent(ctx: Ctx2D, layer: TextLayer): void {
  const layout = layoutText(layer);
  const scale = layer.fontSize / REFERENCE_PX;
  ctx.save();
  ctx.scale(scale, scale);
  ctx.font = cssFont(layer, REFERENCE_PX);
  ctx.fillStyle = layer.color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = layer.align;
  const halfWidth = layout.width / 2 / scale;
  const x = layer.align === 'left' ? -halfWidth : layer.align === 'right' ? halfWidth : 0;
  const lineHeight = layout.lineHeight / scale;
  const top = -layout.height / 2 / scale;
  layout.lines.forEach((line, index) => {
    ctx.fillText(line.text, x, top + (index + 0.5) * lineHeight);
  });
  ctx.restore();
}
