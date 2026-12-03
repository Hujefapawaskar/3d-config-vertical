/**
 * Shared look of the form controls: one border, focus ring and disabled style for every
 * field, expressed with the theme tokens so a re-theme happens in index.css only.
 */

export const fieldLabelClass = 'text-xs font-medium text-ink-muted';

/** Border, colours and states of a text-like control (no size, so textareas can reuse it). */
export const controlSurfaceClass = [
  'w-full min-w-0 rounded-lg border border-line bg-surface text-sm text-ink shadow-xs',
  'transition-colors hover:border-line-strong',
  'focus-visible:border-accent focus-visible:ring-3 focus-visible:ring-accent/20 focus-visible:outline-hidden',
  'disabled:cursor-not-allowed disabled:bg-canvas disabled:text-ink-subtle disabled:hover:border-line',
  'read-only:bg-canvas aria-invalid:border-danger aria-invalid:focus-visible:ring-danger/20',
].join(' ');

/** Single-line inputs and selects. */
export const controlClass = `${controlSurfaceClass} h-9 px-2.5`;

/** Segmented items and swatches carry their own focus outline. */
export const focusRingClass =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';
