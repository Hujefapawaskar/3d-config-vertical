import type { Point2 } from '@/core/model/product';

/** Keyboard commands of the editor and the keys bound to them (see useEditorShortcuts). */
export type EditorCommand =
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'remove' }
  | { type: 'duplicate' }
  | { type: 'deselect' }
  | { type: 'nudge'; delta: Point2 };

export const NUDGE_STEP_MM = 5;
export const NUDGE_LARGE_STEP_MM = 25;

const ARROW_DIRECTIONS: Partial<Record<string, Point2>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

export type KeyInput = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>;

export function isArrowKey(key: string): boolean {
  return key in ARROW_DIRECTIONS;
}

/** The command for a key press, or null for keys and combinations the editor does not own. */
export function commandForKey(event: KeyInput): EditorCommand | null {
  if (event.altKey) return null;
  const key = event.key.toLowerCase();

  if (event.ctrlKey || event.metaKey) {
    if (key === 'z') return { type: event.shiftKey ? 'redo' : 'undo' };
    if (key === 'y' && event.ctrlKey && !event.shiftKey) return { type: 'redo' };
    if (key === 'd' && !event.shiftKey) return { type: 'duplicate' };
    return null;
  }

  const direction = ARROW_DIRECTIONS[event.key];
  if (direction) {
    const step = event.shiftKey ? NUDGE_LARGE_STEP_MM : NUDGE_STEP_MM;
    return { type: 'nudge', delta: [direction[0] * step, direction[1] * step] };
  }
  if (event.shiftKey) return null;
  if (key === 'delete' || key === 'backspace') return { type: 'remove' };
  if (key === 'escape') return { type: 'deselect' };
  return null;
}

const TEXT_ENTRY = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';
const DIALOG = 'dialog, [role="dialog"], [role="alertdialog"], [aria-modal="true"]';
/** Widgets whose own arrow-key navigation must win over nudging. */
const ARROW_KEY_WIDGET = [
  'radio',
  'radiogroup',
  'slider',
  'spinbutton',
  'listbox',
  'option',
  'combobox',
  'menu',
  'menuitem',
  'menuitemradio',
  'menuitemcheckbox',
  'tab',
  'tablist',
  'tree',
  'treeitem',
  'grid',
]
  .map((role) => `[role="${role}"]`)
  .join(', ');

/** Form fields and rich text keep every key they receive. */
export function isTextEntryTarget(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(TEXT_ENTRY) !== null;
}

/**
 * Shortcuts never steal keys from text entry or an open dialog, and nudging leaves arrow
 * keys to focused widgets that navigate with them (option cards, sliders, tabs…).
 */
export function isShortcutBlocked(target: EventTarget | null, command: EditorCommand): boolean {
  if (!(target instanceof Element)) return false;
  if (isTextEntryTarget(target) || target.closest(DIALOG)) return true;
  return command.type === 'nudge' && target.closest(ARROW_KEY_WIDGET) !== null;
}
