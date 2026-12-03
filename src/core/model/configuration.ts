/**
 * The customer's configuration – the single source of truth.
 *
 * It is plain, serializable, versioned data: the 2D editor and the 3D preview render it,
 * the pricing API prices it, the cart line references it by `id`, and the production PDF
 * documents it. Nothing else holds design state.
 *
 * Coordinates: every section has its own design space in MILLIMETERS of the printed panel,
 * origin at the panel's top-left as seen from outside the tent, x → right, y → down.
 */

export const CONFIGURATION_SCHEMA_VERSION = 1 as const;

export interface Configuration {
  schemaVersion: typeof CONFIGURATION_SCHEMA_VERSION;
  /** Stable id: links the cart line, the saved design, the quote and the production PDF. */
  id: string;
  productId: string;
  /** Option group id → value id (single) or value ids (multi). */
  options: Record<string, string | string[]>;
  quantity: number;
  /** Section id → design of that panel. */
  sections: Record<string, SectionDesign>;
  /** Uploaded images, referenced by image layers (one logo can be used on many panels). */
  assets: Record<string, ImageAsset>;
  updatedAt: string;
}

export interface SectionDesign {
  /** Panel background colour (hex). */
  background: string;
  /** Design elements, bottom → top. */
  layers: Layer[];
}

interface LayerBase {
  id: string;
  /** Display name in the layer list (e.g. file name or text content). */
  name: string;
  /** Element center, in millimeters from the panel's top-left corner. */
  x: number;
  y: number;
  /** Clockwise rotation in degrees. */
  rotation: number;
  /** 0..1 */
  opacity: number;
  /** Locked elements cannot be selected/moved on the canvas. */
  locked: boolean;
}

export interface ImageLayer extends LayerBase {
  type: 'image';
  assetId: string;
  /**
   * Printed size in millimeters. Invariant: width / height === asset aspect ratio
   * (all resize paths scale both uniformly – images are never distorted).
   */
  width: number;
  height: number;
}

export interface TextLayer extends LayerBase {
  type: 'text';
  /** May contain line breaks. */
  text: string;
  fontFamily: string;
  fontWeight: number;
  italic: boolean;
  /** Font size (em height) in millimeters; the text box is measured from it. */
  fontSize: number;
  color: string;
  align: 'left' | 'center' | 'right';
}

export type Layer = ImageLayer | TextLayer;
export type LayerType = Layer['type'];

/** Editable fields of a layer (id and type never change). */
export type LayerPatch = Partial<Omit<ImageLayer, 'id' | 'type'>> | Partial<Omit<TextLayer, 'id' | 'type'>>;

export interface ImageAsset {
  id: string;
  /** Original file name. */
  name: string;
  mimeType: string;
  /** Pixel size of `src`. */
  width: number;
  height: number;
  /** URL used for rendering (a downscaled raster; data URL in the demo, CDN URL in production). */
  src: string;
  /** Full-resolution original returned by the uploads API – what production prints from. */
  originalUrl?: string;
  /** Pixel size of the original upload (drives print-resolution warnings). */
  originalWidth?: number;
  originalHeight?: number;
  /** Size of the original file in bytes. */
  byteSize?: number;
}
