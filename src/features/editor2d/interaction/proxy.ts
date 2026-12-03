import type Konva from 'konva';

/**
 * Interaction proxies: one invisible Konva node per unlocked element, sized to the element's
 * box. They receive clicks, drags and the transformer, while the artwork itself is painted
 * by the shared renderer – so clipping never interferes with hit-testing and elements that
 * stick out of the panel stay grabbable.
 */
export const PROXY_NAME = 'element-proxy';

/** Extra screen pixels around an element that still grab it (thin lines of text). */
const HIT_SLOP_PX = 4;

export function findProxy(stage: Konva.Stage, layerId: string): Konva.Node | undefined {
  return stage.findOne((node: Konva.Node) => node.hasName(PROXY_NAME) && node.id() === layerId);
}

/** Konva hitFunc: the element box grown by HIT_SLOP_PX at the current zoom. */
export function hitBoxWithSlop(context: Konva.Context, shape: Konva.Shape): void {
  const slop = HIT_SLOP_PX / shape.getAbsoluteScale().x;
  context.beginPath();
  context.rect(-slop, -slop, shape.width() + slop * 2, shape.height() + slop * 2);
  context.closePath();
  context.fillStrokeShape(shape);
}
