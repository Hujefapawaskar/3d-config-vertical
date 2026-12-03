import type Konva from 'konva';
import { describe, expect, it } from 'vitest';
import type { ImageLayer, TextLayer } from '@/core/model/configuration';
import {
  boundResize,
  minScaleFactor,
  normalizeRotation,
  proxyAttrs,
  resizePatch,
  wrapRotation,
} from './elementTransform';

const image: ImageLayer = {
  id: 'lyr_image',
  type: 'image',
  name: 'Logo',
  x: 500,
  y: 400,
  rotation: 30,
  opacity: 1,
  locked: false,
  assetId: 'ast_logo',
  width: 400,
  height: 200,
};

const text: TextLayer = {
  id: 'lyr_text',
  type: 'text',
  name: 'Headline',
  x: 0,
  y: 0,
  rotation: 0,
  opacity: 1,
  locked: false,
  text: 'Hello',
  fontFamily: 'Montserrat',
  fontWeight: 800,
  italic: false,
  fontSize: 100,
  color: '#ffffff',
  align: 'center',
};

/** Corner of a Konva box: (u, v) = (0, 0) top-left … (1, 1) bottom-right. */
function corner(box: Konva.Box, u: number, v: number): [number, number] {
  const cos = Math.cos(box.rotation);
  const sin = Math.sin(box.rotation);
  return [
    box.x + u * box.width * cos - v * box.height * sin,
    box.y + u * box.width * sin + v * box.height * cos,
  ];
}

/** `box` scaled by `factor` around its corner (u, v). */
function scaledAround(box: Konva.Box, u: number, v: number, factor: number): Konva.Box {
  const [fx, fy] = corner(box, u, v);
  return {
    x: fx + (box.x - fx) * factor,
    y: fy + (box.y - fy) * factor,
    width: box.width * factor,
    height: box.height * factor,
    rotation: box.rotation,
  };
}

describe('proxyAttrs', () => {
  it('centres the proxy on the element so it rotates around its centre', () => {
    expect(proxyAttrs(image)).toEqual({
      x: 500,
      y: 400,
      rotation: 30,
      width: 400,
      height: 200,
      offsetX: 200,
      offsetY: 100,
    });
  });
});

describe('resizePatch', () => {
  it('only patches the width of images, so the store keeps their aspect ratio', () => {
    expect(resizePatch(image, 1.5)).toEqual({ width: 600 });
  });

  it('scales the font size of text', () => {
    expect(resizePatch(text, 0.5)).toEqual({ fontSize: 50 });
  });
});

describe('minScaleFactor', () => {
  it('stops images at the minimum shortest edge and text at a quarter of it', () => {
    expect(minScaleFactor(image, 20)).toBeCloseTo(0.1);
    expect(minScaleFactor(text, 20)).toBeCloseTo(0.05);
  });
});

describe('boundResize', () => {
  const box: Konva.Box = { x: 100, y: 80, width: 200, height: 100, rotation: Math.PI / 6 };

  it('accepts growing and shrinking down to the minimum', () => {
    const grown = scaledAround(box, 0, 0, 1.4);
    expect(boundResize(box, grown, 0.5)).toBe(grown);
    const shrunk = scaledAround(box, 1, 1, 0.6);
    expect(boundResize(box, shrunk, 0.5)).toBe(shrunk);
  });

  it('refuses flipped or collapsed boxes', () => {
    expect(boundResize(box, { ...box, width: -10 }, 0.1)).toBe(box);
    expect(boundResize(box, { ...box, height: 0 }, 0.1)).toBe(box);
  });

  it.each([
    ['bottom-right', 0, 0],
    ['top-left', 1, 1],
    ['top-right', 0, 1],
    ['bottom-left', 1, 0],
    ['centred (Alt)', 0.5, 0.5],
  ])('stops exactly at the minimum, keeping the fixed point of a %s drag', (_, u, v) => {
    const bounded = boundResize(box, scaledAround(box, u, v, 0.2), 0.5);
    const expected = scaledAround(box, u, v, 0.5);
    expect(bounded.width).toBeCloseTo(expected.width);
    expect(bounded.height).toBeCloseTo(expected.height);
    expect(bounded.x).toBeCloseTo(expected.x);
    expect(bounded.y).toBeCloseTo(expected.y);
    expect(bounded.rotation).toBe(box.rotation);
  });

  it('refuses any shrink once the element is at its minimum', () => {
    expect(boundResize(box, scaledAround(box, 0, 0, 0.9), 1)).toBe(box);
  });
});

describe('wrapRotation', () => {
  it('wraps into (-180, 180] and keeps the exact value', () => {
    expect(wrapRotation(45.000000001)).toBeCloseTo(45.000000001, 10);
    expect(wrapRotation(-180)).toBe(180);
    expect(wrapRotation(190)).toBeCloseTo(-170, 10);
  });
});

describe('normalizeRotation', () => {
  it('wraps into (-180, 180] and drops float noise', () => {
    expect(normalizeRotation(45.000000001)).toBe(45);
    expect(normalizeRotation(270)).toBe(-90);
    expect(normalizeRotation(-180)).toBe(180);
    expect(normalizeRotation(540)).toBe(180);
    expect(normalizeRotation(-725)).toBe(-5);
  });
});
