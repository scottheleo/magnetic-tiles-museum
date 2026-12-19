import * as THREE from 'three';
import { TileType } from '../types/tile';

export const TILE_THICKNESS = 0.082;
export const TILE_MARGIN = 0.012; // tiny physical gap so adjacent edges catch crisp light
export const SQRT3_2 = Math.sqrt(3) / 2;
export const ISO_HEIGHT = 1.92;

export interface TileGeometryPack {
  frame: THREE.BufferGeometry;
  panel: THREE.BufferGeometry | null;
  magnets: THREE.BufferGeometry;
  /** Approximate visual center in local space (for bounding / effects) */
  center: [number, number, number];
}

const cache = new Map<TileType, TileGeometryPack>();

function roundedRectShape(
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): THREE.Shape {
  const s = new THREE.Shape();
  const rr = Math.min(r, w / 2, h / 2);
  s.moveTo(x + rr, y);
  s.lineTo(x + w - rr, y);
  s.quadraticCurveTo(x + w, y, x + w, y + rr);
  s.lineTo(x + w, y + h - rr);
  s.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  s.lineTo(x + rr, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - rr);
  s.lineTo(x, y + rr);
  s.quadraticCurveTo(x, y, x + rr, y);
  return s;
}

function roundedRectPath(
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): THREE.Path {
  const p = new THREE.Path();
  const rr = Math.min(r, w / 2, h / 2);
  p.moveTo(x + rr, y);
  p.lineTo(x + w - rr, y);
  p.quadraticCurveTo(x + w, y, x + w, y + rr);
  p.lineTo(x + w, y + h - rr);
  p.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  p.lineTo(x + rr, y + h);
  p.quadraticCurveTo(x, y + h, x, y + h - rr);
  p.lineTo(x, y + rr);
  p.quadraticCurveTo(x, y, x + rr, y);
  return p;
}

function octagonPath(cx: number, cy: number, half: number, chamfer: number): THREE.Path {
  const p = new THREE.Path();
  const c = chamfer;
  const h = half;
  p.moveTo(cx - h + c, cy - h);
  p.lineTo(cx + h - c, cy - h);
  p.lineTo(cx + h, cy - h + c);
  p.lineTo(cx + h, cy + h - c);
  p.lineTo(cx + h - c, cy + h);
  p.lineTo(cx - h + c, cy + h);
  p.lineTo(cx - h, cy + h - c);
  p.lineTo(cx - h, cy - h + c);
  p.closePath();
  return p;
}

function polygonShape(pts: [number, number][], cornerRadius = 0.03): THREE.Shape {
  const s = new THREE.Shape();
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];

    const v1x = prev[0] - curr[0];
    const v1y = prev[1] - curr[1];
    const l1 = Math.hypot(v1x, v1y);

    const v2x = next[0] - curr[0];
    const v2y = next[1] - curr[1];
    const l2 = Math.hypot(v2x, v2y);

    const r = Math.min(cornerRadius, l1 * 0.25, l2 * 0.25);
    const p1x = curr[0] + (v1x / l1) * r;
    const p1y = curr[1] + (v1y / l1) * r;
    const p2x = curr[0] + (v2x / l2) * r;
    const p2y = curr[1] + (v2y / l2) * r;

    if (i === 0) {
      s.moveTo(p1x, p1y);
    } else {
      s.lineTo(p1x, p1y);
    }
    s.quadraticCurveTo(curr[0], curr[1], p2x, p2y);
  }
  s.closePath();
  return s;
}

function insetPolygon(pts: [number, number][], inset: number): [number, number][] {
  // Exact inward offset for convex CCW polygons using adjacent edge normal intersections
  const n = pts.length;
  const shiftedEdges: { px: number; py: number; dx: number; dy: number }[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    // Inward normal for CCW polygon is (-dy/len, dx/len)
    const nx = -dy / len;
    const ny = dx / len;
    shiftedEdges.push({
      px: a[0] + nx * inset,
      py: a[1] + ny * inset,
      dx,
      dy,
    });
  }

  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const e1 = shiftedEdges[(i - 1 + n) % n];
    const e2 = shiftedEdges[i];
    const det = e1.dx * e2.dy - e1.dy * e2.dx;
    if (Math.abs(det) < 1e-6) {
      out.push([e2.px, e2.py]);
    } else {
      const rx = e2.px - e1.px;
      const ry = e2.py - e1.py;
      const t = (rx * e2.dy - ry * e2.dx) / det;
      out.push([e1.px + t * e1.dx, e1.py + t * e1.dy]);
    }
  }
  return out;
}

