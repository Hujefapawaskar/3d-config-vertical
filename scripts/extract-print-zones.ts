/**
 * Print-zone extractor – derives the customizable sections of a product from its GLB.
 *
 *   node scripts/extract-print-zones.ts [model.glb ...] [--out <dir>] [--debug <dir>]
 *        [--print-material fabric_Mat] [--lining-material Inner_fabric]
 *
 * The configurator never hard-codes where a panel lives in the texture. Instead this
 * script reads the model's UV layout once (at build time) and emits a small JSON file
 * per model that the app imports. For every section it records:
 *
 *  - uvFromDesign  affine transform: normalized design space (x→right, y→down, as seen
 *                  by a person standing outside the tent) → texture UV space. It is
 *                  derived from the surface Jacobian (dP/du, dP/dv), so text is never
 *                  upside-down or mirrored on the 3D model.
 *  - size          physical width/height of the flattened panel in meters. The 2D editor
 *                  uses this aspect ratio, which is what keeps logos undistorted in 3D.
 *  - outline       the panel's true boundary (design space) for the 2D clip/guide.
 *  - printPolygons UV polygons the section paints (panel + its hems).
 *  - liningPolygons UV polygons of the inner fabric behind the panel.
 *  - anchor        centroid + outward normal, used to frame the camera on the section.
 *
 * Adding a new product = export its GLB with one UV island per printable panel and run
 * this script; the runtime (rendering, picking, 2D editor) is fully data-driven.
 */
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { NodeIO, type Document, type Material } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';

type Vec2 = [number, number];
type Vec3 = [number, number, number];
type Affine = [number, number, number, number, number, number];
type Side = 'front' | 'back' | 'left' | 'right';
type Kind = 'roof' | 'valance' | 'hem';

// ---------------------------------------------------------------------------------------
// Small vector helpers
// ---------------------------------------------------------------------------------------
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const length = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);
const normalize = (a: Vec3): Vec3 => scale(a, 1 / (length(a) || 1));
const round = (x: number, digits = 5): number => Number(x.toFixed(digits));

// ---------------------------------------------------------------------------------------
// Geometry extraction
// ---------------------------------------------------------------------------------------
interface MeshData {
  positions: Vec3[];
  normals: Vec3[];
  uvs: Vec2[];
  triangles: [number, number, number][];
}

/** Collects every primitive using `material` (world space), merged into one vertex list. */
function collectMesh(document: Document, material: Material): MeshData {
  const data: MeshData = { positions: [], normals: [], uvs: [], triangles: [] };
  for (const node of document.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const m = node.getWorldMatrix(); // column-major 4x4
    const toWorld = (p: ArrayLike<number>): Vec3 => [
      m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
      m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
      m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
    ];
    const toWorldDir = (n: ArrayLike<number>): Vec3 =>
      normalize([
        m[0] * n[0] + m[4] * n[1] + m[8] * n[2],
        m[1] * n[0] + m[5] * n[1] + m[9] * n[2],
        m[2] * n[0] + m[6] * n[1] + m[10] * n[2],
      ]);

    for (const prim of mesh.listPrimitives()) {
      if (prim.getMaterial() !== material) continue;
      const pos = prim.getAttribute('POSITION');
      const nrm = prim.getAttribute('NORMAL');
      const uv = prim.getAttribute('TEXCOORD_0');
      const idx = prim.getIndices();
      if (!pos || !nrm || !uv || !idx)
        throw new Error(`Primitive of ${material.getName()} lacks POSITION/NORMAL/UV/indices`);

      const offset = data.positions.length;
      const el: number[] = [];
      for (let i = 0; i < pos.getCount(); i++) {
        data.positions.push(toWorld(pos.getElement(i, el)));
        data.normals.push(toWorldDir(nrm.getElement(i, el)));
        const t = uv.getElement(i, el);
        data.uvs.push([t[0], t[1]]);
      }
      const indices = idx.getArray()!;
      for (let i = 0; i < indices.length; i += 3) {
        data.triangles.push([indices[i] + offset, indices[i + 1] + offset, indices[i + 2] + offset]);
      }
    }
  }
  if (data.triangles.length === 0) throw new Error(`No geometry uses material "${material.getName()}"`);
  return data;
}

