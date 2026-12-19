import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import {
  ContactShadows,
  Environment,
  GizmoHelper,
  GizmoViewport,
  Grid,
  Lightformer,
  OrbitControls,
  TransformControls,
} from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { CompiledTile, WorkModel } from '../types/tile';
import { getTileGeometryPack } from '../engine/geometries';
import { STAGE_THEMES } from '../engine/presets';
import { CameraPreset, useViewerStore } from '../store/useViewerStore';

const DEG2RAD = Math.PI / 180;

const MAGNET_MAT = new THREE.MeshStandardMaterial({
  color: '#D8E1EB',
  metalness: 0.85,
  roughness: 0.24,
});

const SELECTION_OUTLINE_MAT = new THREE.MeshBasicMaterial({
  color: '#F59E0B',
  wireframe: true,
  transparent: true,
  opacity: 0.65,
});

interface DragTransformState {
  active: boolean;
  mode: 'translate' | 'rotate';
  deltaPos: THREE.Vector3;
  deltaQuat: THREE.Quaternion;
  pivot: THREE.Vector3;
}

const _tmpVec = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();

interface TileMeshProps {
  tile: CompiledTile;
  visible: boolean;
  isSelected: boolean;
  isHovered: boolean;
  isNight: boolean;
  explodeAmount: number;
  interactive: boolean;
  dragStateRef: React.MutableRefObject<DragTransformState>;
  onTileClick: (id: string, shiftKey: boolean) => void;
  onTileHover: (id: string | null) => void;
}

