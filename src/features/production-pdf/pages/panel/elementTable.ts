import { effectiveDpi, printQuality, type PrintQuality } from '@/core/configuration/printQuality';
import type { Configuration, ImageAsset, ImageLayer, Layer, TextLayer } from '@/core/model/configuration';
import { getLayerBox } from '@/core/rendering/drawLayer';
import {
  formatLengthBoth,
  formatPercent,
  formatPointLines,
  formatRotation,
  formatSizeLines,
} from '@/features/production-pdf/content/format';
import type { PanelSummary } from '@/features/production-pdf/content/panels';
import { drawSectionHeading } from '@/features/production-pdf/pdf/headings';
import type { PageFlow } from '@/features/production-pdf/pdf/pageFlow';
import {
  drawTable,
  layoutTable,
  tableLeadHeight,
  textCell,
  type CellParagraph,
  type TableCell,
  type TableColumn,
} from '@/features/production-pdf/pdf/table';
import { COLORS, TEXT } from '@/features/production-pdf/pdf/theme';

/** Specification of every element on a panel: what it is, how it looks, where it goes. */

interface ElementRow {
  layer: Layer;
  /** The image file of an image element (undefined for text or a missing asset). */
  asset: ImageAsset | undefined;
}

const QUALITY: Record<PrintQuality, { label: string; color: string }> = {
  good: { label: 'Good', color: COLORS.success },
  fair: { label: 'Fair – may print soft', color: COLORS.warning },
  poor: { label: 'Poor – low resolution', color: COLORS.danger },
};

const WEIGHT_NAMES: Readonly<Record<number, string>> = {
  100: 'Thin',
  200: 'ExtraLight',
  300: 'Light',
  400: 'Regular',
  500: 'Medium',
  600: 'SemiBold',
  700: 'Bold',
  800: 'ExtraBold',
  900: 'Black',
};

const ALIGNMENT: Readonly<Record<TextLayer['align'], string>> = {
  left: 'Left-aligned',
  center: 'Centred',
  right: 'Right-aligned',
};

const muted = (text: string): CellParagraph => ({ text, style: TEXT.cellMuted });

function formatBytes(bytes: number): string {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** "image/svg+xml" → "SVG" */
function fileType(mimeType: string): string {
  return (mimeType.split('/')[1] ?? mimeType).replace(/\+.*$/, '').toUpperCase();
}

function contentCell({ layer, asset }: ElementRow): TableCell {
  if (layer.type === 'text') return textCell(`“${layer.text}”`);
  if (!asset) return textCell(layer.name);
  const facts = [fileType(asset.mimeType), asset.byteSize === undefined ? null : formatBytes(asset.byteSize)];
  return { paragraphs: [{ text: asset.name }, muted(facts.filter(Boolean).join(' · '))] };
}

function fontDetails(layer: TextLayer): TableCell {
  const weight = `${WEIGHT_NAMES[layer.fontWeight] ?? 'Weight'} ${layer.fontWeight}${layer.italic ? ' italic' : ''}`;
  return { paragraphs: [{ text: layer.fontFamily }, muted(weight), muted(ALIGNMENT[layer.align])] };
}

/** The original upload, when it is a public file the print shop can fetch. */
function originalLink(asset: ImageAsset): CellParagraph[] {
  const url = asset.originalUrl;
  return url && /^https?:\/\//i.test(url) ? [{ text: url, style: TEXT.cellLink, url }] : [];
}

/** Source resolution, effective print DPI with a quality verdict, and the original file. */
function imageDetails(layer: ImageLayer, asset: ImageAsset | undefined): TableCell {
  if (!asset) return textCell('Image file missing', { ...TEXT.cell, color: COLORS.danger });
  if (asset.mimeType === 'image/svg+xml') {
    return {
      paragraphs: [{ text: 'Vector file' }, muted('Prints sharp at any size'), ...originalLink(asset)],
    };
  }
  const dpi = effectiveDpi(layer, asset);
  const quality = QUALITY[printQuality(dpi)];
  const source =
    asset.originalWidth && asset.originalHeight
      ? `${asset.originalWidth} × ${asset.originalHeight} px original`
      : `${asset.width} × ${asset.height} px`;
  return {
    paragraphs: [
      { text: source },
      muted(`${Math.round(dpi)} DPI at print size`),
      { text: quality.label, style: { ...TEXT.cellMuted, fontStyle: 'bold', color: quality.color } },
      ...originalLink(asset),
    ],
  };
}

function sizeCell({ layer }: ElementRow): TableCell {
  const [inches, centimetres] = formatSizeLines(getLayerBox(layer));
  const paragraphs: CellParagraph[] = [{ text: inches }, muted(centimetres)];
  if (layer.type === 'text') {
    paragraphs.push(
      { text: 'Text height', style: TEXT.cellMuted, spaceBefore: 3 },
      { text: formatLengthBoth(layer.fontSize) },
    );
  }
  return { paragraphs };
}

/** Weights in points at portrait width: every value fits its column on one line. */
const COLUMNS: ReadonlyArray<TableColumn<ElementRow>> = [
  { header: '#', weight: 16, cell: (_, index) => textCell(String(index + 1), TEXT.cellStrong) },
  { header: 'Type', weight: 34, cell: ({ layer }) => textCell(layer.type === 'text' ? 'Text' : 'Image') },
  { header: 'Content', weight: 78, cell: contentCell },
  {
    header: 'Font / image',
    weight: 92,
    cell: ({ layer, asset }) => (layer.type === 'text' ? fontDetails(layer) : imageDetails(layer, asset)),
  },
  {
    header: 'Colour',
    weight: 58,
    cell: ({ layer }) =>
      layer.type === 'text'
        ? textCell(layer.color.toUpperCase(), TEXT.cell, layer.color)
        : textCell('Full colour', TEXT.cellMuted),
  },
  { header: 'Size (W × H)', weight: 74, cell: sizeCell },
  {
    header: 'Centre (x, y)',
    weight: 70,
    cell: ({ layer }) => {
      const [inches, centimetres] = formatPointLines(layer.x, layer.y);
      return { paragraphs: [{ text: inches }, muted(centimetres)] };
    },
  },
  {
    header: 'Rotation',
    weight: 51,
    align: 'right',
    cell: ({ layer }) => textCell(formatRotation(layer.rotation)),
  },
  {
    header: 'Opacity',
    weight: 40,
    align: 'right',
    cell: ({ layer }) => textCell(formatPercent(layer.opacity)),
  },
];

export function drawElementTable(flow: PageFlow, panel: PanelSummary, assets: Configuration['assets']): void {
  const rows = panel.design.layers.map((layer): ElementRow => ({
    layer,
    asset: layer.type === 'image' ? assets[layer.assetId] : undefined,
  }));
  const table = layoutTable(flow.doc, { columns: COLUMNS, rows }, flow.box.width);
  drawSectionHeading(flow, 'Elements', {
    note: 'Back to front · rotation is clockwise',
    keepWith: tableLeadHeight(table),
  });
  drawTable(flow, table);
}
