import { createConfiguration } from '@/core/configuration/createConfiguration';
import { defaultOptionSelections, type OptionSelections } from '@/core/configuration/options';
import { getSectionContext, type SectionContext } from '@/core/configuration/sections';
import type { Configuration, ImageAsset, ImageLayer, Layer, TextLayer } from '@/core/model/configuration';
import { createConfiguratorStore, type ConfiguratorStore } from '@/core/store/configuratorStore';
import { canopyTent } from '@/products/canopy-tent/product';

/** Small, explicit fixtures shared by the unit tests (the real canopy product is the test product). */

/** A 2:1 PNG logo: an 800 × 400 px preview of a 4000 × 2000 px original. */
export function imageAsset(overrides: Partial<ImageAsset> = {}): ImageAsset {
  return {
    id: 'ast_logo',
    name: 'logo.png',
    mimeType: 'image/png',
    width: 800,
    height: 400,
    src: 'data:image/png;base64,iVBORw0KGgo=',
    originalWidth: 4000,
    originalHeight: 2000,
    ...overrides,
  };
}

/** A 400 × 200 mm image element centred at (500, 300) on its panel. */
export function imageLayer(overrides: Partial<ImageLayer> = {}): ImageLayer {
  return {
    id: 'lyr_image',
    type: 'image',
    name: 'logo.png',
    assetId: 'ast_logo',
    x: 500,
    y: 300,
    width: 400,
    height: 200,
    rotation: 0,
    opacity: 1,
    locked: false,
    ...overrides,
  };
}

export function textLayer(overrides: Partial<TextLayer> = {}): TextLayer {
  return {
    id: 'lyr_text',
    type: 'text',
    name: 'Hello',
    text: 'Hello',
    fontFamily: 'Montserrat',
    fontWeight: 700,
    italic: false,
    fontSize: 100,
    color: '#ffffff',
    align: 'center',
    x: 500,
    y: 300,
    rotation: 0,
    opacity: 1,
    locked: false,
    ...overrides,
  };
}

/** A configuration with default options and no starter design. */
export function blankConfiguration(): Configuration {
  return createConfiguration(canopyTent, { starter: false });
}

/** Copy of `configuration` with the given layers on the given sections (the asset fixture registered). */
export function withLayers(
  configuration: Configuration,
  layersBySection: Record<string, Layer[]>,
): Configuration {
  const sections = { ...configuration.sections };
  for (const [sectionId, layers] of Object.entries(layersBySection)) {
    sections[sectionId] = { ...sections[sectionId], layers };
  }
  const asset = imageAsset();
  return { ...configuration, sections, assets: { ...configuration.assets, [asset.id]: asset } };
}

export function createTestStore(configuration: Configuration = blankConfiguration()): ConfiguratorStore {
  return createConfiguratorStore(canopyTent, configuration);
}

export function sectionContext(
  sectionId: string,
  options: OptionSelections = defaultOptionSelections(canopyTent),
): SectionContext {
  return getSectionContext(canopyTent, options, sectionId);
}

export const ROOF_SECTIONS = ['roof-front', 'roof-right', 'roof-back', 'roof-left'] as const;
export const VALANCE_SECTIONS = ['valance-front', 'valance-right', 'valance-back', 'valance-left'] as const;
