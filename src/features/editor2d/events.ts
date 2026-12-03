/**
 * DOM events emitted by the 2D editor for other features, so they stay decoupled:
 *
 *  - EDIT_TEXT_EVENT  a text element was double-clicked/tapped on the canvas; the
 *                     properties panel focuses its text field for that element.
 */
export const EDIT_TEXT_EVENT = 'configurator:edit-text';

export interface EditTextEventDetail {
  sectionId: string;
  layerId: string;
}

export function requestTextEdit(detail: EditTextEventDetail): void {
  window.dispatchEvent(new CustomEvent<EditTextEventDetail>(EDIT_TEXT_EVENT, { detail }));
}

/** Subscribes to text-edit requests; returns the unsubscribe function. */
export function onTextEditRequest(handler: (detail: EditTextEventDetail) => void): () => void {
  const listener = (event: Event) => handler((event as CustomEvent<EditTextEventDetail>).detail);
  window.addEventListener(EDIT_TEXT_EVENT, listener);
  return () => window.removeEventListener(EDIT_TEXT_EVENT, listener);
}
