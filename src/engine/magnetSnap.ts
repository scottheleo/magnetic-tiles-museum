import * as THREE from 'three';
import { CompiledTile, TileType } from '../types/tile';
import { ISO_HEIGHT, SQRT3_2, TILE_THICKNESS } from './geometries';

export interface WorldEdge {
  tileId: string;
  a: THREE.Vector3;
  b: THREE.Vector3;
  mid: THREE.Vector3;
  u: THREE.Vector3; // unit edge direction A -> B
  nIn: THREE.Vector3; // unit inward normal in tile plane
  nPlane: THREE.Vector3; // unit tile plane normal (+Z local)
  length: number;
}

function getLocalPolygon(type: TileType): [number, number][] {
  switch (type) {
    case 'eq_tri':
      return [
        [-0.5, 0],
        [0.5, 0],
        [0, SQRT3_2],
      ];
    case 'right_tri':
      return [
        [-0.5, 0],
        [0.5, 0],
        [-0.5, 1],
      ];
    case 'iso_tri':
      return [
        [-0.5, 0],
        [0.5, 0],
        [0, ISO_HEIGHT],
      ];
    case 'half_rect':
    case 'fence':
      return [
        [-0.5, 0],
        [0.5, 0],
        [0.5, 0.5],
        [-0.5, 0.5],
      ];
    default:
      return [
        [-0.5, 0],
        [0.5, 0],
        [0.5, 1],
        [-0.5, 1],
      ];
  }
}

export function getTileWorldEdges(tile: CompiledTile): WorldEdge[] {
  const poly = getLocalPolygon(tile.type);
  const pos = new THREE.Vector3(...tile.position);
  const q = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(tile.rotation[0], tile.rotation[1], tile.rotation[2], 'XYZ')
  );
  const nPlane = new THREE.Vector3(0, 0, 1).applyQuaternion(q).normalize();

  const edges: WorldEdge[] = [];
  for (let i = 0; i < poly.length; i++) {
    const pA = poly[i];
    const pB = poly[(i + 1) % poly.length];
    const a = new THREE.Vector3(pA[0], pA[1], 0).applyQuaternion(q).add(pos);
    const b = new THREE.Vector3(pB[0], pB[1], 0).applyQuaternion(q).add(pos);
    const diff = new THREE.Vector3().subVectors(b, a);
    const length = diff.length();
    const u = diff.clone().divideScalar(length);
    // Inward normal for CCW polygon in local XY is (-dy, dx, 0)
    const dx = (pB[0] - pA[0]) / length;
    const dy = (pB[1] - pA[1]) / length;
    const nIn = new THREE.Vector3(-dy, dx, 0).applyQuaternion(q).normalize();
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);

    edges.push({
      tileId: tile.id,
      a,
      b,
      mid,
      u,
      nIn,
      nPlane,
      length,
    });
  }
  return edges;
}

export interface SnapResult {
  deltaQuat: THREE.Quaternion;
  pivot: THREE.Vector3;
  deltaPos: THREE.Vector3;
  kind: 'coplanar' | 'perpendicular';
  distance: number;
}

function buildBasisMatrix(e1: THREE.Vector3, e2: THREE.Vector3, e3: THREE.Vector3): THREE.Matrix4 {
  const m = new THREE.Matrix4();
  m.makeBasis(e1, e2, e3);
  return m;
}

/**
 * Finds the best magnetic edge-to-edge snap aligning selectedTiles onto the nearest
 * compatible unselected neighbor edge (supporting both coplanar edge-to-edge snaps
 * like two long triangles meeting on their long legs, and 90° wall/floor snaps!).
 */