// ---------------------------------------------------------------------------------------
// UV islands
// ---------------------------------------------------------------------------------------
class UnionFind {
  private readonly parent: Int32Array;
  constructor(size: number) {
    this.parent = new Int32Array(size).map((_, i) => i);
  }
  find(a: number): number {
    while (this.parent[a] !== a) {
      this.parent[a] = this.parent[this.parent[a]];
      a = this.parent[a];
    }
    return a;
  }
  union(a: number, b: number): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent[ra] = rb;
  }
}

interface Island {
  triangles: number[]; // indices into MeshData.triangles
  area: number; // m²
  centroid: Vec3;
  normal: Vec3; // area-weighted mean vertex normal (unit)
  min: Vec3;
  max: Vec3;
  uvMin: Vec2;
  uvMax: Vec2;
  dPdu: Vec3; // area-weighted mean Jacobian column (m per UV unit)
  dPdv: Vec3;
  metersPerU: number;
  metersPerV: number;
}

/**
 * Splits a mesh into islands = index-connected triangle groups. Each printable panel is
 * one such group; the rolled valance hems are separate groups (they share UVs with the
 * valance edge but not vertices), which keeps them out of the valance's design area –
 * they are painted with the section background instead of receiving artwork.
 */
function findIslands(mesh: MeshData): Island[] {
  const uf = new UnionFind(mesh.positions.length);
  for (const [a, b, c] of mesh.triangles) {
    uf.union(a, b);
    uf.union(b, c);
  }

  const groups = new Map<number, number[]>();
  mesh.triangles.forEach(([a], t) => {
    const root = uf.find(a);
    const list = groups.get(root);
    if (list) list.push(t);
    else groups.set(root, [t]);
  });

  return [...groups.values()].map((triangles) => analyzeIsland(mesh, triangles));
}

function analyzeIsland(mesh: MeshData, triangles: number[]): Island {
  let area = 0;
  let centroid: Vec3 = [0, 0, 0];
  let normal: Vec3 = [0, 0, 0];
  let dPdu: Vec3 = [0, 0, 0];
  let dPdv: Vec3 = [0, 0, 0];
  let metersPerU = 0;
  let metersPerV = 0;
  let jacobianWeight = 0;
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  const uvMin: Vec2 = [Infinity, Infinity];
  const uvMax: Vec2 = [-Infinity, -Infinity];

  for (const t of triangles) {
    const [ia, ib, ic] = mesh.triangles[t];
    const [pa, pb, pc] = [mesh.positions[ia], mesh.positions[ib], mesh.positions[ic]];
    const [ta, tb, tc] = [mesh.uvs[ia], mesh.uvs[ib], mesh.uvs[ic]];
    const e1 = sub(pb, pa);
    const e2 = sub(pc, pa);
    const triArea = length(cross(e1, e2)) / 2;
    area += triArea;
    centroid = add(centroid, scale(add(add(pa, pb), pc), triArea / 3));
    for (const i of [ia, ib, ic]) {
      normal = add(normal, scale(mesh.normals[i], triArea));
      for (let k = 0; k < 3; k++) {
        min[k] = Math.min(min[k], mesh.positions[i][k]);
        max[k] = Math.max(max[k], mesh.positions[i][k]);
      }
      for (let k = 0; k < 2; k++) {
        uvMin[k] = Math.min(uvMin[k], mesh.uvs[i][k]);
        uvMax[k] = Math.max(uvMax[k], mesh.uvs[i][k]);
      }
    }

    // Jacobian: solve [dPdu dPdv] · [Δuv1 Δuv2] = [e1 e2]
    const du1 = tb[0] - ta[0];
    const dv1 = tb[1] - ta[1];
    const du2 = tc[0] - ta[0];
    const dv2 = tc[1] - ta[1];
    const det = du1 * dv2 - du2 * dv1;
    if (Math.abs(det) < 1e-12 || triArea < 1e-12) continue;
    const pu = scale(sub(scale(e1, dv2), scale(e2, dv1)), 1 / det);
    const pv = scale(sub(scale(e2, du1), scale(e1, du2)), 1 / det);
    dPdu = add(dPdu, scale(pu, triArea));
    dPdv = add(dPdv, scale(pv, triArea));
    metersPerU += length(pu) * triArea;
    metersPerV += length(pv) * triArea;
    jacobianWeight += triArea;
  }

  return {
    triangles,
    area,
    centroid: scale(centroid, 1 / area),
    normal: normalize(normal),
    min,
    max,
    uvMin,
    uvMax,
    dPdu: scale(dPdu, 1 / jacobianWeight),
    dPdv: scale(dPdv, 1 / jacobianWeight),
    metersPerU: metersPerU / jacobianWeight,
    metersPerV: metersPerV / jacobianWeight,
  };
}