const TileMesh: React.FC<TileMeshProps> = React.memo(
  ({
    tile,
    visible,
    isSelected,
    isHovered,
    isNight,
    explodeAmount,
    interactive,
    dragStateRef,
    onTileClick,
    onTileHover,
  }) => {
    const groupRef = useRef<THREE.Group>(null);
    const animRef = useRef({
      scale: visible ? 1 : 0.01,
      explode: explodeAmount,
    });

    const pack = useMemo(() => getTileGeometryPack(tile.type), [tile.type]);

    const { frameColor, panelColor } = useMemo(() => {
      const base = new THREE.Color(tile.color);
      const deeper = base.clone().multiplyScalar(0.84);
      const brighter = base.clone().lerp(new THREE.Color('#FFFFFF'), 0.14);
      return { frameColor: deeper, panelColor: brighter };
    }, [tile.color]);

    useFrame((_, rawDelta) => {
      const g = groupRef.current;
      if (!g) return;
      const dt = Math.min(rawDelta, 0.05);
      const k = 1 - Math.exp(-10 * dt);

      const targetScale = visible ? 1 : 0.001;
      animRef.current.scale += (targetScale - animRef.current.scale) * k;
      animRef.current.explode += (explodeAmount - animRef.current.explode) * k;

      const s = animRef.current.scale;
      g.visible = s > 0.02;
      if (!g.visible) return;

      const ex = animRef.current.explode;
      const dropY = (1 - s) * 0.55;
      const baseX = tile.position[0] + tile.explodeVec[0] * ex * 0.85;
      const baseY = tile.position[1] + tile.explodeVec[1] * ex * 0.62 + dropY;
      const baseZ = tile.position[2] + tile.explodeVec[2] * ex * 0.85;

      const drag = dragStateRef.current;
      if (isSelected && drag.active) {
        if (drag.mode === 'translate') {
          g.position.set(
            baseX + drag.deltaPos.x,
            baseY + drag.deltaPos.y,
            baseZ + drag.deltaPos.z
          );
          g.rotation.set(tile.rotation[0], tile.rotation[1], tile.rotation[2]);
        } else {
          // Live 3D rotation around selection centroid pivot!
          _tmpVec.set(baseX, baseY, baseZ).sub(drag.pivot).applyQuaternion(drag.deltaQuat).add(drag.pivot);
          g.position.copy(_tmpVec);
          _tmpEuler.set(tile.rotation[0], tile.rotation[1], tile.rotation[2], 'XYZ');
          _tmpQuat.setFromEuler(_tmpEuler);
          g.quaternion.copy(drag.deltaQuat).multiply(_tmpQuat);
        }
      } else {
        g.position.set(baseX, baseY, baseZ);
        g.rotation.set(tile.rotation[0], tile.rotation[1], tile.rotation[2]);
      }

      g.scale.setScalar(s);
    });

    const handleClick = (e: ThreeEvent<MouseEvent>) => {
      if (!interactive || !visible) return;
      if (e.delta > 5) return; // ignore orbit drag
      e.stopPropagation();
      onTileClick(tile.id, Boolean(e.nativeEvent?.shiftKey));
    };

    const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
      if (!interactive || !visible) return;
      e.stopPropagation();
      onTileHover(tile.id);
    };

    const handlePointerOut = (e: ThreeEvent<PointerEvent>) => {
      if (!interactive) return;
      e.stopPropagation();
      onTileHover(null);
    };

    const highlightFrame = isSelected || isHovered;
    const emissiveHex = isSelected ? '#FBBF24' : isHovered ? '#FFFFFF' : undefined;
    const frameEmissiveIntensity = isSelected ? 0.58 : isHovered ? 0.45 : isNight ? 0.34 : 0.05;
    const panelEmissiveIntensity = isSelected ? 0.42 : isHovered ? 0.34 : isNight ? 0.28 : 0.04;

    return (
      <group
        ref={groupRef}
        position={tile.position}
        rotation={tile.rotation}
        onClick={handleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        {/* Outer beveled magnetic rim */}
        <mesh geometry={pack.frame} castShadow receiveShadow>
          <meshPhysicalMaterial
            color={frameColor}
            emissive={emissiveHex ?? frameColor}
            emissiveIntensity={frameEmissiveIntensity}
            transparent
            opacity={isNight ? 0.9 : 0.86}
            roughness={0.16}
            metalness={0.04}
            clearcoat={1}
            clearcoatRoughness={0.08}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* Inner diamond-star faceted crystal window */}
        {pack.panel && (
          <mesh geometry={pack.panel}>
            <meshPhysicalMaterial
              color={panelColor}
              emissive={highlightFrame ? (emissiveHex ?? panelColor) : panelColor}
              emissiveIntensity={panelEmissiveIntensity}
              transparent
              opacity={isNight ? 0.62 : 0.54}
              roughness={0.1}
              metalness={0.02}
              clearcoat={1}
              clearcoatRoughness={0.06}
              flatShading
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        )}

        {/* Crisp golden selection halo when multi-selected */}
        {isSelected && (
          <mesh geometry={pack.frame} material={SELECTION_OUTLINE_MAT} scale={[1.03, 1.03, 1.18]} />
        )}

        {/* Embedded metallic neodymium edge magnets */}
        <mesh geometry={pack.magnets} material={MAGNET_MAT} />
      </group>
    );
  }
);

TileMesh.displayName = 'TileMesh';

interface SelectionGizmoProps {
  selectedTiles: CompiledTile[];
  gizmoMode: 'translate' | 'rotate';
  gridStep: number;
  rotStepDeg: number;
  dragStateRef: React.MutableRefObject<DragTransformState>;
  onCommitMove: (dx: number, dy: number, dz: number) => void;
  onCommitRotateQuat: (q: [number, number, number, number]) => void;
}