function extrudeCentered(shape: THREE.Shape, thickness = TILE_THICKNESS): THREE.BufferGeometry {
  const bevel = 0.014;
  const depth = Math.max(0.01, thickness - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: 0.011,
    bevelSegments: 2,
    curveSegments: 16,
  });
  // Center along Z
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a double-sided diamond-star faceted crystal relief panel inside a CCW polygon.
 * Creates authentic light-catching diagonal ridges like real diamond magnetic tiles.
 */
function buildStarPanel(
  pts: [number, number][],
  baseZ = 0.016,
  ridgeZ = 0.036,
  apexZ = 0.022
): THREE.BufferGeometry {
  const n = pts.length;
  let cx = 0;
  let cy = 0;
  for (const [x, y] of pts) {
    cx += x;
    cy += y;
  }
  cx /= n;
  cy /= n;

  // Build ring alternating corners (slightly recessed) and edge midpoints (slightly raised)
  // creating the iconic diamond-star ridges visible on real magnetic tiles!
  const positions: number[] = [];

  const pushTri = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    gx: number,
    gy: number,
    gz: number
  ) => {
    positions.push(ax, ay, az, bx, by, bz, gx, gy, gz);
  };

  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const mx = (a[0] + b[0]) * 0.5;
    const my = (a[1] + b[1]) * 0.5;
    // Inner ridge point along corner-to-center ray for crisp star facets
    const rAx = a[0] * 0.35 + cx * 0.65;
    const rAy = a[1] * 0.35 + cy * 0.65;
    const rBx = b[0] * 0.35 + cx * 0.65;
    const rBy = b[1] * 0.35 + cy * 0.65;

    // Front face (+Z)
    pushTri(a[0], a[1], baseZ, mx, my, baseZ, rAx, rAy, ridgeZ);
    pushTri(mx, my, baseZ, b[0], b[1], baseZ, rBx, rBy, ridgeZ);
    pushTri(mx, my, baseZ, rBx, rBy, ridgeZ, rAx, rAy, ridgeZ);
    pushTri(rAx, rAy, ridgeZ, rBx, rBy, ridgeZ, cx, cy, apexZ);

    // Back face (-Z, reversed winding)
    pushTri(mx, my, -baseZ, a[0], a[1], -baseZ, rAx, rAy, -ridgeZ);
    pushTri(b[0], b[1], -baseZ, mx, my, -baseZ, rBx, rBy, -ridgeZ);
    pushTri(rBx, rBy, -ridgeZ, mx, my, -baseZ, rAx, rAy, -ridgeZ);
    pushTri(rBx, rBy, -ridgeZ, rAx, rAy, -ridgeZ, cx, cy, -apexZ);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds embedded silver neodymium magnet bars along specified edges.
 */
function buildMagnetsForEdges(
  edges: { a: [number, number]; b: [number, number]; count: number; inset?: number }[]
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const baseBox = new THREE.BoxGeometry(0.145, 0.036, 0.038);
  const posAttr = baseBox.attributes.position;
  const normAttr = baseBox.attributes.normal;
  const indexAttr = baseBox.index!;
  const mat = new THREE.Matrix4();
  const rotMat = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const nVec = new THREE.Vector3();

  for (const edge of edges) {
    const dx = edge.b[0] - edge.a[0];
    const dy = edge.b[1] - edge.a[1];
    const len = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    // Inward normal for CCW polygon edge a -> b
    const nx = -dy / len;
    const ny = dx / len;
    const inset = edge.inset ?? 0.044;

    for (let k = 0; k < edge.count; k++) {
      const t = (k + 1) / (edge.count + 1);
      const px = edge.a[0] + dx * t + nx * inset;
      const py = edge.a[1] + dy * t + ny * inset;

      rotMat.makeRotationZ(angle);
      mat.makeTranslation(px, py, 0).multiply(rotMat);

      for (let i = 0; i < indexAttr.count; i++) {
        const idx = indexAttr.getX(i);
        v.fromBufferAttribute(posAttr, idx).applyMatrix4(mat);
        nVec.fromBufferAttribute(normAttr, idx).applyMatrix4(rotMat).normalize();
        positions.push(v.x, v.y, v.z);
        normals.push(nVec.x, nVec.y, nVec.z);
      }
    }
  }

  baseBox.dispose();
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return merged;
}

function squareEdges(m: number, h = 1): { a: [number, number]; b: [number, number]; count: number }[] {
  const x0 = -0.5 + m;
  const x1 = 0.5 - m;
  const y0 = m;
  const y1 = h - m;
  return [
    { a: [x0, y0], b: [x1, y0], count: 2 },
    { a: [x1, y0], b: [x1, y1], count: h >= 0.8 ? 2 : 1 },
    { a: [x1, y1], b: [x0, y1], count: 2 },
    { a: [x0, y1], b: [x0, y0], count: h >= 0.8 ? 2 : 1 },
  ];
}