// ---------------------------------------------------------------------------------------
// Classification: which side / which kind of panel is an island?
// ---------------------------------------------------------------------------------------
interface ModelFrame {
  center: Vec3;
  halfExtent: number;
}

function modelFrame(mesh: MeshData): ModelFrame {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const p of mesh.positions) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], p[k]);
      max[k] = Math.max(max[k], p[k]);
    }
  }
  return {
    center: scale(add(min, max), 0.5),
    halfExtent: Math.max(max[0] - min[0], max[2] - min[2]) / 2,
  };
}

const SIDE_DIRECTION: Record<Side, Vec3> = {
  front: [0, 0, 1],
  back: [0, 0, -1],
  right: [1, 0, 0],
  left: [-1, 0, 0],
};

function classify(island: Island, frame: ModelFrame): { side: Side; kind: Kind } {
  const dx = island.centroid[0] - frame.center[0];
  const dz = island.centroid[2] - frame.center[2];
  const alongX = Math.abs(dx) > Math.abs(dz);
  const side: Side = alongX ? (dx > 0 ? 'right' : 'left') : dz > 0 ? 'front' : 'back';

  // Vertical pieces (valances, hems) are thin along their side axis; roof peaks span to the center.
  const depth = alongX ? island.max[0] - island.min[0] : island.max[2] - island.min[2];
  const height = island.max[1] - island.min[1];
  const isVertical = depth < 0.2 * frame.halfExtent;
  const kind: Kind = !isVertical ? 'roof' : height < 0.06 ? 'hem' : 'valance';
  return { side, kind };
}

// ---------------------------------------------------------------------------------------
// Orientation: design space (as seen from outside) → UV space
// ---------------------------------------------------------------------------------------
interface UvAxis {
  axis: 'u' | 'v';
  sign: 1 | -1;
  alignment: number; // cosine between the true direction and the snapped axis
}

/** Least-squares UV direction whose 3D image (via the Jacobian) best matches `t`. */
function uvDirectionOf(island: Island, t: Vec3): Vec2 {
  const { dPdu: pu, dPdv: pv } = island;
  const a = dot(pu, pu);
  const b = dot(pu, pv);
  const c = dot(pv, pv);
  const r1 = dot(pu, t);
  const r2 = dot(pv, t);
  const det = a * c - b * b;
  return [(c * r1 - b * r2) / det, (a * r2 - b * r1) / det];
}

function snapToAxis(d: Vec2): UvAxis {
  const len = Math.hypot(d[0], d[1]);
  return Math.abs(d[0]) >= Math.abs(d[1])
    ? { axis: 'u', sign: d[0] >= 0 ? 1 : -1, alignment: Math.abs(d[0]) / len }
    : { axis: 'v', sign: d[1] >= 0 ? 1 : -1, alignment: Math.abs(d[1]) / len };
}

/**
 * Builds the affine map  normalized design (x,y ∈ [0,1]) → UV  in canvas order
 * [a, b, c, d, e, f]:  u = a·x + c·y + e,  v = b·x + d·y + f.
 */