const SelectionGizmo: React.FC<SelectionGizmoProps> = ({
  selectedTiles,
  gizmoMode,
  gridStep,
  rotStepDeg,
  dragStateRef,
  onCommitMove,
  onCommitRotateQuat,
}) => {
  const [pivotObj, setPivotObj] = useState<THREE.Group | null>(null);
  const startPosRef = useRef<THREE.Vector3>(new THREE.Vector3());
  const draggingRef = useRef<boolean>(false);

  const centroid = useMemo<[number, number, number]>(() => {
    if (selectedTiles.length === 0) return [0, 0, 0];
    let sx = 0;
    let sy = 0;
    let sz = 0;
    for (const t of selectedTiles) {
      const pack = getTileGeometryPack(t.type);
      const c = new THREE.Vector3(pack.center[0], pack.center[1], pack.center[2]);
      const q = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(t.rotation[0], t.rotation[1], t.rotation[2], 'XYZ')
      );
      c.applyQuaternion(q);
      sx += t.position[0] + c.x;
      sy += t.position[1] + c.y;
      sz += t.position[2] + c.z;
    }
    return [sx / selectedTiles.length, sy / selectedTiles.length, sz / selectedTiles.length];
  }, [selectedTiles]);

  // Sync pivot to centroid ONLY when not actively dragging!
  useEffect(() => {
    if (pivotObj && !draggingRef.current) {
      pivotObj.position.set(centroid[0], centroid[1], centroid[2]);
      pivotObj.quaternion.identity();
      dragStateRef.current.active = false;
      dragStateRef.current.deltaPos.set(0, 0, 0);
      dragStateRef.current.deltaQuat.identity();
    }
  }, [pivotObj, centroid, gizmoMode, dragStateRef]);

  if (selectedTiles.length === 0) return null;

  return (
    <>
      <group ref={setPivotObj} />
      {pivotObj && (
        <TransformControls
          object={pivotObj}
          mode={gizmoMode}
          size={0.84}
          translationSnap={gridStep}
          rotationSnap={rotStepDeg * DEG2RAD}
          onMouseDown={() => {
            draggingRef.current = true;
            startPosRef.current.copy(pivotObj.position);
            pivotObj.quaternion.identity();
            dragStateRef.current.active = true;
            dragStateRef.current.mode = gizmoMode;
            dragStateRef.current.pivot.copy(pivotObj.position);
            dragStateRef.current.deltaPos.set(0, 0, 0);
            dragStateRef.current.deltaQuat.identity();
          }}
          onObjectChange={() => {
            if (!draggingRef.current) return;
            if (gizmoMode === 'translate') {
              dragStateRef.current.deltaPos.subVectors(pivotObj.position, startPosRef.current);
            } else {
              dragStateRef.current.deltaQuat.copy(pivotObj.quaternion);
            }
          }}
          onMouseUp={() => {
            draggingRef.current = false;
            dragStateRef.current.active = false;
            if (gizmoMode === 'translate') {
              const dx = pivotObj.position.x - startPosRef.current.x;
              const dy = pivotObj.position.y - startPosRef.current.y;
              const dz = pivotObj.position.z - startPosRef.current.z;
              dragStateRef.current.deltaPos.set(0, 0, 0);
              if (Math.abs(dx) > 1e-4 || Math.abs(dy) > 1e-4 || Math.abs(dz) > 1e-4) {
                onCommitMove(dx, dy, dz);
              }
            } else {
              const q = pivotObj.quaternion.clone();
              pivotObj.quaternion.identity();
              dragStateRef.current.deltaQuat.identity();
              // Commit only if rotated by more than ~0.1 deg
              if (Math.abs(q.w) < 0.999999) {
                onCommitRotateQuat([q.x, q.y, q.z, q.w]);
              }
            }
          }}
        />
      )}
    </>
  );
};

interface CameraRigProps {
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
  defaultCamera?: {
    position: [number, number, number];
    target: [number, number, number];
  };
  boundsRadius: number;
  boundsCenter: [number, number, number];
}