export function computeMagneticSnap(
  selectedTiles: CompiledTile[],
  allVisibleTiles: CompiledTile[],
  maxDist = 0.52
): SnapResult | null {
  if (selectedTiles.length === 0) return null;
  const selSet = new Set(selectedTiles.map((t) => t.id));
  const otherTiles = allVisibleTiles.filter((t) => !selSet.has(t.id));
  if (otherTiles.length === 0) return null;

  const selEdges = selectedTiles.flatMap(getTileWorldEdges);
  const targetEdges = otherTiles.flatMap(getTileWorldEdges);

  let bestScore = Infinity;
  let best: SnapResult | null = null;

  for (const se of selEdges) {
    for (const te of targetEdges) {
      // Match compatible edge lengths (e.g., 1.984 long legs with 1.984 long legs, 1.0 with 1.0)
      if (Math.abs(se.length - te.length) > 0.09) continue;

      const dist = se.mid.distanceTo(te.mid);
      if (dist > maxDist) continue;

      const parallelEdges = Math.abs(se.u.dot(te.u));
      if (parallelEdges < 0.78) continue; // within ~38° of aligned edge

      const planeDot = se.nPlane.dot(te.nPlane);
      const absPlaneDot = Math.abs(planeDot);

      // Case 1: Coplanar magnetic edge-to-edge snap (e.g., two flat tiles or two coplanar walls)
      if (absPlaneDot > 0.82) {
        // Must sit on opposite sides (avoid snapping completely on top of target tile!)
        if (se.nIn.dot(te.nIn) > 0.35) continue;

        const sP = planeDot >= 0 ? 1 : -1;
        const pGoal = te.nPlane.clone().multiplyScalar(sP).normalize();
        const nInGoal = te.nIn.clone().negate().normalize();
        const uGoal = new THREE.Vector3().crossVectors(nInGoal, pGoal).normalize();

        const rCur = buildBasisMatrix(se.u, se.nIn, se.nPlane);
        const rGoal = buildBasisMatrix(uGoal, nInGoal, pGoal);
        const deltaMat = rGoal.multiply(rCur.transpose());
        const deltaQuat = new THREE.Quaternion().setFromRotationMatrix(deltaMat).normalize();

        // Check rotation angle isn't huge (> 42°)
        const angleRad = 2 * Math.acos(Math.min(1, Math.abs(deltaQuat.w)));
        if (angleRad > 0.74) continue;

        const score = dist + angleRad * 0.25;
        if (score < bestScore) {
          bestScore = score;
          best = {
            deltaQuat,
            pivot: se.mid.clone(),
            deltaPos: new THREE.Vector3().subVectors(te.mid, se.mid),
            kind: 'coplanar',
            distance: dist,
          };
        }
      }
      // Case 2: 90° Perpendicular magnetic snap (e.g., wall onto floor edge or 90° corner)
      else if (absPlaneDot < 0.35) {
        const uSign = se.u.dot(te.u) >= 0 ? 1 : -1;
        const uGoal = te.u.clone().multiplyScalar(uSign).normalize();
        const inSign = se.nIn.dot(te.nPlane) >= 0 ? 1 : -1;
        const nInGoal = te.nPlane.clone().multiplyScalar(inSign).normalize();
        const pGoal = new THREE.Vector3().crossVectors(uGoal, nInGoal).normalize();

        const rCur = buildBasisMatrix(se.u, se.nIn, se.nPlane);
        const rGoal = buildBasisMatrix(uGoal, nInGoal, pGoal);
        const deltaMat = rGoal.multiply(rCur.transpose());
        const deltaQuat = new THREE.Quaternion().setFromRotationMatrix(deltaMat).normalize();

        const angleRad = 2 * Math.acos(Math.min(1, Math.abs(deltaQuat.w)));
        if (angleRad > 0.55) continue;

        const score = dist + angleRad * 0.35 + 0.05; // slightly prefer coplanar when tied
        if (score < bestScore) {
          bestScore = score;
          best = {
            deltaQuat,
            pivot: se.mid.clone(),
            deltaPos: new THREE.Vector3().subVectors(te.mid, se.mid),
            kind: 'perpendicular',
            distance: dist,
          };
        }
      }
    }
  }

  return best;
}

/**
 * Computes the exact resting Y elevation for leveling a flat tile onto either the ground
 * or cleanly on top of any underlying flat floor tile (eliminating sinking/floating!).
 */
export function findSupportFloorY(
  tileCenterX: number,
  tileCenterZ: number,
  excludeIds: Set<string>,
  allVisibleTiles: CompiledTile[]
): number {
  let supportTop = 0;

  for (const t of allVisibleTiles) {
    if (excludeIds.has(t.id)) continue;
    const q = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(t.rotation[0], t.rotation[1], t.rotation[2], 'XYZ')
    );
    const nPlane = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    // Check if candidate tile is flat (horizontal)
    if (Math.abs(nPlane.y) < 0.92) continue;

    const edges = getTileWorldEdges(t);
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    let avgY = 0;
    for (const e of edges) {
      minX = Math.min(minX, e.a.x);
      maxX = Math.max(maxX, e.a.x);
      minZ = Math.min(minZ, e.a.z);
      maxZ = Math.max(maxZ, e.a.z);
      avgY += e.a.y;
    }
    avgY /= edges.length;

    // If our tile's center is above this flat tile and within low ground range
    if (
      tileCenterX >= minX - 0.15 &&
      tileCenterX <= maxX + 0.15 &&
      tileCenterZ >= minZ - 0.15 &&
      tileCenterZ <= maxZ + 0.15 &&
      avgY < 0.45
    ) {
      supportTop = Math.max(supportTop, avgY + TILE_THICKNESS / 2);
    }
  }

  return supportTop + TILE_THICKNESS / 2;
}
