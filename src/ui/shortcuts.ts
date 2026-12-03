/**
 * Platform-aware keyboard shortcut labels. Shortcuts are written as "Mod+Z" or
 * "Mod+Shift+Z", where Mod is Ctrl – or ⌘ on Apple devices.
 */
const APPLE_PLATFORM = /Mac|iPhone|iPad|iPod/.test(navigator.userAgent);

/** "Mod+Shift+Z" → "Ctrl+Shift+Z" (or "⇧⌘Z" on Apple devices), for display. */
export function shortcutLabel(shortcut: string): string {
  const keys = shortcut.split('+');
  const key = keys[keys.length - 1];
  const modifiers = new Set(keys.slice(0, -1));
  if (APPLE_PLATFORM) return `${modifiers.has('Shift') ? '⇧' : ''}${modifiers.has('Mod') ? '⌘' : ''}${key}`;
  return [modifiers.has('Mod') && 'Ctrl', modifiers.has('Shift') && 'Shift', key].filter(Boolean).join('+');
}

/** "Mod+Shift+Z" → "Control+Shift+Z" (or "Meta+Shift+Z"), for aria-keyshortcuts. */
export function ariaShortcut(shortcut: string): string {
  return shortcut.replace('Mod', APPLE_PLATFORM ? 'Meta' : 'Control');
}
