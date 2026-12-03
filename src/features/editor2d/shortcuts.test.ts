// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  commandForKey,
  isShortcutBlocked,
  isTextEntryTarget,
  type EditorCommand,
  type KeyInput,
} from './shortcuts';

const key = (k: string, modifiers: Partial<Omit<KeyInput, 'key'>> = {}): KeyInput => ({
  key: k,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  ...modifiers,
});

describe('commandForKey', () => {
  it('maps undo and redo on Ctrl and Cmd', () => {
    expect(commandForKey(key('z', { ctrlKey: true }))).toEqual({ type: 'undo' });
    expect(commandForKey(key('z', { metaKey: true }))).toEqual({ type: 'undo' });
    expect(commandForKey(key('Z', { ctrlKey: true, shiftKey: true }))).toEqual({ type: 'redo' });
    expect(commandForKey(key('Z', { metaKey: true, shiftKey: true }))).toEqual({ type: 'redo' });
    expect(commandForKey(key('y', { ctrlKey: true }))).toEqual({ type: 'redo' });
  });

  it('maps duplicate, remove and deselect', () => {
    expect(commandForKey(key('d', { ctrlKey: true }))).toEqual({ type: 'duplicate' });
    expect(commandForKey(key('Delete'))).toEqual({ type: 'remove' });
    expect(commandForKey(key('Backspace'))).toEqual({ type: 'remove' });
    expect(commandForKey(key('Escape'))).toEqual({ type: 'deselect' });
  });

  it('nudges by 5 mm, or 25 mm with Shift', () => {
    expect(commandForKey(key('ArrowLeft'))).toEqual({ type: 'nudge', delta: [-5, 0] });
    expect(commandForKey(key('ArrowDown', { shiftKey: true }))).toEqual({ type: 'nudge', delta: [0, 25] });
  });

  it('leaves other combinations to the browser and the rest of the app', () => {
    expect(commandForKey(key('z', { ctrlKey: true, altKey: true }))).toBeNull();
    expect(commandForKey(key('y', { metaKey: true }))).toBeNull();
    expect(commandForKey(key('d', { ctrlKey: true, shiftKey: true }))).toBeNull();
    expect(commandForKey(key('ArrowLeft', { ctrlKey: true }))).toBeNull();
    expect(commandForKey(key('Delete', { shiftKey: true }))).toBeNull();
    expect(commandForKey(key('a'))).toBeNull();
  });
});

describe('isShortcutBlocked', () => {
  const nudge: EditorCommand = { type: 'nudge', delta: [5, 0] };
  const undo: EditorCommand = { type: 'undo' };

  it('never takes keys from text entry or dialogs', () => {
    document.body.innerHTML = `
      <input id="field" />
      <div contenteditable="true"><span id="rich">text</span></div>
      <div role="dialog"><button id="in-dialog">OK</button></div>`;
    const field = document.getElementById('field');
    expect(isTextEntryTarget(field)).toBe(true);
    expect(isShortcutBlocked(field, undo)).toBe(true);
    expect(isShortcutBlocked(document.getElementById('rich'), undo)).toBe(true);
    expect(isShortcutBlocked(document.getElementById('in-dialog'), undo)).toBe(true);
  });

  it('leaves arrow keys to widgets that navigate with them', () => {
    document.body.innerHTML = `
      <div role="radiogroup"><button id="card" role="radio">5 × 5 ft</button></div>
      <section id="editor" tabindex="0"></section>`;
    const card = document.getElementById('card');
    expect(isShortcutBlocked(card, nudge)).toBe(true);
    expect(isShortcutBlocked(card, undo)).toBe(false);
    expect(isShortcutBlocked(document.getElementById('editor'), nudge)).toBe(false);
    expect(isShortcutBlocked(window, undo)).toBe(false);
  });
});
