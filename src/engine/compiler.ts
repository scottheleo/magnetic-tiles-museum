import * as THREE from 'three';
import {
  CompiledTile,
  DslNode,
  TileType,
  WorkModel,
} from '../types/tile';
import { ISO_HEIGHT, SQRT3_2, TILE_THICKNESS } from './geometries';

const DEG2RAD = Math.PI / 180;
const PYRAMID_EQ_TILT = Math.asin(0.5 / SQRT3_2); // ~35.2644 deg
const PYRAMID_EQ_RISE = Math.SQRT1_2; // sqrt(2)/2 ≈ 0.7071068
const PYRAMID_ISO_TILT = Math.asin(0.5 / ISO_HEIGHT);
const PYRAMID_ISO_RISE = Math.sqrt(ISO_HEIGHT * ISO_HEIGHT - 0.25);

function quatToEulerXYZ(q: THREE.Quaternion): [number, number, number] {
  const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');
  return [e.x, e.y, e.z];
}

function makeFlatTransform(
  cx: number,
  y: number,
  cz: number,
  rotYDeg = 0,
  tileHeight = 1
): { position: [number, number, number]; rotation: [number, number, number] } {
  const qX = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  const qY = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0, 1, 0),
    rotYDeg * DEG2RAD
  );
  const q = qY.multiply(qX);

  // Local visual center for a tile with bottom edge at y=0 is (0, tileHeight/2, 0)
  const localCenter = new THREE.Vector3(0, tileHeight / 2, 0).applyQuaternion(q);
  const targetCenter = new THREE.Vector3(cx, y + TILE_THICKNESS / 2, cz);
  const pos = targetCenter.sub(localCenter);

  return {
    position: [pos.x, pos.y, pos.z],
    rotation: quatToEulerXYZ(q),
  };
}

function defaultTileHeight(type: TileType): number {
  switch (type) {
    case 'half_rect':
    case 'fence':
      return 0.5;
    case 'eq_tri':
      return SQRT3_2;
    case 'iso_tri':
      return ISO_HEIGHT;
    default:
      return 1;
  }
}