function designToUvAffine(island: Island, right: UvAxis, down: UvAxis): Affine {
  const span = { u: island.uvMax[0] - island.uvMin[0], v: island.uvMax[1] - island.uvMin[1] };
  const start = (axis: UvAxis): number =>
    axis.axis === 'u'
      ? axis.sign > 0
        ? island.uvMin[0]
        : island.uvMax[0]
      : axis.sign > 0
        ? island.uvMin[1]
        : island.uvMax[1];
  const out: Affine = [0, 0, 0, 0, 0, 0];
  if (right.axis === 'u') {
    out[0] = right.sign * span.u;
    out[4] = start(right);
  } else {
    out[1] = right.sign * span.v;
    out[5] = start(right);
  }
  if (down.axis === 'u') {
    out[2] = down.sign * span.u;
    out[4] = start(down);
  } else {
    out[3] = down.sign * span.v;
    out[5] = start(down);
  }
  return out;
}

function invertAffine([a, b, c, d, e, f]: Affine): Affine {
  const det = a * d - b * c;
  return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det];
}

const applyAffine = ([a, b, c, d, e, f]: Affine, [x, y]: Vec2): Vec2 => [
  a * x + c * y + e,
  b * x + d * y + f,
];

// ---------------------------------------------------------------------------------------
// Island boundary → simplified polygon
// ---------------------------------------------------------------------------------------
function boundaryPolygon(mesh: MeshData, island: Island): Vec2[] {
  // Topological vertex ids by UV, so seams inside an island don't create fake borders.
  const ids = new Map<string, number>();
  const uvOf: Vec2[] = [];
  const idOf = (vertex: number): number => {
    const [u, v] = mesh.uvs[vertex];
    const key = `${Math.round(u * 1e6)},${Math.round(v * 1e6)}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = uvOf.length;
      ids.set(key, id);
      uvOf.push([u, v]);
    }
    return id;
  };

  const edges = new Map<string, { from: number; to: number; count: number }>();
  for (const t of island.triangles) {
    const tri = mesh.triangles[t].map(idOf);
    for (let k = 0; k < 3; k++) {
      const from = tri[k];
      const to = tri[(k + 1) % 3];
      if (from === to) continue;
      const key = from < to ? `${from}:${to}` : `${to}:${from}`;
      const edge = edges.get(key);
      if (edge) edge.count++;
      else edges.set(key, { from, to, count: 1 });
    }
  }

  const next = new Map<number, number[]>();
  for (const { from, to, count } of edges.values()) {
    if (count !== 1) continue;
    const list = next.get(from);
    if (list) list.push(to);
    else next.set(from, [to]);
  }

  // Walk every boundary loop and keep the one enclosing the largest area (outer border).
  let best: Vec2[] = [];
  let bestArea = 0;
  while (next.size > 0) {
    const [startId] = next.keys();
    const loop: number[] = [];
    let current = startId;
    for (let guard = 0; guard < 1e6; guard++) {
      loop.push(current);
      const outgoing = next.get(current);
      if (!outgoing || outgoing.length === 0) break;
      const to = outgoing.pop()!;
      if (outgoing.length === 0) next.delete(current);
      current = to;
      if (current === startId) break;
    }
    next.delete(startId);
    const polygon = loop.map((id) => uvOf[id]);
    const area = Math.abs(signedArea(polygon));
    if (area > bestArea) {
      bestArea = area;
      best = polygon;
    }
  }
  return simplifyClosed(best, 0.0004); // ≈0.8px tolerance on a 2048px atlas
}

function signedArea(polygon: Vec2[]): number {
  let sum = 0;
  for (let i = 0; i < polygon.length; i++) {
    const [x1, y1] = polygon[i];
    const [x2, y2] = polygon[(i + 1) % polygon.length];
    sum += x1 * y2 - x2 * y1;
  }
  return sum / 2;
}

function distanceToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function simplifyOpen(points: Vec2[], tolerance: number): Vec2[] {
  if (points.length < 3) return points;
  let maxDistance = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const d = distanceToSegment(points[i], points[0], points[points.length - 1]);
    if (d > maxDistance) {
      maxDistance = d;
      index = i;
    }
  }
  if (maxDistance <= tolerance) return [points[0], points[points.length - 1]];
  const left = simplifyOpen(points.slice(0, index + 1), tolerance);
  const right = simplifyOpen(points.slice(index), tolerance);
  return [...left.slice(0, -1), ...right];
}

/** Douglas–Peucker for a closed ring: split at the point farthest from the first one. */
function simplifyClosed(ring: Vec2[], tolerance: number): Vec2[] {
  if (ring.length < 4) return ring;
  let far = 0;
  let farDistance = 0;
  ring.forEach((p, i) => {
    const d = Math.hypot(p[0] - ring[0][0], p[1] - ring[0][1]);
    if (d > farDistance) {
      farDistance = d;
      far = i;
    }
  });
  const first = simplifyOpen(ring.slice(0, far + 1), tolerance);
  const second = simplifyOpen([...ring.slice(far), ring[0]], tolerance);
  return [...first.slice(0, -1), ...second.slice(0, -1)];
}

// ---------------------------------------------------------------------------------------
// Assembly
// ---------------------------------------------------------------------------------------
const SIDES: Side[] = ['front', 'right', 'back', 'left'];

interface SectionZone {
  id: string;
  kind: 'roof' | 'valance';
  side: Side;
  size: { width: number; height: number };
  uvBounds: [number, number, number, number];
  uvFromDesign: Affine;
  outline: Vec2[];
  printPolygons: Vec2[][];
  liningPolygons: Vec2[][];
  anchor: { position: Vec3; normal: Vec3 };
}

function buildSection(
  mesh: MeshData,
  frame: ModelFrame,
  side: Side,
  kind: 'roof' | 'valance',
  main: Island,
  hems: Island[],
  lining: { mesh: MeshData; islands: Island[] },
  report: string[],
): SectionZone {
  // Outward normal (outer print fabric faces away from the tent's center).
  let n = main.normal;
  const outward = SIDE_DIRECTION[side];
  if (dot([n[0], 0, n[2]], outward) < 0) n = scale(n, -1);

  // "Up" as perceived on the panel: world up projected onto the panel's tangent plane
  // (vertical for valances, up-slope toward the peak for roof panels).
  const up = normalize(sub([0, 1, 0], scale(n, n[1])));
  const right = normalize(cross(up, n)); // viewer outside, looking at the panel

  const rightAxis = snapToAxis(uvDirectionOf(main, right));
  const downAxis = snapToAxis(uvDirectionOf(main, scale(up, -1)));
  if (rightAxis.axis === downAxis.axis) throw new Error(`${kind}-${side}: degenerate UV orientation`);

  const uvFromDesign = designToUvAffine(main, rightAxis, downAxis);
  const designFromUv = invertAffine(uvFromDesign);
  const spanOf = (axis: UvAxis): number =>
    axis.axis === 'u' ? main.uvMax[0] - main.uvMin[0] : main.uvMax[1] - main.uvMin[1];
  const metersOf = (axis: UvAxis): number => (axis.axis === 'u' ? main.metersPerU : main.metersPerV);
  const size = {
    width: spanOf(rightAxis) * metersOf(rightAxis),
    height: spanOf(downAxis) * metersOf(downAxis),
  };

  const mainPolygon = boundaryPolygon(mesh, main);
  const liningIslands = lining.islands.filter((island) => {
    const c = classify(island, frame);
    return c.side === side && (c.kind === kind || (kind === 'valance' && c.kind === 'hem'));
  });

  report.push(
    `  ${kind}-${side}`.padEnd(18) +
      `size ${size.width.toFixed(3)}×${size.height.toFixed(3)} m  ` +
      `right→${rightAxis.sign > 0 ? '+' : '-'}${rightAxis.axis} (${rightAxis.alignment.toFixed(3)})  ` +
      `down→${downAxis.sign > 0 ? '+' : '-'}${downAxis.axis} (${downAxis.alignment.toFixed(3)})  ` +
      `texel ratio u/v ${(main.metersPerU / main.metersPerV).toFixed(3)}  ` +
      `outline ${mainPolygon.length} pts  hems ${hems.length}  lining ${liningIslands.length}`,
  );

  const r2 = (p: Vec2): Vec2 => [round(p[0]), round(p[1])];
  return {
    id: `${kind}-${side}`,
    kind,
    side,
    size: { width: round(size.width, 4), height: round(size.height, 4) },
    uvBounds: [round(main.uvMin[0]), round(main.uvMin[1]), round(main.uvMax[0]), round(main.uvMax[1])],
    uvFromDesign: uvFromDesign.map((x) => round(x, 6)) as Affine,
    outline: mainPolygon.map((p) => r2(applyAffine(designFromUv, p))),
    printPolygons: [mainPolygon, ...hems.map((h) => boundaryPolygon(mesh, h))].map((poly) => poly.map(r2)),
    liningPolygons: liningIslands.map((island) => boundaryPolygon(lining.mesh, island).map(r2)),
    anchor: {
      position: main.centroid.map((x) => round(x, 4)) as Vec3,
      normal: n.map((x) => round(x, 4)) as Vec3,
    },
  };
}

async function extract(file: string, printMaterialName: string, liningMaterialName: string) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const document = await io.read(file);
  const materials = document.getRoot().listMaterials();
  const printMaterial = materials.find((m) => m.getName() === printMaterialName);
  const liningMaterial = materials.find((m) => m.getName() === liningMaterialName);
  if (!printMaterial) throw new Error(`${file}: material "${printMaterialName}" not found`);

  const mesh = collectMesh(document, printMaterial);
  const frame = modelFrame(mesh);
  const islands = findIslands(mesh);
  const lining = liningMaterial
    ? (() => {
        const liningMesh = collectMesh(document, liningMaterial);
        return { mesh: liningMesh, islands: findIslands(liningMesh) };
      })()
    : { mesh, islands: [] };

  const report: string[] = [
    `${basename(file)}: ${islands.length} print islands, ${lining.islands.length} lining islands`,
  ];
  const sections: SectionZone[] = [];
  for (const kind of ['roof', 'valance'] as const) {
    for (const side of SIDES) {
      const candidates = islands.filter((island) => {
        const c = classify(island, frame);
        return c.side === side && c.kind === kind;
      });
      if (candidates.length !== 1) {
        throw new Error(
          `${file}: expected exactly one ${kind} island on the ${side} side, found ${candidates.length}`,
        );
      }
      const hems =
        kind === 'valance'
          ? islands.filter((island) => {
              const c = classify(island, frame);
              return c.side === side && c.kind === 'hem';
            })
          : [];
      sections.push(buildSection(mesh, frame, side, kind, candidates[0], hems, lining, report));
    }
  }

  // Model bounds over all geometry (frame included) for camera framing.
  let min: Vec3 = [Infinity, Infinity, Infinity];
  let max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const node of document.getRoot().listNodes()) {
    const nodeMesh = node.getMesh();
    if (!nodeMesh) continue;
    for (const prim of nodeMesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION')!;
      const pMin = pos.getMin([]);
      const pMax = pos.getMax([]);
      min = min.map((v, k) => Math.min(v, pMin[k])) as Vec3;
      max = max.map((v, k) => Math.max(v, pMax[k])) as Vec3;
    }
  }

  return {
    zones: {
      generatedBy: 'scripts/extract-print-zones.ts',
      source: basename(file),
      units: 'm',
      bounds: { min: min.map((x) => round(x, 4)), max: max.map((x) => round(x, 4)) },
      printMaterial: printMaterialName,
      liningMaterial: liningMaterial ? liningMaterialName : null,
      sections,
    },
    report,
    document,
    printMaterial,
  };
}

// ---------------------------------------------------------------------------------------
// Debug overlay: polygons + design axes drawn over the model's own base-colour texture
// ---------------------------------------------------------------------------------------
async function writeDebugImage(
  path: string,
  sections: SectionZone[],
  printMaterial: Material,
): Promise<void> {
  const size = 2048;
  const texture = printMaterial.getBaseColorTexture()?.getImage();
  const base = texture
    ? sharp(Buffer.from(texture)).resize(size, size)
    : sharp({ create: { width: size, height: size, channels: 4, background: '#777' } });

  const px = (p: Vec2) => `${(p[0] * size).toFixed(1)},${(p[1] * size).toFixed(1)}`;
  const shapes = sections.map((s) => {
    const color = s.kind === 'roof' ? '#e11d48' : '#2563eb';
    const polys = s.printPolygons
      .map(
        (poly) =>
          `<polygon points="${poly.map(px).join(' ')}" fill="${color}" fill-opacity="0.15" stroke="${color}" stroke-width="3"/>`,
      )
      .join('');
    const lining = s.liningPolygons
      .map(
        (poly) =>
          `<polygon points="${poly.map(px).join(' ')}" fill="none" stroke="#16a34a" stroke-width="2" stroke-dasharray="8 6"/>`,
      )
      .join('');
    // Text drawn in design space (W×H with the panel's physical aspect) through
    // uvFromDesign – exactly what the runtime renderer does, so it reads correctly in 3D.
    const [a, b, c, d, e, f] = s.uvFromDesign;
    const W = 1000;
    const H = 1000 * (s.size.height / s.size.width);
    const m = `matrix(${(a * size) / W} ${(b * size) / W} ${(c * size) / H} ${(d * size) / H} ${e * size} ${f * size})`;
    const label =
      `<g transform="${m}">` +
      `<text x="${W / 2}" y="${H * 0.62}" font-size="${Math.min(90, H * 0.3)}" text-anchor="middle" font-family="Arial" font-weight="700" fill="#111">${s.id}</text>` +
      `<line x1="${W * 0.1}" y1="${H * 0.85}" x2="${W * 0.1}" y2="${H * 0.25}" stroke="#111" stroke-width="10" marker-end="url(#arrow)"/>` +
      `</g>`;
    return polys + lining + label;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <defs><marker id="arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#111"/></marker></defs>
    ${shapes.join('\n')}</svg>`;
  await base
    .composite([{ input: Buffer.from(svg) }])
    .png()
    .toFile(path);
}

// ---------------------------------------------------------------------------------------
/** Pretty JSON, but numeric tuples stay on one line so the generated files stay reviewable. */
function formatJson(value: unknown): string {
  return JSON.stringify(value, null, 2).replace(
    /\[\s+([-\d.,\s]+?)\s+\]/g,
    (_match, inner: string) =>
      `[${inner
        .trim()
        .split(/\s*,\s*/)
        .join(', ')}]`,
  );
}

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      out: { type: 'string', default: 'src/products/canopy-tent/print-zones' },
      debug: { type: 'string' },
      'print-material': { type: 'string', default: 'fabric_Mat' },
      'lining-material': { type: 'string', default: 'Inner_fabric' },
    },
  });

  const files = positionals.length
    ? positionals
    : readdirSync('public/models')
        .filter((f) => f.endsWith('.glb'))
        .map((f) => join('public/models', f));

  const outDir = resolve(values.out!);
  mkdirSync(outDir, { recursive: true });
  if (values.debug) mkdirSync(resolve(values.debug), { recursive: true });

  for (const file of files) {
    const { zones, report, printMaterial } = await extract(
      file,
      values['print-material']!,
      values['lining-material']!,
    );
    const name = basename(file, '.glb');
    writeFileSync(join(outDir, `${name}.json`), formatJson(zones) + '\n');
    console.log(report.join('\n'));
    if (values.debug) {
      const debugPath = join(resolve(values.debug), `${name}.zones.png`);
      await writeDebugImage(debugPath, zones.sections, printMaterial);
      console.log(`  debug overlay → ${debugPath}`);
    }
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
