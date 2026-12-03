import type { jsPDF } from 'jspdf';
import { describeDesign } from '@/core/configuration/summary';
import { formatDateTime } from '@/features/production-pdf/content/format';
import { describePanels } from '@/features/production-pdf/content/panels';
import { drawConfigurationAppendix } from '@/features/production-pdf/pages/appendixPages';
import { drawCoverPage } from '@/features/production-pdf/pages/cover/coverPage';
import { drawPanelPage } from '@/features/production-pdf/pages/panel/panelPage';
import { drawPrintLayoutPage, resolvePanelAnchors } from '@/features/production-pdf/pages/printLayoutPage';
import { stampPageChrome } from '@/features/production-pdf/pdf/pageChrome';
import { PageFlow } from '@/features/production-pdf/pdf/pageFlow';
import { pdfText } from '@/features/production-pdf/pdf/text';
import { PAGE_FORMAT } from '@/features/production-pdf/pdf/theme';
import { loadArtworkResources, renderPanelProofs } from '@/features/production-pdf/render/panelImages';
import { resolveProductViews } from '@/features/production-pdf/render/productViews';
import type { ProductionPdfInput, ProductionPdfResult } from '@/features/production-pdf/types';

/** Author and creator in the PDF's document properties. */
const PDF_CREATOR = 'Canopy configurator';

/**
 * Builds the production sheet:
 *
 *   1. cover         references, product shots, selected options, price
 *   2. print layout  every panel at a glance (+ the solid-colour panels' specification)
 *   3. panel pages   one annotated proof and element table per panel with artwork
 *   4. appendix      the configuration JSON
 *
 * This module is loaded on demand (see generateProductionPdf) and loads jsPDF itself on
 * demand, so neither is part of the configurator's main bundle.
 */
export async function buildProductionPdf(input: ProductionPdfInput): Promise<ProductionPdfResult> {
  const { product, configuration, quote } = input;
  const generatedAt = input.generatedAt ?? new Date();

  // jsPDF, the artwork's fonts and images, and the 3D captures load in parallel.
  const [{ jsPDF }, views] = await Promise.all([
    import('jspdf'),
    resolveProductViews(input.views),
    loadArtworkResources(configuration),
  ]);
  const panels = renderPanelProofs(describePanels(product, configuration), configuration.assets);

  const doc = new jsPDF({ unit: 'pt', format: PAGE_FORMAT, orientation: 'portrait', compress: true });
  const flow = new PageFlow(doc);
  drawCoverPage(flow, { product, configuration, quote, views, shareUrl: input.shareUrl, generatedAt });
  const anchors = drawPrintLayoutPage(flow, product, panels);

  const printed = panels.filter((panel) => panel.stats.hasArtwork);
  const panelPages = new Map<string, number>();
  printed.forEach((panel, index) => {
    const context = {
      assets: configuration.assets,
      safeAreaMm: product.design.safeAreaMm,
      index,
      total: printed.length,
    };
    panelPages.set(panel.section.id, drawPanelPage(flow, panel, context));
  });
  drawConfigurationAppendix(flow, configuration);

  // Cross-references and page numbers need the finished page list.
  resolvePanelAnchors(doc, anchors, panelPages);
  stampPageChrome(doc, {
    title: product.title,
    reference: configuration.id,
    documentLabel: 'Production sheet',
    footerNote: `Generated ${formatDateTime(generatedAt)}`,
  });
  describeDocument(doc, input, generatedAt);

  return {
    blob: doc.output('blob'),
    fileName: `${product.id}-${configuration.id}.pdf`,
    pageCount: doc.getNumberOfPages(),
  };
}

/** Document properties, so the file can be matched to its order by any PDF tool. */
function describeDocument(
  doc: jsPDF,
  { product, configuration, quote }: ProductionPdfInput,
  generatedAt: Date,
): void {
  const keywords = [
    `configuration:${configuration.id}`,
    quote ? `quote:${quote.quoteId}` : null,
    `product:${product.id}`,
  ];
  doc.setProperties({
    title: pdfText(`${product.title} - production sheet ${configuration.id}`),
    subject: pdfText(describeDesign(product, configuration)),
    author: PDF_CREATOR,
    creator: PDF_CREATOR,
    keywords: keywords.filter(Boolean).join(', '),
  });
  doc.setCreationDate(generatedAt);
  doc.setLanguage('en-US');
}
