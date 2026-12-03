import { describe, expect, it } from 'vitest';
import {
  cloneLayer,
  createImageLayer,
  createTextLayer,
  defaultPlacementCenter,
  rescaleLayers,
  scaleLayer,
} from '@/core/configuration/layers';
import { layerBounds, layerCorners } from '@/core/geometry/layerGeometry';
import { pointInPolygon, polygonCentroid } from '@/core/geometry/polygon';
import type { ImageLayer, Layer, TextLayer } from '@/core/model/configuration';
import { canopyTent } from '@/products/canopy-tent/product';
import { imageAsset, imageLayer, sectionContext, textLayer } from '@/test/fixtures';

const sectionIds = canopyTent.sections.map((section) => section.id);

function asImage(layer: Layer): ImageLayer {
  if (layer.type !== 'image') throw new Error('Expected an image layer');
  return layer;
}

function asText(layer: Layer): TextLayer {
  if (layer.type !== 'text') throw new Error('Expected a text layer');
  return layer;
}

describe('defaultPlacementCenter', () => {
  it("is the centroid of the panel's outline", () => {
    const context = sectionContext('roof-front');
    expect(defaultPlacementCenter(context)).toEqual(polygonCentroid(context.outline));
  });
});

describe('createImageLayer', () => {
  it.each(sectionIds)('places a new image fully inside the %s panel, at its centroid', (sectionId) => {
    const context = sectionContext(sectionId);
    const layer = createImageLayer(imageAsset(), context);
    expect([layer.x, layer.y]).toEqual(defaultPlacementCenter(context));
    for (const corner of layerCorners(layer, layer))
      expect(pointInPolygon(corner, context.outline)).toBe(true);
  });

  it('takes the aspect ratio from the image and the name from the file', () => {
    const tall = imageAsset({ id: 'ast_tall', name: 'tall.svg', width: 300, height: 900 });
    const layer = createImageLayer(tall, sectionContext('valance-front'));
    expect(layer.width / layer.height).toBeCloseTo(1 / 3, 12);
    expect(layer).toMatchObject({
      type: 'image',
      assetId: 'ast_tall',
      name: 'tall.svg',
      rotation: 0,
      opacity: 1,
    });
    expect(layer.locked).toBe(false);
    expect(layer.id).toMatch(/^lyr_/);
  });
});

describe('createTextLayer', () => {
  const context = sectionContext('roof-front');

  it('creates a readable default text in the middle of the panel', () => {
    const layer = createTextLayer(context, { fontFamily: 'Inter' });
    expect(layer).toMatchObject({
      type: 'text',
      text: 'Your text',
      name: 'Your text',
      fontFamily: 'Inter',
      fontWeight: 700,
      italic: false,
      color: '#ffffff',
      align: 'center',
      rotation: 0,
    });
    expect([layer.x, layer.y]).toEqual(defaultPlacementCenter(context));
    expect(layer.fontSize).toBeGreaterThanOrEqual(5);
    expect(layer.fontSize).toBeLessThan(context.size.height);
  });

  it('honours the initial values', () => {
    const init = {
      fontFamily: 'Oswald',
      text: 'SALE',
      fontSize: 120,
      color: '#ff0000',
      x: 10,
      y: 20,
      rotation: 15,
    };
    expect(createTextLayer(context, init)).toMatchObject(init);
  });

  it('names the element after its first line (40 characters at most)', () => {
    expect(createTextLayer(context, { fontFamily: 'Inter', text: 'First line\nSecond' }).name).toBe(
      'First line',
    );
    expect(createTextLayer(context, { fontFamily: 'Inter', text: 'x'.repeat(60) }).name).toHaveLength(40);
    expect(createTextLayer(context, { fontFamily: 'Inter', text: '\nonly below' }).name).toBe('Text');
  });
});

describe('scaleLayer', () => {
  it('scales both edges of an image, keeping its aspect ratio and position', () => {
    const scaled = scaleLayer(imageLayer(), 1.5);
    expect(scaled).toMatchObject({ width: 600, height: 300, x: 500, y: 300 });
  });

  it('scales the font size of a text', () => {
    expect(scaleLayer(textLayer({ fontSize: 80 }), 0.5).fontSize).toBe(40);
  });

  it('returns a new element', () => {
    const original = imageLayer();
    scaleLayer(original, 2);
    expect(original.width).toBe(400);
  });
});

describe('rescaleLayers', () => {
  const from = { width: 1000, height: 500 };
  const to = { width: 500, height: 500 };

  it('keeps relative positions and scales sizes uniformly by the smaller ratio', () => {
    const [image, text] = rescaleLayers([imageLayer(), textLayer({ x: 1000, y: 0 })], from, to);
    expect(asImage(image)).toMatchObject({ x: 250, y: 300, width: 200, height: 100 });
    expect(asText(text)).toMatchObject({ x: 500, y: 0, fontSize: 50 });
  });

  it('never stretches an image', () => {
    for (const target of [to, { width: 3000, height: 200 }, { width: 120, height: 900 }]) {
      const [image] = rescaleLayers([imageLayer()], from, target);
      expect(asImage(image).width / asImage(image).height).toBeCloseTo(2, 12);
    }
  });

  it('keeps an element that fitted the old panel inside the new one', () => {
    const [image] = rescaleLayers([imageLayer({ x: 790, y: 390 })], from, { width: 300, height: 600 });
    const bounds = layerBounds(image, asImage(image));
    expect(bounds.minX).toBeGreaterThanOrEqual(0);
    expect(bounds.maxX).toBeLessThanOrEqual(300);
    expect(bounds.minY).toBeGreaterThanOrEqual(0);
    expect(bounds.maxY).toBeLessThanOrEqual(600);
  });

  it('is the identity for an unchanged panel size', () => {
    const layers = [imageLayer(), textLayer()];
    expect(rescaleLayers(layers, from, from)).toEqual(layers);
  });
});

describe('cloneLayer', () => {
  it('copies an element under a new id, optionally nudged', () => {
    const original = textLayer();
    const copy = cloneLayer(original, [12, -3]);
    expect(copy.id).not.toBe(original.id);
    expect(copy).toEqual({ ...original, id: copy.id, x: 512, y: 297 });
    expect(cloneLayer(original)).toMatchObject({ x: 500, y: 300 });
  });
});