function createGeometryPack(type: TileType): TileGeometryPack {
  const m = TILE_MARGIN;

  switch (type) {
    case 'square': {
      const w = 1 - m * 2;
      const shape = roundedRectShape(-0.5 + m, m, w, w, 0.045);
      const rim = 0.115;
      shape.holes.push(roundedRectPath(-0.5 + m + rim, m + rim, w - rim * 2, w - rim * 2, 0.02));
      const innerPts: [number, number][] = [
        [-0.5 + m + rim - 0.01, m + rim - 0.01],
        [0.5 - m - rim + 0.01, m + rim - 0.01],
        [0.5 - m - rim + 0.01, 1 - m - rim + 0.01],
        [-0.5 + m + rim - 0.01, 1 - m - rim + 0.01],
      ];
      return {
        frame: extrudeCentered(shape),
        panel: buildStarPanel(innerPts),
        magnets: buildMagnetsForEdges(squareEdges(m, 1)),
        center: [0, 0.5, 0],
      };
    }

    case 'window_oct': {
      // Thick frame with octagonal central opening (yellow tile #1 in kit photo)
      const w = 1 - m * 2;
      const shape = roundedRectShape(-0.5 + m, m, w, w, 0.045);
      shape.holes.push(octagonPath(0, 0.5, 0.30, 0.105));
      return {
        frame: extrudeCentered(shape),
        panel: null,
        magnets: buildMagnetsForEdges(squareEdges(m, 1)),
        center: [0, 0.5, 0],
      };
    }

    case 'window_open': {
      // Slimmer open square frame (green tile #2 in kit photo)
      const w = 1 - m * 2;
      const shape = roundedRectShape(-0.5 + m, m, w, w, 0.045);
      const rim = 0.145;
      shape.holes.push(roundedRectPath(-0.5 + m + rim, m + rim, w - rim * 2, w - rim * 2, 0.075));
      return {
        frame: extrudeCentered(shape),
        panel: null,
        magnets: buildMagnetsForEdges(squareEdges(m, 1)),
        center: [0, 0.5, 0],
      };
    }

    case 'window_circle': {
      // Porthole square with circular hole (purple tile #3 in kit photo)
      const w = 1 - m * 2;
      const shape = roundedRectShape(-0.5 + m, m, w, w, 0.045);
      const hole = new THREE.Path();
      hole.absarc(0, 0.5, 0.275, 0, Math.PI * 2, false);
      shape.holes.push(hole);
      return {
        frame: extrudeCentered(shape),
        panel: null,
        magnets: buildMagnetsForEdges(squareEdges(m, 1)),
        center: [0, 0.5, 0],
      };
    }

    case 'window_grid': {
      // 4-pane window grid (blue tile #7 in kit photo)
      const w = 1 - m * 2;
      const shape = roundedRectShape(-0.5 + m, m, w, w, 0.045);
      const rim = 0.125;
      const bar = 0.085;
      const pane = (w - rim * 2 - bar) / 2;
      const xLeft = -0.5 + m + rim;
      const xRight = xLeft + pane + bar;
      const yBot = m + rim;
      const yTop = yBot + pane + bar;
      shape.holes.push(roundedRectPath(xLeft, yBot, pane, pane, 0.03));
      shape.holes.push(roundedRectPath(xRight, yBot, pane, pane, 0.03));
      shape.holes.push(roundedRectPath(xLeft, yTop, pane, pane, 0.03));
      shape.holes.push(roundedRectPath(xRight, yTop, pane, pane, 0.03));
      return {
        frame: extrudeCentered(shape),
        panel: null,
        magnets: buildMagnetsForEdges(squareEdges(m, 1)),
        center: [0, 0.5, 0],
      };
    }

    case 'eq_tri': {
      const outerRaw: [number, number][] = [
        [-0.5, 0],
        [0.5, 0],
        [0, SQRT3_2],
      ];
      const outer = insetPolygon(outerRaw, m);
      const inner = insetPolygon(outer, 0.108);
      const shape = polygonShape(outer, 0.04);
      const hole = new THREE.Path();
      hole.moveTo(inner[0][0], inner[0][1]);
      hole.lineTo(inner[1][0], inner[1][1]);
      hole.lineTo(inner[2][0], inner[2][1]);
      hole.closePath();
      shape.holes.push(hole);

      const panelPts = insetPolygon(outer, 0.095);
      return {
        frame: extrudeCentered(shape),
        panel: buildStarPanel(panelPts),
        magnets: buildMagnetsForEdges([
          { a: outer[0], b: outer[1], count: 2 },
          { a: outer[1], b: outer[2], count: 2 },
          { a: outer[2], b: outer[0], count: 2 },
        ]),
        center: [0, SQRT3_2 / 3, 0],
      };
    }

    case 'right_tri': {
      // 1×1 right isosceles triangle (legs along bottom and left)
      const outerRaw: [number, number][] = [
        [-0.5, 0],
        [0.5, 0],
        [-0.5, 1],
      ];
      const outer = insetPolygon(outerRaw, m);
      const inner = insetPolygon(outer, 0.108);
      const shape = polygonShape(outer, 0.04);
      const hole = new THREE.Path();
      hole.moveTo(inner[0][0], inner[0][1]);
      hole.lineTo(inner[1][0], inner[1][1]);
      hole.lineTo(inner[2][0], inner[2][1]);
      hole.closePath();
      shape.holes.push(hole);

      const panelPts = insetPolygon(outer, 0.095);
      return {
        frame: extrudeCentered(shape),
        panel: buildStarPanel(panelPts),
        magnets: buildMagnetsForEdges([
          { a: outer[0], b: outer[1], count: 2 },
          { a: outer[1], b: outer[2], count: 2 },
          { a: outer[2], b: outer[0], count: 2 },
        ]),
        center: [-1 / 6, 1 / 3, 0],
      };
    }

    case 'iso_tri': {
      // Long isosceles triangle: base 1, height 1.92 (pink long triangle in kit photo)
      const outerRaw: [number, number][] = [
        [-0.5, 0],
        [0.5, 0],
        [0, ISO_HEIGHT],
      ];
      const outer = insetPolygon(outerRaw, m);
      const inner = insetPolygon(outer, 0.105);
      const shape = polygonShape(outer, 0.04);
      const hole = new THREE.Path();
      hole.moveTo(inner[0][0], inner[0][1]);
      hole.lineTo(inner[1][0], inner[1][1]);
      hole.lineTo(inner[2][0], inner[2][1]);
      hole.closePath();
      shape.holes.push(hole);

      const panelPts = insetPolygon(outer, 0.092);
      return {
        frame: extrudeCentered(shape),
        panel: buildStarPanel(panelPts),
        magnets: buildMagnetsForEdges([
          { a: outer[0], b: outer[1], count: 2 },
          { a: outer[1], b: outer[2], count: 3 },
          { a: outer[2], b: outer[0], count: 3 },
        ]),
        center: [0, ISO_HEIGHT / 3, 0],
      };
    }

    case 'half_rect': {
      const w = 1 - m * 2;
      const h = 0.5 - m * 2;
      const shape = roundedRectShape(-0.5 + m, m, w, h, 0.04);
      const rim = 0.1;
      shape.holes.push(roundedRectPath(-0.5 + m + rim, m + rim, w - rim * 2, h - rim * 2, 0.02));
      const innerPts: [number, number][] = [
        [-0.5 + m + rim - 0.01, m + rim - 0.01],
        [0.5 - m - rim + 0.01, m + rim - 0.01],
        [0.5 - m - rim + 0.01, 0.5 - m - rim + 0.01],
        [-0.5 + m + rim - 0.01, 0.5 - m - rim + 0.01],
      ];
      return {
        frame: extrudeCentered(shape),
        panel: buildStarPanel(innerPts, 0.016, 0.032, 0.026),
        magnets: buildMagnetsForEdges(squareEdges(m, 0.5)),
        center: [0, 0.25, 0],
      };
    }

    case 'fence': {
      // E-shaped battlement / fence piece (purple #6 in kit photo), 1 × 0.5
      const xL = -0.5 + m;
      const xR = 0.5 - m;
      const yB = m;
      const yT = 0.5 - m;
      const baseH = 0.165;
      const prongW = 0.195;
      const gapW = (xR - xL - prongW * 3) / 2;

      const x1 = xL + prongW;
      const x2 = x1 + gapW;
      const x3 = x2 + prongW;
      const x4 = x3 + gapW;

      const pts: [number, number][] = [
        [xL, yB],
        [xR, yB],
        [xR, yT],
        [x4, yT],
        [x4, yB + baseH],
        [x3, yB + baseH],
        [x3, yT],
        [x2, yT],
        [x2, yB + baseH],
        [x1, yB + baseH],
        [x1, yT],
        [xL, yT],
      ];
      const shape = polygonShape(pts, 0.025);
      return {
        frame: extrudeCentered(shape),
        panel: null,
        magnets: buildMagnetsForEdges([
          { a: [xL, yB], b: [xR, yB], count: 2 },
          { a: [xR, yB], b: [xR, yT], count: 1 },
          { a: [xL, yT], b: [xL, yB], count: 1 },
        ]),
        center: [0, 0.22, 0],
      };
    }
  }
}

export function getTileGeometryPack(type: TileType): TileGeometryPack {
  let pack = cache.get(type);
  if (!pack) {
    pack = createGeometryPack(type);
    cache.set(type, pack);
  }
  return pack;
}
