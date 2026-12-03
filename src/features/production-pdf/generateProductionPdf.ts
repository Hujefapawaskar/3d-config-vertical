import type { ProductionPdfInput, ProductionPdfResult } from '@/features/production-pdf/types';

/**
 * Builds the production PDF (see buildProductionPdf). The document builder and jsPDF are
 * fetched on first use, so the configurator's main bundle ships neither.
 */
export async function generateProductionPdf(input: ProductionPdfInput): Promise<ProductionPdfResult> {
  const { buildProductionPdf } = await import('@/features/production-pdf/buildProductionPdf');
  return buildProductionPdf(input);
}
