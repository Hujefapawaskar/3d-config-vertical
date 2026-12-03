/**
 * Visual language of the production PDF: the configurator's design tokens (src/index.css)
 * expressed in PDF points with the built-in Helvetica and Courier fonts, which need no
 * embedding and keep the document small.
 */

export const PAGE_FORMAT = 'letter';

export const COLORS = {
  ink: '#0f172a',
  inkMuted: '#475569',
  inkSubtle: '#94a3b8',
  line: '#e2e8f0',
  lineStrong: '#cbd5e1',
  canvas: '#f8fafc',
  stage: '#e9edf2',
  white: '#ffffff',
  accent: '#2563eb',
  accentSoft: '#eff6ff',
  success: '#16a34a',
  warning: '#d97706',
  danger: '#dc2626',
} as const;

export interface TextStyle {
  font: 'helvetica' | 'courier';
  fontStyle: 'normal' | 'bold';
  /** Font size in points. */
  size: number;
  color: string;
  /** Line height as a multiple of the font size. */
  leading: number;
  /** Extra letter spacing in points (small uppercase labels). */
  tracking?: number;
}

function style(
  size: number,
  color: string,
  fontStyle: TextStyle['fontStyle'] = 'normal',
  extras: Partial<TextStyle> = {},
): TextStyle {
  return { font: 'helvetica', fontStyle, size, color, leading: 1.4, ...extras };
}

export const TEXT = {
  display: style(22, COLORS.ink, 'bold', { leading: 1.15 }),
  title: style(15, COLORS.ink, 'bold', { leading: 1.2 }),
  heading: style(10, COLORS.ink, 'bold', { leading: 1.3 }),
  total: style(14, COLORS.ink, 'bold', { leading: 1.2 }),
  body: style(8.5, COLORS.ink),
  bodyStrong: style(8.5, COLORS.ink, 'bold'),
  muted: style(8, COLORS.inkMuted),
  small: style(7, COLORS.inkMuted),
  smallStrong: style(7, COLORS.ink, 'bold'),
  link: style(8, COLORS.accent),
  eyebrow: style(7, COLORS.accent, 'bold', { tracking: 1.1 }),
  label: style(6.5, COLORS.inkMuted, 'bold', { tracking: 0.6 }),
  cell: style(7.5, COLORS.ink, 'normal', { leading: 1.35 }),
  cellStrong: style(7.5, COLORS.ink, 'bold', { leading: 1.35 }),
  cellMuted: style(7, COLORS.inkMuted, 'normal', { leading: 1.35 }),
  cellLink: style(7, COLORS.accent, 'normal', { leading: 1.35 }),
  mono: style(8, COLORS.ink, 'normal', { font: 'courier', leading: 1.35 }),
  monoDisplay: style(14, COLORS.ink, 'bold', { font: 'courier', leading: 1.2 }),
  reference: style(7.5, COLORS.ink, 'bold', { font: 'courier' }),
  code: style(6.4, COLORS.ink, 'normal', { font: 'courier', leading: 1.3 }),
  codeGutter: style(6.4, COLORS.inkSubtle, 'normal', { font: 'courier', leading: 1.3 }),
} as const satisfies Record<string, TextStyle>;

/** Spacing scale in points. */
export const SPACE = { xs: 4, sm: 8, md: 12, lg: 18, xl: 28 } as const;

/** Page margins in points; the header and footer live inside the top and bottom margins. */
export const MARGIN = { x: 48, top: 66, bottom: 58 } as const;

export const HAIRLINE = 0.5;
export const RADIUS = 6;