export function compileWorkModel(model: WorkModel): CompiledTile[] {
  const tiles: CompiledTile[] = [];
  let seq = 1;

  const push = (
    type: TileType,
    color: string,
    position: [number, number, number],
    rotation: [number, number, number],
    step: number,
    group: string,
    groupLabel: string,
    explodeVec?: [number, number, number]
  ) => {
    const id = `t_${String(seq++).padStart(3, '0')}`;
    const ev: [number, number, number] = explodeVec ?? [
      position[0] * 0.12,
      Math.max(0, position[1] * 0.65 + (step - 1) * 0.28),
      position[2] * 0.12,
    ];
    tiles.push({
      id,
      type,
      color: color.toUpperCase(),
      originalColor: color.toUpperCase(),
      position,
      rotation,
      step,
      group,
      groupLabel,
      explodeVec: ev,
    });
  };

  const addPyramidRoof = (
    cx: number,
    y: number,
    cz: number,
    tileType: 'eq_tri' | 'iso_tri',
    color: string,
    colors: [string, string, string, string] | undefined,
    step: number,
    group: string,
    groupLabel: string
  ) => {
    const tilt = tileType === 'iso_tri' ? PYRAMID_ISO_TILT : PYRAMID_EQ_TILT;
    const qTilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -tilt);
    // Order: North (-Z), East (+X), South (+Z), West (-X)
    const faces: {
      pos: [number, number, number];
      yaw: number;
      dir: [number, number, number];
      c: string;
    }[] = [
      { pos: [cx, y, cz - 0.5], yaw: Math.PI, dir: [0, 0.9, -0.35], c: colors?.[0] ?? color },
      { pos: [cx + 0.5, y, cz], yaw: Math.PI / 2, dir: [0.35, 0.9, 0], c: colors?.[1] ?? color },
      { pos: [cx, y, cz + 0.5], yaw: 0, dir: [0, 0.9, 0.35], c: colors?.[2] ?? color },
      { pos: [cx - 0.5, y, cz], yaw: -Math.PI / 2, dir: [-0.35, 0.9, 0], c: colors?.[3] ?? color },
    ];

    for (const f of faces) {
      const qYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), f.yaw);
      const q = qYaw.multiply(qTilt.clone());
      push(
        tileType,
        f.c,
        f.pos,
        quatToEulerXYZ(q),
        step,
        group,
        groupLabel,
        [cx * 0.14 + f.dir[0], y * 0.65 + f.dir[1] + (step - 1) * 0.2, cz * 0.14 + f.dir[2]]
      );
    }
  };

  for (const node of model.items) {
    compileNode(node);
  }

  function compileNode(node: DslNode) {
    const { step, group, groupLabel } = node;

    switch (node.kind) {
      case 'floor_grid': {
        const y = node.y ?? 0;
        const defType = node.defaultType ?? 'square';
        for (const cell of node.cells) {
          const t = cell.type ?? defType;
          const cx = cell.x + 0.5;
          const cz = cell.z + 0.5;
          const { position, rotation } = makeFlatTransform(
            cx,
            y,
            cz,
            cell.rotY ?? 0,
            defaultTileHeight(t)
          );
          push(t, cell.color, position, rotation, step, group, groupLabel, [
            cx * 0.08,
            y * 0.5,
            cz * 0.08,
          ]);
        }
        break;
      }

      case 'floor_rect': {
        const y = node.y ?? 0;
        const t = node.type ?? 'square';
        for (let ix = 0; ix < node.width; ix++) {
          for (let iz = 0; iz < node.depth; iz++) {
            const cx = node.x0 + ix + 0.5;
            const cz = node.z0 + iz + 0.5;
            const { position, rotation } = makeFlatTransform(cx, y, cz, 0, defaultTileHeight(t));
            push(t, node.color, position, rotation, step, group, groupLabel, [
              cx * 0.06,
              y * 0.5,
              cz * 0.06,
            ]);
          }
        }
        break;
      }

      case 'wall_ring': {
        const y = node.y ?? 0;
        const t = node.type ?? 'square';
        const x1 = node.x0 + node.width;
        const z1 = node.z0 + node.depth;
        const cxMid = node.x0 + node.width / 2;
        const czMid = node.z0 + node.depth / 2;

        // North (z = z0) & South (z = z1)
        for (let ix = 0; ix < node.width; ix++) {
          const x = node.x0 + ix + 0.5;
          push(
            t,
            node.sideColors?.north ?? node.color,
            [x, y, node.z0],
            [0, 0, 0],
            step,
            group,
            groupLabel,
            [(x - cxMid) * 0.1, y * 0.65 + 0.35, -0.45]
          );
          push(
            t,
            node.sideColors?.south ?? node.color,
            [x, y, z1],
            [0, 0, 0],
            step,
            group,
            groupLabel,
            [(x - cxMid) * 0.1, y * 0.65 + 0.35, 0.45]
          );
        }
        // West (x = x0) & East (x = x1)
        for (let iz = 0; iz < node.depth; iz++) {
          const z = node.z0 + iz + 0.5;
          push(
            t,
            node.sideColors?.west ?? node.color,
            [node.x0, y, z],
            [0, Math.PI / 2, 0],
            step,
            group,
            groupLabel,
            [-0.45, y * 0.65 + 0.35, (z - czMid) * 0.1]
          );
          push(
            t,
            node.sideColors?.east ?? node.color,
            [x1, y, z],
            [0, Math.PI / 2, 0],
            step,
            group,
            groupLabel,
            [0.45, y * 0.65 + 0.35, (z - czMid) * 0.1]
          );
        }
        break;
      }

      case 'wall_segment': {
        const y = node.y ?? 0;
        const t = node.type ?? 'square';
        for (let i = 0; i < node.count; i++) {
          const c = node.colors?.[i] ?? node.color;
          if (node.axis === 'x') {
            const x = node.start + i + 0.5;
            push(t, c, [x, y, node.fixed], [0, 0, 0], step, group, groupLabel);
          } else {
            const z = node.start + i + 0.5;
            push(t, c, [node.fixed, y, z], [0, Math.PI / 2, 0], step, group, groupLabel);
          }
        }
        break;
      }

      case 'corner_l': {
        const t = node.type ?? 'square';
        const px = node.cornerX + node.dirX * 0.5;
        const pz = node.cornerZ + node.dirZ * 0.5;
        const outX = -node.dirX * 0.35;
        const outZ = -node.dirZ * 0.35;

        // Wing along X
        push(t, node.color, [px, node.y, node.cornerZ], [0, 0, 0], step, group, groupLabel, [
          outX,
          node.y * 0.65 + 0.5,
          outZ,
        ]);
        // Wing along Z
        push(
          t,
          node.color,
          [node.cornerX, node.y, pz],
          [0, Math.PI / 2, 0],
          step,
          group,
          groupLabel,
          [outX, node.y * 0.65 + 0.5, outZ]
        );
        break;
      }

      case 'cube_tower': {
        const baseY = node.y ?? 0;
        const h = node.height ?? 1;
        const wt = node.wallType ?? 'square';
        const cx = node.x + 0.5;
        const cz = node.z + 0.5;

        if (node.includeFloor) {
          const { position, rotation } = makeFlatTransform(cx, baseY, cz, 0, 1);
          push(
            'square',
            node.floorColor ?? node.wallColor,
            position,
            rotation,
            step,
            group,
            groupLabel,
            [cx * 0.14, baseY * 0.5, cz * 0.14]
          );
        }

        for (let level = 0; level < h; level++) {
          const ly = baseY + level;
          // 4 walls around [x, x+1] × [z, z+1]
          push(wt, node.wallColor, [cx, ly, node.z], [0, 0, 0], step, group, groupLabel, [
            cx * 0.16,
            ly * 0.6 + 0.35,
            cz * 0.16 - 0.18,
          ]);
          push(wt, node.wallColor, [cx, ly, node.z + 1], [0, 0, 0], step, group, groupLabel, [
            cx * 0.16,
            ly * 0.6 + 0.35,
            cz * 0.16 + 0.18,
          ]);
          push(
            wt,
            node.wallColor,
            [node.x, ly, cz],
            [0, Math.PI / 2, 0],
            step,
            group,
            groupLabel,
            [cx * 0.16 - 0.18, ly * 0.6 + 0.35, cz * 0.16]
          );
          push(
            wt,
            node.wallColor,
            [node.x + 1, ly, cz],
            [0, Math.PI / 2, 0],
            step,
            group,
            groupLabel,
            [cx * 0.16 + 0.18, ly * 0.6 + 0.35, cz * 0.16]
          );
        }

        if (node.roof) {
          addPyramidRoof(
            cx,
            baseY + h,
            cz,
            node.roof.type ?? 'eq_tri',
            node.roof.color,
            node.roof.colors,
            node.roof.step ?? step,
            group,
            groupLabel
          );
        }
        break;
      }

      case 'triangle_gable': {
        let colorIdx = 0;
        const pickColor = () => node.colors?.[colorIdx++] ?? node.color;
        const rotY = node.axis === 'x' ? 0 : Math.PI / 2;
        const qYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
        const qFlip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI);
        const uprightRot = quatToEulerXYZ(qYaw);
        const invertedRot = quatToEulerXYZ(qYaw.clone().multiply(qFlip));

        const outVec: [number, number, number] =
          node.axis === 'x'
            ? [0, 0.85, Math.sign(node.fixed) * 0.45]
            : [Math.sign(node.fixed) * 0.45, 0.85, 0];

        for (let r = 0; r < node.tiers; r++) {
          const ry = node.y + r * SQRT3_2;
          const upCount = node.tiers - r;
          for (let i = 0; i < upCount; i++) {
            const offset = -(upCount - 1) * 0.5 + i;
            const pos: [number, number, number] =
              node.axis === 'x'
                ? [node.center + offset, ry, node.fixed]
                : [node.fixed, ry, node.center + offset];
            push('eq_tri', pickColor(), pos, uprightRot, step, group, groupLabel, [
              outVec[0],
              ry * 0.55 + outVec[1],
              outVec[2],
            ]);
          }
          const invCount = upCount - 1;
          for (let i = 0; i < invCount; i++) {
            const offset = -(invCount - 1) * 0.5 + i;
            const topY = ry + SQRT3_2;
            const pos: [number, number, number] =
              node.axis === 'x'
                ? [node.center + offset, topY, node.fixed]
                : [node.fixed, topY, node.center + offset];
            push('eq_tri', pickColor(), pos, invertedRot, step, group, groupLabel, [
              outVec[0],
              ry * 0.55 + outVec[1],
              outVec[2],
            ]);
          }
        }
        break;
      }

      case 'pyramid_roof': {
        addPyramidRoof(
          node.cx,
          node.y,
          node.cz,
          node.tileType ?? 'eq_tri',
          node.color,
          node.colors,
          step,
          group,
          groupLabel
        );
        break;
      }

      case 'geodesic_pyramid': {
        // 4 quadrant 1×1 pyramids on [x0..x0+2] × [z0..z0+2] at elevation y
        const cx = node.x0 + 1;
        const cz = node.z0 + 1;
        const midY = node.y + PYRAMID_EQ_RISE;
        const crownStep = node.crownStep ?? step;

        addPyramidRoof(
          node.x0 + 0.5,
          node.y,
          node.z0 + 0.5,
          'eq_tri',
          node.quadrantColors.nw,
          undefined,
          step,
          group,
          groupLabel
        );
        addPyramidRoof(
          node.x0 + 1.5,
          node.y,
          node.z0 + 0.5,
          'eq_tri',
          node.quadrantColors.ne,
          undefined,
          step,
          group,
          groupLabel
        );
        addPyramidRoof(
          node.x0 + 0.5,
          node.y,
          node.z0 + 1.5,
          'eq_tri',
          node.quadrantColors.sw,
          undefined,
          step,
          group,
          groupLabel
        );
        addPyramidRoof(
          node.x0 + 1.5,
          node.y,
          node.z0 + 1.5,
          'eq_tri',
          node.quadrantColors.se,
          undefined,
          step,
          group,
          groupLabel
        );

        // 4 inverted V-notch eq_tri filling the outer valley on each side
        const qTilt = new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(1, 0, 0),
          -PYRAMID_EQ_TILT
        );
        const qFlip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI);
        const qInvTilt = qTilt.clone().multiply(qFlip);

        const notches: {
          pos: [number, number, number];
          yaw: number;
          color: string;
          dir: [number, number, number];
        }[] = [
          { pos: [cx, midY, cz - 0.5], yaw: Math.PI, color: node.notchColors.north, dir: [0, 1.15, -0.35] },
          { pos: [cx + 0.5, midY, cz], yaw: Math.PI / 2, color: node.notchColors.east, dir: [0.35, 1.15, 0] },
          { pos: [cx, midY, cz + 0.5], yaw: 0, color: node.notchColors.south, dir: [0, 1.15, 0.35] },
          { pos: [cx - 0.5, midY, cz], yaw: -Math.PI / 2, color: node.notchColors.west, dir: [-0.35, 1.15, 0] },
        ];

        for (const n of notches) {
          const qYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), n.yaw);
          const q = qYaw.multiply(qInvTilt.clone());
          push('eq_tri', n.color, n.pos, quatToEulerXYZ(q), crownStep, group, groupLabel, [
            n.dir[0],
            midY * 0.65 + n.dir[1],
            n.dir[2],
          ]);
        }

        // Top crown 1×1 pyramid resting on the 4 apexes at elevation midY
        addPyramidRoof(
          cx,
          midY,
          cz,
          'eq_tri',
          node.crownColors[0],
          node.crownColors,
          crownStep,
          group,
          groupLabel
        );
        break;
      }

      case 'tile': {
        const rotDeg = node.rotationDeg ?? [0, 0, 0];
        push(
          node.type,
          node.color,
          node.position,
          [rotDeg[0] * DEG2RAD, rotDeg[1] * DEG2RAD, rotDeg[2] * DEG2RAD],
          step,
          group,
          groupLabel,
          node.explodeVec
        );
        break;
      }
    }
  }

  return tiles;
}
