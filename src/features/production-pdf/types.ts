import type { Configuration } from '@/core/model/configuration';
import type { ProductDefinition } from '@/core/model/product';
import type { CapturedView } from '@/features/viewer3d/viewerApi';
import type { Quote } from '@/services/api/contracts';

/** Input of the production PDF ("configuration sheet" attached to the order). */
export interface ProductionPdfInput {
  product: ProductDefinition;
  /**
   * The configuration to document. Its `id` is printed on every page – at checkout this
   * is the saved snapshot id that the cart line references.
   */
  configuration: Configuration;
  /** Quote for the price summary; null prints "price on request". */
  quote: Quote | null;
  /** Product shots for the cover. When omitted they are captured from the mounted 3D viewer. */
  views?: CapturedView[];
  /** Link that re-opens the saved design. */
  shareUrl?: string;
  generatedAt?: Date;
}

export interface ProductionPdfResult {
  blob: Blob;
  fileName: string;
  pageCount: number;
}
