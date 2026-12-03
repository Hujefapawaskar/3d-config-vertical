import { describe, expect, it } from 'vitest';
import { applyAffine, composeAffine } from '@/core/geometry/affine';
import { pointInPolygon, polygonBounds, polygonCentroid } from '@/core/geometry/polygon';
import {
  atlasFromDesignMm,
  designMmFromUv,
  findZone,
  findZoneAtUv,
  productionScale,
  uvFromDesignMm,
  uvToDesignPoint,
  zoneDesignSize,
  zoneOutlineMm,
} from '@/core/geometry/sectionSpace';
import type { Point2 } from '@/core/model/product';
import { canopyTent } from '@/products/canopy-tent/product';

const models = Object.values(canopyTent.models);
const zones = models.flatMap((model) =>
  model.zones.sections.map((zone) => ({ name: `${model.id} ${zone.id}`, model, zone })),
);

const expectPoint = ([x, y]: Point2, [ex, ey]: Point2, digits = 6) => {
  expect(x).toBeCloseTo(ex, digits);
  expect(y).toBeCloseTo(ey, digits);
};

describe('productionScale', () => {
  it.each(models)('prints the $id model at the width of the tent that is sold', (model) => {
    const modeledWidth = model.zones.bounds.max[0] - model.zones.bounds.min[0];
    expect(productionScale(model) * modeledWidth).toBeCloseTo(model.nominalWidthMm, 6);
  });

  it('gives the 6.5 ft tent, modelled at the 5 ft footprint, a 30% larger print', () => {
    const [five, sixAndHalf] = [canopyTent.models['5x5'], canopyTent.models['6.5x6.5']];
    const width = (model: typeof five) => zoneDesignSize(model.zones.sections[0], model).width;
    expect(width(sixAndHalf) / width(five)).toBeCloseTo(1.3, 1);
  });
});

describe.each(zones)('$name', ({ model, zone }) => {
  const size = zoneDesignSize(zone, model);
  const toUv = uvFromDesignMm(zone, size);
  const samples: Point2[] = [
    [0, 0],
    [size.width, 0],
    [size.width / 2, size.height / 2],
    [size.width * 0.2, size.height * 0.9],
  ];

  it('scales the modelled panel uniformly to millimetres (same aspect ratio)', () => {
    expect(size.width / size.height).toBeCloseTo(zone.size.width / zone.size.height, 12);
    expect(size.width).toBeCloseTo(zone.size.width * productionScale(model), 9);
  });

  it('round-trips design millimetres through UV', () => {
    const toDesign = designMmFromUv(zone, size);
    for (const point of samples) {
      expectPoint(applyAffine(toDesign, applyAffine(toUv, point)), point);
      expectPoint(uvToDesignPoint(zone, size, applyAffine(toUv, point)), point);
    }
  });

  it("maps the design rectangle onto the panel's UV island", () => {
    const corners = [samples[0], samples[1], [size.width, size.height], [0, size.height]] as Point2[];
    const { minX, minY, maxX, maxY } = polygonBounds(corners.map((corner) => applyAffine(toUv, corner)));
    const [u0, v0, u1, v1] = zone.uvBounds;
    [minX, minY, maxX, maxY].forEach((value, i) => expect(value).toBeCloseTo([u0, v0, u1, v1][i], 4));
  });

  it('places design pixels on a texture atlas at UV × atlas size', () => {
    const atlas = atlasFromDesignMm(zone, size, 2048);
    for (const point of samples) {
      const [u, v] = applyAffine(toUv, point);
      expectPoint(applyAffine(atlas, point), [u * 2048, v * 2048], 6);
    }
    expect(atlas).toEqual(composeAffine([2048, 0, 0, 2048, 0, 0], toUv));
  });

  it('keeps the outline inside the design rectangle, touching all four sides', () => {
    const outline = zoneOutlineMm(zone, size);
    const rounding = 1e-6 * size.width;
    for (const [x, y] of outline) {
      expect(x).toBeGreaterThanOrEqual(-rounding);
      expect(x).toBeLessThanOrEqual(size.width + rounding);
      expect(y).toBeGreaterThanOrEqual(-rounding);
      expect(y).toBeLessThanOrEqual(size.height + rounding);
    }
    // The outline is simplified (≈ 0.8 px of the atlas), so it may stop ~1 mm short of a side.
    const slack = 0.001 * Math.max(size.width, size.height);
    const bounds = polygonBounds(outline);
    expect(bounds.minX).toBeLessThan(slack);
    expect(bounds.minY).toBeLessThan(slack);
    expect(bounds.maxX).toBeGreaterThan(size.width - slack);
    expect(bounds.maxY).toBeGreaterThan(size.height - slack);
  });

  it('finds this zone under a UV point inside the panel and inside each hem', () => {
    const interior = applyAffine(zone.uvFromDesign, polygonCentroid(zone.outline));
    expect(pointInPolygon(interior, zone.printPolygons[0])).toBe(true);
    expect(findZoneAtUv(model.zones.sections, interior)?.id).toBe(zone.id);
    for (const hem of zone.printPolygons.slice(1)) {
      expect(findZoneAtUv(model.zones.sections, polygonCentroid(hem))?.id).toBe(zone.id);
    }
  });

  it('is found by its section id', () => {
    expect(findZone(model, zone.id)).toBe(zone);
  });
});

describe('findZoneAtUv / findZone misses', () => {
  const model = canopyTent.models['8x8'];

  it('returns undefined outside every print polygon', () => {
    expect(findZoneAtUv(model.zones.sections, [-0.5, -0.5])).toBeUndefined();
    expect(findZoneAtUv(model.zones.sections, [1.5, 0.5])).toBeUndefined();
  });

  it('returns undefined for an unknown section', () => {
    expect(findZone(model, 'sidewall-front')).toBeUndefined();
  });
});
