/** Breathing room kept between a revealed element and the edge of its scroll container. */
const MARGIN_PX = 8;

/**
 * Scrolls the element's scrollable ancestors (innermost first) just enough to show it –
 * but never the page itself: on phones the sidebar flows below the stage, and a selection
 * made on the canvas must not yank the page away from it.
 */
export function revealInScrollContainers(element: HTMLElement): void {
  for (let container = element.parentElement; container; container = container.parentElement) {
    if (container === document.body || container === document.documentElement) return;
    if (!isScrollable(container)) continue;
    const box = container.getBoundingClientRect();
    const target = element.getBoundingClientRect();
    const delta =
      target.top - MARGIN_PX < box.top
        ? target.top - box.top - MARGIN_PX
        : target.bottom + MARGIN_PX > box.bottom
          ? target.bottom - box.bottom + MARGIN_PX
          : 0;
    if (delta !== 0) container.scrollTop += delta;
  }
}

function isScrollable(element: HTMLElement): boolean {
  const { overflowY } = getComputedStyle(element);
  return (overflowY === 'auto' || overflowY === 'scroll') && element.scrollHeight > element.clientHeight;
}
