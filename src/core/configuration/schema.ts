import { z } from 'zod';
import { sanitizeOptionSelections } from '@/core/configuration/options';
import { CONFIGURATION_SCHEMA_VERSION, type Configuration } from '@/core/model/configuration';
import type { ModelZones, ProductDefinition } from '@/core/model/product';

/**
 * Runtime validation for data crossing a trust boundary: drafts from IndexedDB, saved
 * designs from the API, configurations received over postMessage, generated zone files.
 */

const hexColor = z.string().regex(/^#[0-9a-f]{6}$/i, 'Expected a #rrggbb colour');

const layerBase = {
  id: z.string().min(1),
  name: z.string().max(120),
  x: z.number(),
  y: z.number(),
  rotation: z.number(),
  opacity: z.number().min(0).max(1),
  locked: z.boolean(),
};

export const ImageLayerSchema = z.object({
  ...layerBase,
  type: z.literal('image'),
  assetId: z.string().min(1),
  width: z.number().positive(),
  height: z.number().positive(),
});

export const TextLayerSchema = z.object({
  ...layerBase,
  type: z.literal('text'),
  text: z.string().max(500),
  fontFamily: z.string().min(1),
  fontWeight: z.number().int().min(100).max(900),
  italic: z.boolean(),
  fontSize: z.number().positive(),
  color: hexColor,
  align: z.enum(['left', 'center', 'right']),
});

export const LayerSchema = z.discriminatedUnion('type', [ImageLayerSchema, TextLayerSchema]);

export const SectionDesignSchema = z.object({
  background: hexColor,
  layers: z.array(LayerSchema).max(50),
});

export const ImageAssetSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  mimeType: z.string(),
  width: z.number().positive(),
  height: z.number().positive(),
  src: z.string().min(1),
  originalUrl: z.string().optional(),
  originalWidth: z.number().positive().optional(),
  originalHeight: z.number().positive().optional(),
  byteSize: z.number().int().nonnegative().optional(),
});

export const ConfigurationSchema = z.object({
  schemaVersion: z.literal(CONFIGURATION_SCHEMA_VERSION),
  id: z.string().min(1),
  productId: z.string().min(1),
  options: z.record(z.string(), z.union([z.string(), z.array(z.string())])),
  quantity: z.number().int().min(1).max(999),
  sections: z.record(z.string(), SectionDesignSchema),
  assets: z.record(z.string(), ImageAssetSchema),
  updatedAt: z.string(),
});

// Compile-time guarantee that the schema and the hand-written interface never drift apart.
type _SchemaMatchesInterface = z.infer<typeof ConfigurationSchema> extends Configuration ? true : never;
const _schemaCheck: _SchemaMatchesInterface = true;
void _schemaCheck;

/**
 * Parses untrusted input into a Configuration for `product`:
 * structural validation (zod), then semantic clean-up – unknown sections/options are
 * dropped, missing sections are added, layers pointing at missing assets are removed.
 */
export function parseConfiguration(input: unknown, product: ProductDefinition): Configuration {
  const parsed = ConfigurationSchema.parse(input);
  if (parsed.productId !== product.id) {
    throw new Error(`Configuration is for product "${parsed.productId}", expected "${product.id}"`);
  }
  const sections: Configuration['sections'] = {};
  for (const section of product.sections) {
    const group = product.sectionGroups.find((g) => g.id === section.groupId);
    const design = parsed.sections[section.id] ?? {
      background: group?.defaultBackground ?? '#ffffff',
      layers: [],
    };
    sections[section.id] = {
      background: design.background,
      layers: design.layers.filter((layer) => layer.type !== 'image' || layer.assetId in parsed.assets),
    };
  }
  return { ...parsed, options: sanitizeOptionSelections(product, parsed.options), sections };
}

// ---------------------------------------------------------------------------------------
// Generated print-zone files
// ---------------------------------------------------------------------------------------
const point = z.tuple([z.number(), z.number()]);
const vec3 = z.tuple([z.number(), z.number(), z.number()]);

const PrintZoneSchema = z.object({
  id: z.string(),
  kind: z.string(),
  side: z.string(),
  size: z.object({ width: z.number().positive(), height: z.number().positive() }),
  uvBounds: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  uvFromDesign: z.tuple([z.number(), z.number(), z.number(), z.number(), z.number(), z.number()]),
  outline: z.array(point).min(3),
  printPolygons: z.array(z.array(point).min(3)).min(1),
  liningPolygons: z.array(z.array(point).min(3)),
  anchor: z.object({ position: vec3, normal: vec3 }),
});

const ModelZonesSchema = z.object({
  generatedBy: z.string(),
  source: z.string(),
  units: z.literal('m'),
  bounds: z.object({ min: vec3, max: vec3 }),
  printMaterial: z.string(),
  liningMaterial: z.string().nullable(),
  sections: z.array(PrintZoneSchema).min(1),
});

/** Validates a generated `print-zones/*.json` (catches a stale or hand-edited file at startup). */
export function parseModelZones(json: unknown): ModelZones {
  return ModelZonesSchema.parse(json);
}
