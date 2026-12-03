import { applyAffine, scaleAffine } from '@/core/geometry/affine';
import { layerCorners } from '@/core/geometry/layerGeometry';
import { atlasFromDesignMm } from '@/core/geometry/sectionSpace';
import type { SectionDesign } from '@/core/model/configuration';
import type { PrintZone, Size2 } from '@/core/model/product';
import { getLayerBox } from '@/core/rendering/drawLayer';
import { drawSectionArtwork, tracePolygon } from '@/core/rendering/drawSection';
import type { Ctx2D, ImageLookup } from '@/core/rendering/types';

/**
 * Composes every section into the texture atlas used by the 3D model's print material.
 *
 * For each print zone:
 *  1. its UV polygons (panel + hems) are filled with the section background, plus a
 *     stroke of BLEED_PX so mip-mapping never samples unpainted texels at panel seams;
 *  2. the artwork is drawn through the zone's design→atlas transform, clipped to the
 *     panel polygon (hems stay solid colour – they are the rolled fabric edge);
 *  3. optionally, the baked fabric shading is multiplied over everything;
 *  4. optionally, editor highlights (hover/selection) are drawn on top.
 *
 * The very same drawSectionArtwork() renders the 2D editor and the PDF, which is what
 * keeps the 2D and 3D views pixel-consistent.
 */

export const ATLAS_BLEED_PX = 6;
export const HIGHLIGHT_COLOR = '#2563eb';

export interface AtlasHighlight {
  sectionId: string;
  style: 'hover' | 'selected';
}

export interface PrintAtlasInput {
  zones: readonly PrintZone[];
  sections: Record<string, SectionDesign>;
  /** Design size (mm) per section id. */
  designSizes: Record<string, Size2>;
  images: ImageLookup;
  /** Grey multiply map from createShadingMap(), or null for a flat print file. */
  shading?: CanvasImageSource | null;
  highlights?: readonly AtlasHighlight[];
  /** Editor-only dashed outline around the selected element. */
  selectedLayer?: { sectionId: string; layerId: string } | null;
}

const UNUSED_AREA_COLOR = '#9ca3af';

export function renderPrintAtlas(ctx: Ctx2D, atlasSize: number, input: PrintAtlasInput): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = UNUSED_AREA_COLOR;
  ctx.fillRect(0, 0, atlasSize, atlasSize);
  const uvToPx = scaleAffine(atlasSize);

  for (const zone of input.zones) {
    const design = input.sections[zone.id];
    const size = input.designSizes[zone.id];
    if (!design || !size) continue;

    // 1. Background (with bleed) on panel + hems.
    ctx.beginPath();
    zone.printPolygons.forEach((polygon) => tracePolygon(ctx, polygon, uvToPx));
    ctx.fillStyle = design.background;
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.lineWidth = ATLAS_BLEED_PX * 2;
    ctx.strokeStyle = design.background;
    ctx.stroke();

    // 2. Artwork, clipped to the panel itself.
    ctx.save();
    ctx.beginPath();
    tracePolygon(ctx, zone.printPolygons[0], uvToPx);
    ctx.clip();
    ctx.setTransform(...atlasFromDesignMm(zone, size, atlasSize));
    drawSectionArtwork(ctx, design, size, input.images, { background: false });
    ctx.restore();
  }

  // 3. Baked fabric shading.
  if (input.shading) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(input.shading, 0, 0, atlasSize, atlasSize);
    ctx.globalCompositeOperation = 'source-over';
  }

  // 4. Editor-only highlights.
  for (const highlight of input.highlights ?? []) {
    const zone = input.zones.find((z) => z.id === highlight.sectionId);
    if (!zone) continue;
    ctx.save();
    ctx.beginPath();
    tracePolygon(ctx, zone.printPolygons[0], uvToPx);
    if (highlight.style === 'hover') {
      ctx.fillStyle = 'rgba(37, 99, 235, 0.16)';
      ctx.fill();
    }
    ctx.clip();
    ctx.lineWidth = atlasSize * (highlight.style === 'selected' ? 0.009 : 0.005);
    ctx.strokeStyle = HIGHLIGHT_COLOR;
    ctx.stroke();
    ctx.restore();
  }

  // 5. Selected element: its rotated box, stroked in atlas pixels (uniform line width).
  const selected = input.selectedLayer;
  const zone = selected && input.zones.find((z) => z.id === selected.sectionId);
  const size = selected && input.designSizes[selected.sectionId];
  const layer = selected && input.sections[selected.sectionId]?.layers.find((l) => l.id === selected.layerId);
  if (zone && size && layer) {
    const toPx = atlasFromDesignMm(zone, size, atlasSize);
    const corners = layerCorners(layer, getLayerBox(layer)).map((point) => applyAffine(toPx, point));
    ctx.save();
    ctx.beginPath();
    tracePolygon(ctx, corners);
    ctx.setLineDash([atlasSize * 0.006, atlasSize * 0.004]);
    ctx.lineWidth = atlasSize * 0.0025;
    ctx.strokeStyle = HIGHLIGHT_COLOR;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Paints the inner lining: each lining island gets the background colour of the panel
 * it sits behind (dye-sublimated fabric shows its colour on the underside).
 */
export function renderLiningAtlas(
  ctx: Ctx2D,
  atlasSize: number,
  zones: readonly PrintZone[],
  sections: Record<string, SectionDesign>,
): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = UNUSED_AREA_COLOR;
  ctx.fillRect(0, 0, atlasSize, atlasSize);
  const uvToPx = scaleAffine(atlasSize);
  for (const zone of zones) {
    const design = sections[zone.id];
    if (!design || zone.liningPolygons.length === 0) continue;
    ctx.beginPath();
    zone.liningPolygons.forEach((polygon) => tracePolygon(ctx, polygon, uvToPx));
    ctx.fillStyle = design.background;
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 8;
    ctx.strokeStyle = design.background;
    ctx.stroke();
  }
  ctx.restore();
}
