import type { Configuration, TextLayer } from '@/core/model/configuration';
import { ensureFontsLoaded } from '@/core/rendering/fonts';
import { createImageLookup, preloadAssets } from '@/core/rendering/imageCache';
import { renderSectionImage } from '@/core/rendering/sectionImage';
import type { PanelSummary } from '@/features/production-pdf/content/panels';
import { COLORS } from '@/features/production-pdf/pdf/theme';
import { canvasToJpeg } from '@/features/production-pdf/render/jpeg';

/** ~280 DPI across a portrait page and sharp when zoomed, while encoding stays fast. */
const PROOF_WIDTH_PX = 2000;

export interface PanelImage {
  /** jsPDF image alias: the overview and the panel page share one embedded copy. */
  alias: string;
  /** JPEG data URL, white outside the panel shape. */
  dataUrl: string;
}

export type PanelProof = PanelSummary & { image: PanelImage };

/** Waits for every web font and image the artwork uses, so proofs never show fallbacks or placeholders. */
export async function loadArtworkResources(configuration: Configuration): Promise<void> {
  const texts = Object.values(configuration.sections)
    .flatMap((design) => design.layers)
    .filter((layer): layer is TextLayer => layer.type === 'text');
  await Promise.all([ensureFontsLoaded(texts), preloadAssets(Object.values(configuration.assets))]);
}

/**
 * Rasterizes every panel with the shared section renderer – the same drawing code as the
 * 2D editor and the 3D texture, so the proof is exactly what the customer designed.
 */
export function renderPanelProofs(
  panels: readonly PanelSummary[],
  assets: Configuration['assets'],
): PanelProof[] {
  const images = createImageLookup(assets);
  return panels.map((panel) => {
    const canvas = renderSectionImage(panel.design, panel, images, {
      pixelWidth: PROOF_WIDTH_PX,
      outsideColor: COLORS.white,
    });
    return { ...panel, image: { alias: `panel-${panel.section.id}`, dataUrl: canvasToJpeg(canvas) } };
  });
}
