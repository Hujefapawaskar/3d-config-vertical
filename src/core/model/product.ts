/**
 * Static description of a configurable product.
 *
 * Everything product-specific is DATA: this definition plus the print zones generated from
 * the 3D model (scripts/extract-print-zones.ts). The configurator core, the 2D editor, the
 * 3D viewer, pricing, cart and PDF features only ever read these structures, so a new
 * product (a flag, a backdrop, a tablecloth…) is added by writing a new definition –
 * not by changing feature code.
 *
 * Prices are intentionally absent: they come from the pricing API.
 */

export type Point2 = [x: number, y: number];
export type Vec3Tuple = [x: number, y: number, z: number];

/** 2D affine transform in canvas order: x' = a·x + c·y + e, y' = b·x + d·y + f. */
export type Affine2D = [a: number, b: number, c: number, d: number, e: number, f: number];

export interface Size2 {
  width: number;
  height: number;
}

// ---------------------------------------------------------------------------------------
// Print zones (generated from the GLB)
// ---------------------------------------------------------------------------------------

/** A printable panel of a 3D model, generated from the model's UV layout. */
export interface PrintZone {
  /** Section id this zone renders, e.g. "roof-front". */
  id: string;
  kind: string;
  side: string;
  /** Flattened panel size in meters, as modeled. */
  size: Size2;
  /** Bounding box of the panel's UV island: [u0, v0, u1, v1] (glTF UVs, v pointing down). */
  uvBounds: [u0: number, v0: number, u1: number, v1: number];
  /** Normalized design space (0..1, x → right, y → down, seen from outside) → UV. */
  uvFromDesign: Affine2D;
  /** Panel boundary in normalized design space – the printable shape. */
  outline: Point2[];
  /** UV polygons painted by this section: the panel first, then its hems. */
  printPolygons: Point2[][];
  /** UV polygons of the inner lining behind this panel. */
  liningPolygons: Point2[][];
  /** Panel centroid and outward normal in model space (meters), used for camera framing. */
  anchor: { position: Vec3Tuple; normal: Vec3Tuple };
}

/** Shape of a generated `print-zones/*.json` file. */
export interface ModelZones {
  generatedBy: string;
  source: string;
  units: 'm';
  bounds: { min: Vec3Tuple; max: Vec3Tuple };
  printMaterial: string;
  liningMaterial: string | null;
  sections: PrintZone[];
}

// ---------------------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------------------

/**
 * What choosing an option value does to the product, beyond being a priced selection.
 * Features interpret the keys they understand (the 3D viewer reads `model` and `frame`).
 */
export interface OptionEffects {
  /** Key of `ProductDefinition.models` to display. */
  model?: string;
  /** Frame appearance in the 3D preview. */
  frame?: {
    /** false → shown as a translucent "not included" ghost. */
    included?: boolean;
    /** Tint applied to the metal parts (hex). */
    tint?: string;
    finish?: 'anodized' | 'powder-coat';
  };
}

export interface OptionValue {
  id: string;
  label: string;
  description?: string;
  /** Colour swatch for colour options. */
  swatch?: string;
  /** Small highlight label, e.g. "Most popular". */
  badge?: string;
  effects?: OptionEffects;
}

export interface OptionGroup {
  id: string;
  label: string;
  description?: string;
  /** 'single' → exactly one value; 'multi' → any subset (add-ons). */
  selection: 'single' | 'multi';
  /** Presentation hint for the options panel. */
  display: 'cards' | 'swatches' | 'list';
  values: OptionValue[];
  defaultValue: string | string[];
  /** The group only applies while another option has one of these values. */
  visibleWhen?: { optionId: string; oneOf: string[] };
  /** Wizard step that shows this group. */
  stepId: string;
}

export interface StepDefinition {
  id: string;
  label: string;
  description: string;
  /** Special steps render dedicated panels instead of option groups. */
  kind: 'options' | 'design' | 'review';
}

// ---------------------------------------------------------------------------------------
// Sections, models, design rules
// ---------------------------------------------------------------------------------------

export interface SectionGroupDefinition {
  id: string;
  label: string;
  description?: string;
  /** Default background for sections of this group. */
  defaultBackground: string;
}

export interface SectionDefinition {
  /** Must match a PrintZone id in every model. */
  id: string;
  label: string;
  shortLabel: string;
  groupId: string;
}

export interface ModelDefinition {
  id: string;
  /** URL of the GLB (served from /public). */
  url: string;
  zones: ModelZones;
  /**
   * Real (sold) product width in millimeters. Print zones are scaled uniformly to it, so
   * production dimensions are right even if the model was not authored to scale.
   */
  nominalWidthMm: number;
  /** GLB material names the viewer customizes. */
  materials: { print: string; lining?: string; frame?: string };
}

export interface FontDefinition {
  family: string;
  label: string;
  weights: number[];
  italic?: boolean;
}

export interface DesignRules {
  maxLayersPerSection: number;
  /** Quick-pick colours shown before the full picker. */
  palette: string[];
  fonts: FontDefinition[];
  defaultFont: string;
  upload: {
    acceptedTypes: string[];
    maxBytes: number;
    /** Longest side (px) of the raster used for on-screen rendering. */
    maxPreviewPx: number;
  };
  /** Smallest printable element edge, in millimeters. */
  minElementMm: number;
  /** Distance from panel edges shown as a safe-area guide, in millimeters. */
  safeAreaMm: number;
}

/** Optional design applied to brand-new configurations so the preview isn't empty. */
export interface StarterDesign {
  backgrounds?: Record<string /* section id */, string>;
  texts: Array<{
    sectionId: string;
    text: string;
    color: string;
    fontFamily: string;
    fontWeight: number;
    /** Font size as a fraction of the panel height. */
    sizeRatio: number;
    /** Vertical center as a fraction of the panel height (0 = top). */
    centerY: number;
  }>;
}

export interface ProductDefinition {
  id: string;
  title: string;
  subtitle: string;
  currency: string;
  steps: StepDefinition[];
  options: OptionGroup[];
  sectionGroups: SectionGroupDefinition[];
  sections: SectionDefinition[];
  models: Record<string, ModelDefinition>;
  /** Model used when no selected option sets `effects.model`. */
  defaultModelId: string;
  design: DesignRules;
  starterDesign?: StarterDesign;
}