const CameraRig: React.FC<CameraRigProps> = ({
  controlsRef,
  defaultCamera,
  boundsRadius,
  boundsCenter,
}) => {
  const { camera } = useThree();
  const cameraPreset = useViewerStore((s) => s.cameraPreset);
  const cameraTrigger = useViewerStore((s) => s.cameraTrigger);

  // Keep latest bounds and defaultCamera in refs so editing/saving tiles NEVER resets the camera!
  const latestRef = useRef({ boundsCenter, boundsRadius, defaultCamera, cameraPreset });
  latestRef.current = { boundsCenter, boundsRadius, defaultCamera, cameraPreset };

  const lastTriggerRef = useRef<number>(-1);

  const anim = useRef<{
    active: boolean;
    targetPos: THREE.Vector3;
    targetLook: THREE.Vector3;
  }>({
    active: false,
    targetPos: new THREE.Vector3(-8.8, 8.4, 9.8),
    targetLook: new THREE.Vector3(-0.2, 0.5, 0.1),
  });

  // Only move camera when cameraTrigger explicitly increments (initial load or clicking a viewpoint button)
  useEffect(() => {
    if (lastTriggerRef.current === cameraTrigger) return;
    const isFirstMount = lastTriggerRef.current === -1;
    lastTriggerRef.current = cameraTrigger;

    const { boundsCenter: bc, boundsRadius: br, defaultCamera: dc, cameraPreset: preset } =
      latestRef.current;
    const [cx, cy, cz] = bc;
    const dist = Math.max(7.5, br * 2.15);

    const presetToVec = (
      p: CameraPreset
    ): { pos: [number, number, number]; look: [number, number, number] } => {
      switch (p) {
        case 'default':
          if (dc) {
            return { pos: dc.position, look: dc.target };
          }
          return {
            pos: [cx - dist * 0.65, cy + dist * 0.65, cz + dist * 0.72],
            look: [cx, cy, cz],
          };
        case 'iso':
          return {
            pos: [cx + dist * 0.68, cy + dist * 0.62, cz + dist * 0.68],
            look: [cx, cy, cz],
          };
        case 'front':
          return { pos: [cx, cy + dist * 0.24, cz + dist * 1.05], look: [cx, cy, cz] };
        case 'side':
          return { pos: [cx - dist * 1.05, cy + dist * 0.24, cz], look: [cx, cy, cz] };
        case 'top':
          return { pos: [cx, cy + dist * 1.28, cz + 0.01], look: [cx, cy * 0.3, cz] };
      }
    };

    const { pos, look } = presetToVec(preset);
    if (isFirstMount) {
      camera.position.set(pos[0], pos[1], pos[2]);
      if (controlsRef.current) {
        controlsRef.current.target.set(look[0], look[1], look[2]);
        controlsRef.current.update();
      }
      anim.current.active = false;
    } else {
      anim.current.targetPos.set(pos[0], pos[1], pos[2]);
      anim.current.targetLook.set(look[0], look[1], look[2]);
      anim.current.active = true;
    }
  }, [cameraTrigger, camera, controlsRef]);

  useFrame((_, rawDelta) => {
    if (!anim.current.active) return;
    const dt = Math.min(rawDelta, 0.05);
    const k = 1 - Math.exp(-7 * dt);

    camera.position.lerp(anim.current.targetPos, k);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(anim.current.targetLook, k);
      controlsRef.current.update();
    }

    if (
      camera.position.distanceTo(anim.current.targetPos) < 0.03 &&
      (!controlsRef.current ||
        controlsRef.current.target.distanceTo(anim.current.targetLook) < 0.03)
    ) {
      anim.current.active = false;
    }
  });

  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    const onStart = () => {
      anim.current.active = false;
    };
    ctrl.addEventListener('start', onStart);
    return () => {
      ctrl.removeEventListener('start', onStart);
    };
  }, [controlsRef]);

  return null;
};

interface Stage3DProps {
  work: WorkModel;
}

