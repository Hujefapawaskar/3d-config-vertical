import type Konva from 'konva';
import { useEffect, useMemo, useRef } from 'react';
import { useConfiguratorStoreApi } from '@/core/store/hooks';
import { findLayer } from '@/features/editor2d/selectors';
import {
  boundResize,
  minScaleFactor,
  normalizeRotation,
  proxyAttrs,
  resizePatch,
  wrapRotation,
} from './elementTransform';

type TransformEvent = Konva.KonvaEventObject<Event>;

export interface TransformHandlers {
  onTransformStart(event: TransformEvent): void;
  onTransform(event: TransformEvent): void;
  onTransformEnd(event: TransformEvent): void;
  boundBoxFunc(oldBox: Konva.Box, newBox: Konva.Box): Konva.Box;
}

/** Below this, a decomposed scale is float noise of a pure rotation, not a resize. */
const SCALE_EPSILON = 1e-9;

/**
 * Resize/rotate through the Konva Transformer, as ONE undo step per gesture.
 *
 * Every transform frame converts the proxy's uniform scale into the model (image width – the
 * store derives the height from the aspect ratio – or text font size), resets the scale to 1
 * and re-applies the stored box to the proxy. Proxy and store therefore always agree, so the
 * next frame's scale is relative to the current size whenever React re-renders.
 *
 * The rotation is stored unrounded while the gesture runs: the Transformer keeps its own angle
 * and measures the node against it, so a rounded value written back would drift away from
 * the snap angles frame after frame. It is rounded once, when the gesture ends.
 */
export function useTransformGesture(sectionId: string): TransformHandlers {
  const store = useConfiguratorStoreApi();
  const transforming = useRef(false);
  /** Lowest scale factor the transformed element accepts (its minimum printable size). */
  const minScale = useRef(0);

  useEffect(
    () => () => {
      if (transforming.current) store.getState().actions.endInteraction();
    },
    [store],
  );

  return useMemo(() => {
    const layerOf = (node: Konva.Node) => findLayer(store.getState().configuration, sectionId, node.id());

    const measureMinScale = (node: Konva.Node) => {
      const layer = layerOf(node);
      minScale.current = layer ? minScaleFactor(layer, store.getState().product.design.minElementMm) : 0;
    };

    return {
      onTransformStart(event) {
        transforming.current = true;
        measureMinScale(event.target);
        store.getState().actions.beginInteraction('2d');
      },

      onTransform(event) {
        const node = event.target;
        const layer = layerOf(node);
        if (!layer) return;
        const factor = node.scaleX();
        node.scale({ x: 1, y: 1 });
        const resize = Math.abs(factor - 1) > SCALE_EPSILON ? resizePatch(layer, factor) : {};
        store
          .getState()
          .actions.updateLayer(
            sectionId,
            layer.id,
            { ...resize, x: node.x(), y: node.y(), rotation: wrapRotation(node.rotation()) },
            { transient: true },
          );
        const updated = layerOf(node);
        if (updated) node.setAttrs(proxyAttrs(updated));
        measureMinScale(node);
      },

      onTransformEnd(event) {
        transforming.current = false;
        const { actions } = store.getState();
        const layer = layerOf(event.target);
        if (layer) {
          actions.updateLayer(
            sectionId,
            layer.id,
            { rotation: normalizeRotation(layer.rotation) },
            { transient: true },
          );
        }
        actions.endInteraction();
      },

      boundBoxFunc: (oldBox, newBox) => boundResize(oldBox, newBox, minScale.current),
    };
  }, [store, sectionId]);
}
