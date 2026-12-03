/**
 * Production PDF – the configuration sheet that goes with the order: references and
 * price, the print layout, an annotated proof per printed panel and the configuration
 * data. The document code and jsPDF are loaded only when a PDF is generated.
 */
export { generateProductionPdf } from '@/features/production-pdf/generateProductionPdf';
export { useProductionPdf, type ProductionPdfStatus } from '@/features/production-pdf/useProductionPdf';
export type { ProductionPdfInput, ProductionPdfResult } from '@/features/production-pdf/types';