export const Stage3D: React.FC<Stage3DProps> = ({ work }) => {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const dragStateRef = useRef<DragTransformState>({
    active: false,
    mode: 'translate',
    deltaPos: new THREE.Vector3(),
    deltaQuat: new THREE.Quaternion(),
    pivot: new THREE.Vector3(),
  });

  const tiles = useViewerStore((s) => s.tiles);
  const currentStep = useViewerStore((s) => s.currentStep);
  const explodeAmount = useViewerStore((s) => s.explodeAmount);
  const stageTheme = useViewerStore((s) => s.stageTheme);
  const autoRotate = useViewerStore((s) => s.autoRotate);
  const interactionMode = useViewerStore((s) => s.interactionMode);
  const hoveredTileId = useViewerStore((s) => s.hoveredTileId);
  const selectedIds = useViewerStore((s) => s.selectedIds);
  const gridStep = useViewerStore((s) => s.gridStep);
  const rotStepDeg = useViewerStore((s) => s.rotStepDeg);
  const gizmoMode = useViewerStore((s) => s.gizmoMode);

  const handleTileClick = useViewerStore((s) => s.handleTileClick);
  const setHoveredTileId = useViewerStore((s) => s.setHoveredTileId);
  const moveSelected = useViewerStore((s) => s.moveSelected);
  const rotateSelectedByQuat = useViewerStore((s) => s.rotateSelectedByQuat);

  const theme = STAGE_THEMES[stageTheme];
  const interactive = interactionMode !== 'view';

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedVisibleTiles = useMemo(
    () => tiles.filter((t) => selectedSet.has(t.id) && t.step <= currentStep),
    [tiles, selectedSet, currentStep]
  );

  // Compute model bounding center & radius for smart camera presets
  const { boundsCenter, boundsRadius } = useMemo(() => {
    if (tiles.length === 0) {
      return { boundsCenter: [0, 0.8, 0] as [number, number, number], boundsRadius: 5 };
    }
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;
    for (const t of tiles) {
      minX = Math.min(minX, t.position[0]);
      maxX = Math.max(maxX, t.position[0]);
      minY = Math.min(minY, t.position[1]);
      maxY = Math.max(maxY, t.position[1]);
      minZ = Math.min(minZ, t.position[2]);
      maxZ = Math.max(maxZ, t.position[2]);
    }
    const cx = (minX + maxX) / 2;
    const cy = Math.max(0.6, (minY + maxY) / 2);
    const cz = (minZ + maxZ) / 2;
    const r = Math.max(3.5, Math.hypot(maxX - minX, maxY - minY, maxZ - minZ) * 0.55);
    return {
      boundsCenter: [cx, cy, cz] as [number, number, number],
      boundsRadius: r,
    };
  }, [tiles]);

  // Compute hover-highlighted tile IDs
  const hoveredSet = useMemo(() => {
    const set = new Set<string>();
    if (!interactive || !hoveredTileId) return set;
    const target = tiles.find((t) => t.id === hoveredTileId);
    if (!target) return set;

    if (interactionMode === 'select' || interactionMode === 'paint_single') {
      set.add(target.id);
    } else if (interactionMode === 'paint_sameColor') {
      const targetColor = target.color.toUpperCase();
      for (const t of tiles) {
        if (t.color.toUpperCase() === targetColor) set.add(t.id);
      }
    } else if (interactionMode === 'paint_group') {
      for (const t of tiles) {
        if (t.group === target.group) set.add(t.id);
      }
    }
    return set;
  }, [interactive, interactionMode, hoveredTileId, tiles]);

  const showGizmo =
    interactionMode === 'select' &&
    gizmoMode !== 'off' &&
    explodeAmount < 0.01 &&
    selectedVisibleTiles.length > 0;

  const initialPos = work.camera?.position ?? [-8.8, 8.4, 9.8];

  return (
    <div
      className={`relative h-full w-full select-none ${
        interactionMode === 'select'
          ? 'cursor-pointer'
          : interactive
          ? 'cursor-crosshair'
          : 'cursor-grab active:cursor-grabbing'
      }`}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: initialPos, fov: 40, near: 0.1, far: 120 }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08 }}
        onPointerMissed={() => setHoveredTileId(null)}
      >
        <color attach="background" args={[theme.bg]} />
        <fog attach="fog" args={[theme.bg, 22, 48]} />

        {/* Studio lighting for translucent stained-glass sparkle */}
        <ambientLight
          intensity={theme.ambientIntensity}
          color={theme.isDark ? '#B9CEFF' : '#FFFDF8'}
        />
        <directionalLight
          position={[8, 15, 10]}
          intensity={theme.isDark ? 1.25 : 1.75}
          color={theme.isDark ? '#DBEAFE' : '#FFF7EA'}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-near={1}
          shadow-camera-far={40}
          shadow-camera-left={-10}
          shadow-camera-right={10}
          shadow-camera-top={10}
          shadow-camera-bottom={-10}
          shadow-bias={-0.0005}
        />
        <directionalLight
          position={[-10, 9, -8]}
          intensity={theme.isDark ? 0.9 : 0.75}
          color={theme.isDark ? '#C4B5FD' : '#E0F2FE'}
        />
        {theme.isDark && (
          <pointLight position={[0, 2.2, 0]} intensity={2.6} distance={14} color="#FDE68A" />
        )}

        {/* Purely procedural studio reflections (zero external HDRI fetch!) */}
        <Environment resolution={256}>
          <group rotation={[-Math.PI / 3, 0, 0]}>
            <Lightformer
              form="ring"
              intensity={theme.isDark ? 1.4 : 2.1}
              position={[0, 8, 2]}
              scale={12}
              color="#FFFDF5"
            />
            <Lightformer
              form="rect"
              intensity={theme.isDark ? 1.0 : 1.4}
              position={[8, 4, 6]}
              rotation={[0, -Math.PI / 4, 0]}
              scale={[8, 4, 1]}
              color="#FEF3C7"
            />
            <Lightformer
              form="rect"
              intensity={theme.isDark ? 1.2 : 1.1}
              position={[-8, 5, -4]}
              rotation={[0, Math.PI / 3, 0]}
              scale={[8, 4, 1]}
              color="#E0F2FE"
            />
          </group>
        </Environment>

        {/* Museum pedestal floor & subtle 1U grid */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
          <circleGeometry args={[18, 64]} />
          <meshStandardMaterial color={theme.floorColor} roughness={0.92} metalness={0.02} />
        </mesh>

        <Grid
          position={[0, -0.008, 0]}
          args={[24, 24]}
          cellSize={1}
          cellThickness={0.65}
          cellColor={theme.gridSubColor}
          sectionSize={4}
          sectionThickness={1.1}
          sectionColor={theme.gridColor}
          fadeDistance={20}
          fadeStrength={1.6}
        />

        <ContactShadows
          position={[0, -0.004, 0]}
          opacity={theme.isDark ? 0.55 : 0.32}
          scale={18}
          blur={2.1}
          far={6}
          color={theme.isDark ? '#020617' : '#8F6A42'}
        />

        {/* All live editable magnetic tiles */}
        <group>
          {tiles.map((tile) => (
            <TileMesh
              key={tile.id}
              tile={tile}
              visible={tile.step <= currentStep}
              isSelected={selectedSet.has(tile.id)}
              isHovered={hoveredSet.has(tile.id)}
              isNight={theme.isDark}
              explodeAmount={explodeAmount}
              interactive={interactive}
              dragStateRef={dragStateRef}
              onTileClick={handleTileClick}
              onTileHover={setHoveredTileId}
            />
          ))}
        </group>

        {/* Interactive 3D Multi-Select Move OR Rotate Gizmo */}
        {showGizmo && (
          <SelectionGizmo
            selectedTiles={selectedVisibleTiles}
            gizmoMode={gizmoMode}
            gridStep={gridStep}
            rotStepDeg={rotStepDeg}
            dragStateRef={dragStateRef}
            onCommitMove={(dx, dy, dz) => moveSelected(dx, dy, dz, true)}
            onCommitRotateQuat={(q) => rotateSelectedByQuat(q, true)}
          />
        )}

        {/* Live 3D Coordinate Axes Compass (Red = +X, Green = +Y, Blue = +Z) */}
        <GizmoHelper alignment="bottom-left" margin={[68, 72]}>
          <GizmoViewport
            axisColors={['#EF4444', '#10B981', '#3B82F6']}
            labelColor="#FFFFFF"
            axisHeadScale={1.05}
          />
        </GizmoHelper>

        <OrbitControls
          ref={controlsRef}
          makeDefault
          enableDamping
          dampingFactor={0.08}
          autoRotate={autoRotate}
          autoRotateSpeed={1.3}
          minDistance={3.2}
          maxDistance={26}
          maxPolarAngle={Math.PI / 2 - 0.03}
        />

        <CameraRig
          controlsRef={controlsRef}
          defaultCamera={work.camera}
          boundsRadius={boundsRadius}
          boundsCenter={boundsCenter}
        />
      </Canvas>
    </div>
  );
};
