import * as THREE from 'three';
import { create } from 'zustand';
import { AtomicTileNode, CompiledTile, TileType, WorkModel } from '../types/tile';
import { StageTheme } from '../engine/presets';
import { getTileGeometryPack, TILE_THICKNESS } from '../engine/geometries';
import { computeMagneticSnap, findSupportFloorY } from '../engine/magnetSnap';

export type InteractionMode =
  | 'view'
  | 'select'
  | 'paint_single'
  | 'paint_sameColor'
  | 'paint_group';

export type CameraPreset = 'default' | 'iso' | 'front' | 'side' | 'top';
export type GridStep = 1 | 0.5 | 0.1;
export type RotStepDeg = 90 | 45 | 30 | 15 | 5 | 1;
export type GizmoMode = 'translate' | 'rotate' | 'off';

const STORAGE_PREFIX = 'magtiles_edits_v2_';
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function cloneTiles(tiles: CompiledTile[]): CompiledTile[] {
  return tiles.map((t) => ({
    ...t,
    position: [t.position[0], t.position[1], t.position[2]],
    rotation: [t.rotation[0], t.rotation[1], t.rotation[2]],
    explodeVec: [t.explodeVec[0], t.explodeVec[1], t.explodeVec[2]],
  }));
}

function loadSavedTiles(workId: string): CompiledTile[] | null {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + workId);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].id && parsed[0].position) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function saveTiles(workId: string, tiles: CompiledTile[] | null) {
  try {
    if (!tiles) {
      localStorage.removeItem(STORAGE_PREFIX + workId);
    } else {
      localStorage.setItem(STORAGE_PREFIX + workId, JSON.stringify(tiles));
    }
  } catch {
    // ignore storage quota issues
  }
}

function getTileWorldCenter(tile: CompiledTile): THREE.Vector3 {
  const pack = getTileGeometryPack(tile.type);
  const localC = new THREE.Vector3(pack.center[0], pack.center[1], pack.center[2]);
  const q = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(tile.rotation[0], tile.rotation[1], tile.rotation[2], 'XYZ')
  );
  return localC.applyQuaternion(q).add(new THREE.Vector3(...tile.position));
}

function computeTilePositionForCenter(
  type: TileType,
  targetCenter: THREE.Vector3,
  euler: THREE.Euler
): [number, number, number] {
  const pack = getTileGeometryPack(type);
  const localC = new THREE.Vector3(pack.center[0], pack.center[1], pack.center[2]);
  const q = new THREE.Quaternion().setFromEuler(euler);
  const offset = localC.applyQuaternion(q);
  return [
    round4(targetCenter.x - offset.x),
    round4(targetCenter.y - offset.y),
    round4(targetCenter.z - offset.z),
  ];
}

function tilesEqualToOriginal(tiles: CompiledTile[], orig: CompiledTile[]): boolean {
  if (tiles.length !== orig.length) return false;
  for (let i = 0; i < tiles.length; i++) {
    const a = tiles[i];
    const b = orig[i];
    if (
      a.id !== b.id ||
      a.type !== b.type ||
      a.color !== b.color ||
      a.step !== b.step ||
      Math.abs(a.position[0] - b.position[0]) > 1e-4 ||
      Math.abs(a.position[1] - b.position[1]) > 1e-4 ||
      Math.abs(a.position[2] - b.position[2]) > 1e-4 ||
      Math.abs(a.rotation[0] - b.rotation[0]) > 1e-4 ||
      Math.abs(a.rotation[1] - b.rotation[1]) > 1e-4 ||
      Math.abs(a.rotation[2] - b.rotation[2]) > 1e-4
    ) {
      return false;
    }
  }
  return true;
}

interface ViewerState {
  workId: string | null;
  originalTiles: CompiledTile[];
  tiles: CompiledTile[];
  isModified: boolean;
  maxStep: number;
  currentStep: number;
  isPlaying: boolean;
  explodeAmount: number;
  stageTheme: StageTheme;
  autoRotate: boolean;
  cameraPreset: CameraPreset;
  cameraTrigger: number;

  // Interactive Selection, Color & Geometry Editing
  interactionMode: InteractionMode;
  activeColor: string;
  hoveredTileId: string | null;
  selectedIds: string[];
  gridStep: GridStep;
  rotStepDeg: RotStepDeg;
  gizmoMode: GizmoMode;
  magnetSnapEnabled: boolean;
  isGizmoDragging: boolean;

  undoStack: CompiledTile[][];
  redoStack: CompiledTile[][];

  // Lifecycle & View Actions
  initWork: (workId: string, compiledTiles: CompiledTile[], maxStep: number) => void;
  setCurrentStep: (step: number) => void;
  setIsPlaying: (playing: boolean) => void;
  setExplodeAmount: (val: number) => void;
  setStageTheme: (theme: StageTheme) => void;
  setAutoRotate: (v: boolean) => void;
  triggerCameraPreset: (preset: CameraPreset) => void;

  // Mode & Selection Actions
  setInteractionMode: (mode: InteractionMode) => void;
  setActiveColor: (hex: string) => void;
  setHoveredTileId: (id: string | null) => void;
  setGridStep: (step: GridStep) => void;
  setRotStepDeg: (deg: RotStepDeg) => void;
  setGizmoMode: (mode: GizmoMode) => void;
  setMagnetSnapEnabled: (enabled: boolean) => void;
  setIsGizmoDragging: (dragging: boolean) => void;

  handleTileClick: (tileId: string, shiftKey?: boolean) => void;
  selectTiles: (ids: string[]) => void;
  clearSelection: () => void;
  selectSameColorAsSelected: () => void;
  selectSameGroupAsSelected: () => void;
  selectSameHeightAsSelected: () => void;

  // Color Actions
  applyColorToSelected: (hex: string) => void;
  replaceColor: (targetHex: string, newHex: string) => void;
  paintGroup: (groupId: string, newHex: string) => void;
  applyThemePalette: (palette: string[]) => void;
  applyRandomRainbow: () => void;
  resetColorsOnly: () => void;

  // Geometry / Position Correction Actions (single & multi-select!)
  moveSelected: (dx: number, dy: number, dz: number, autoSnap?: boolean) => void;
  rotateSelected: (axis: 'x' | 'y' | 'z', deg: number) => void;
  rotateSelectedByQuat: (quatXYZW: [number, number, number, number], autoSnap?: boolean) => void;
  setSelectedYXZDeg: (axis: 'yaw' | 'pitch' | 'roll', deg: number) => void;
  snapSelectedToNeighbor: () => boolean;
  levelSelectedFlat: () => void;
  setSelectedOrientation: (orientation: 'flat' | 'wallX' | 'wallZ') => void;
  changeSelectedType: (type: TileType) => void;
  changeSelectedStep: (step: number) => void;
  duplicateSelected: (offset?: [number, number, number]) => void;
  addNewTile: (opts: {
    type: TileType;
    orientation: 'flat' | 'wallX' | 'wallZ';
    color: string;
  }) => void;
  deleteSelected: () => void;

  // History & Reset & Export & Save
  isSaving: boolean;
  saveNotice: string | null;
  clearSaveNotice: () => void;
  saveEdits: (work: WorkModel) => Promise<{ mode: 'disk' | 'local'; message: string }>;
  undo: () => void;
  redo: () => void;
  resetAllEdits: () => void;
  buildExportModel: (work: WorkModel) => WorkModel;
}

export const useViewerStore = create<ViewerState>((set, get) => {
  const commit = (nextTiles: CompiledTile[], nextSelectedIds?: string[]) => {
    const state = get();
    const modified = !tilesEqualToOriginal(nextTiles, state.originalTiles);
    if (state.workId) {
      saveTiles(state.workId, modified ? nextTiles : null);
    }
    set({
      undoStack: [...state.undoStack.slice(-39), cloneTiles(state.tiles)],
      redoStack: [],
      tiles: nextTiles,
      isModified: modified,
      ...(nextSelectedIds !== undefined ? { selectedIds: nextSelectedIds } : {}),
    });
  };

  return {
    workId: null,
    originalTiles: [],
    tiles: [],
    isModified: false,
    maxStep: 1,
    currentStep: 1,
    isPlaying: false,
    explodeAmount: 0,
    stageTheme: 'warm',
    autoRotate: false,
    cameraPreset: 'default',
    cameraTrigger: 0,

    interactionMode: 'view',
    activeColor: '#F472B6',
    hoveredTileId: null,
    selectedIds: [],
    gridStep: 0.5,
    rotStepDeg: 15,
    gizmoMode: 'translate',
    magnetSnapEnabled: true,
    isGizmoDragging: false,

    undoStack: [],
    redoStack: [],
    isSaving: false,
    saveNotice: null,

    clearSaveNotice: () => set({ saveNotice: null }),

    saveEdits: async (work) => {
      const state = get();
      const exported = state.buildExportModel(work);
      // Always persist to localStorage immediately as a safety net
      if (state.workId) {
        saveTiles(state.workId, state.tiles);
      }
      set({ isSaving: true });
      try {
        const res = await fetch('/__local_api/save-work', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            workId: work.id,
            model: exported,
            tileCount: state.tiles.length,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.ok) {
            const committed = cloneTiles(state.tiles).map((t) => ({
              ...t,
              originalColor: t.color,
            }));
            if (state.workId) {
              saveTiles(state.workId, null);
            }
            const msg = '已永久保存到作品文件 model.json！';
            set({
              originalTiles: committed,
              tiles: cloneTiles(committed),
              isModified: false,
              isSaving: false,
              saveNotice: msg,
            });
            return { mode: 'disk', message: msg };
          }
        }
      } catch {
        // On static GitHub Pages there is no local dev save endpoint; fallback to localStorage
      }
      const msg = '已保存到本机浏览器（如需永久更新仓库，请点「导出 JSON」）';
      set({ isSaving: false, saveNotice: msg });
      return { mode: 'local', message: msg };
    },

    initWork: (workId, compiledTiles, maxStep) => {
      const saved = loadSavedTiles(workId);
      const live = saved ? saved : cloneTiles(compiledTiles);
      const computedMaxStep = Math.max(
        maxStep,
        live.reduce((m, t) => Math.max(m, t.step), 1)
      );
      set({
        workId,
        originalTiles: cloneTiles(compiledTiles),
        tiles: live,
        isModified: !tilesEqualToOriginal(live, compiledTiles),
        maxStep: computedMaxStep,
        currentStep: computedMaxStep,
        isPlaying: false,
        explodeAmount: 0,
        autoRotate: false,
        interactionMode: 'view',
        hoveredTileId: null,
        selectedIds: [],
        undoStack: [],
        redoStack: [],
        cameraPreset: 'default',
        cameraTrigger: get().cameraTrigger + 1,
      });
    },

    setCurrentStep: (step) =>
      set((s) => ({
        currentStep: Math.max(1, Math.min(s.maxStep, step)),
      })),

    setIsPlaying: (isPlaying) => set({ isPlaying }),
    setExplodeAmount: (explodeAmount) => set({ explodeAmount }),
    setStageTheme: (stageTheme) => set({ stageTheme }),
    setAutoRotate: (autoRotate) => set({ autoRotate }),
    triggerCameraPreset: (cameraPreset) =>
      set((s) => ({
        cameraPreset,
        cameraTrigger: s.cameraTrigger + 1,
        autoRotate: false,
      })),

    setInteractionMode: (interactionMode) =>
      set((s) => ({
        interactionMode,
        selectedIds: interactionMode === 'view' ? [] : s.selectedIds,
      })),

    setActiveColor: (activeColor) => set({ activeColor: activeColor.toUpperCase() }),
    setHoveredTileId: (hoveredTileId) => set({ hoveredTileId }),
    setGridStep: (gridStep) => set({ gridStep }),
    setRotStepDeg: (rotStepDeg) => set({ rotStepDeg }),
    setGizmoMode: (gizmoMode) => set({ gizmoMode }),
    setMagnetSnapEnabled: (magnetSnapEnabled) => set({ magnetSnapEnabled }),
    setIsGizmoDragging: (isGizmoDragging) => set({ isGizmoDragging }),

    selectTiles: (ids) => set({ selectedIds: Array.from(new Set(ids)) }),
    clearSelection: () => set({ selectedIds: [] }),

    handleTileClick: (tileId, shiftKey = false) => {
      const state = get();
      const clicked = state.tiles.find((t) => t.id === tileId);
      if (!clicked) return;

      // Multi-select mode (or Shift+Click in any non-view mode): toggle selection!
      if (state.interactionMode === 'select' || (shiftKey && state.interactionMode !== 'view')) {
        const exists = state.selectedIds.includes(tileId);
        const nextSelected = exists
          ? state.selectedIds.filter((id) => id !== tileId)
          : [...state.selectedIds, tileId];
        set({
          selectedIds: nextSelected,
          interactionMode: 'select',
        });
        return;
      }

      if (state.interactionMode === 'view') return;

      const newHex = state.activeColor.toUpperCase();
      if (state.interactionMode === 'paint_single') {
        const next = state.tiles.map((t) => (t.id === tileId ? { ...t, color: newHex } : t));
        commit(next);
      } else if (state.interactionMode === 'paint_sameColor') {
        const targetColor = clicked.color.toUpperCase();
        const next = state.tiles.map((t) =>
          t.color.toUpperCase() === targetColor ? { ...t, color: newHex } : t
        );
        commit(next);
      } else if (state.interactionMode === 'paint_group') {
        const next = state.tiles.map((t) =>
          t.group === clicked.group ? { ...t, color: newHex } : t
        );
        commit(next);
      }
    },

    selectSameColorAsSelected: () => {
      const state = get();
      if (state.selectedIds.length === 0) return;
      const selColors = new Set(
        state.tiles
          .filter((t) => state.selectedIds.includes(t.id))
          .map((t) => t.color.toUpperCase())
      );
      const ids = state.tiles
        .filter((t) => t.step <= state.currentStep && selColors.has(t.color.toUpperCase()))
        .map((t) => t.id);
      set({ selectedIds: ids, interactionMode: 'select' });
    },

    selectSameGroupAsSelected: () => {
      const state = get();
      if (state.selectedIds.length === 0) return;
      const selGroups = new Set(
        state.tiles.filter((t) => state.selectedIds.includes(t.id)).map((t) => t.group)
      );
      const ids = state.tiles
        .filter((t) => t.step <= state.currentStep && selGroups.has(t.group))
        .map((t) => t.id);
      set({ selectedIds: ids, interactionMode: 'select' });
    },

    selectSameHeightAsSelected: () => {
      const state = get();
      if (state.selectedIds.length === 0) return;
      const refTiles = state.tiles.filter((t) => state.selectedIds.includes(t.id));
      const refYs = refTiles.map((t) => getTileWorldCenter(t).y);
      const ids = state.tiles
        .filter((t) => {
          if (t.step > state.currentStep) return false;
          const cy = getTileWorldCenter(t).y;
          return refYs.some((ry) => Math.abs(cy - ry) < 0.25);
        })
        .map((t) => t.id);
      set({ selectedIds: ids, interactionMode: 'select' });
    },

    applyColorToSelected: (hex) => {
      const state = get();
      if (state.selectedIds.length === 0) return;
      const clean = hex.toUpperCase();
      const selSet = new Set(state.selectedIds);
      const next = state.tiles.map((t) => (selSet.has(t.id) ? { ...t, color: clean } : t));
      commit(next);
    },

    replaceColor: (targetHex, newHex) => {
      const state = get();
      const target = targetHex.toUpperCase();
      const replacement = newHex.toUpperCase();
      const next = state.tiles.map((t) =>
        t.color.toUpperCase() === target ? { ...t, color: replacement } : t
      );
      commit(next);
    },

    paintGroup: (groupId, newHex) => {
      const state = get();
      const replacement = newHex.toUpperCase();
      const next = state.tiles.map((t) =>
        t.group === groupId ? { ...t, color: replacement } : t
      );
      commit(next);
    },

    applyThemePalette: (palette) => {
      const state = get();
      const distinct = Array.from(new Set(state.tiles.map((t) => t.originalColor)));
      const mapping = new Map<string, string>();
      distinct.forEach((orig, idx) => {
        mapping.set(orig, palette[idx % palette.length].toUpperCase());
      });
      const next = state.tiles.map((t) => ({
        ...t,
        color: mapping.get(t.originalColor) ?? t.color,
      }));
      commit(next);
    },

    applyRandomRainbow: () => {
      const state = get();
      const rainbow = [
        '#F472B6',
        '#F97316',
        '#FACC15',
        '#10B981',
        '#0EA5E9',
        '#8B5CF6',
        '#EF4444',
        '#14B8A6',
      ];
      const next = state.tiles.map((t) => ({
        ...t,
        color: rainbow[Math.floor(Math.random() * rainbow.length)],
      }));
      commit(next);
    },

    resetColorsOnly: () => {
      const state = get();
      const next = state.tiles.map((t) => ({ ...t, color: t.originalColor }));
      commit(next);
    },

    moveSelected: (dx, dy, dz, autoSnap = false) => {
      const state = get();
      if (state.selectedIds.length === 0) return;
      if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6 && Math.abs(dz) < 1e-6) return;
      const selSet = new Set(state.selectedIds);
      let next = state.tiles.map((t) => {
        if (!selSet.has(t.id)) return t;
        return {
          ...t,
          position: [
            round4(t.position[0] + dx),
            round4(t.position[1] + dy),
            round4(t.position[2] + dz),
          ] as [number, number, number],
        };
      });

      let snapped = false;
      if (autoSnap && state.magnetSnapEnabled) {
        const visible = next.filter((t) => t.step <= state.currentStep);
        const selTiles = visible.filter((t) => selSet.has(t.id));
        const snap = computeMagneticSnap(selTiles, visible, 0.36);
        if (snap) {
          snapped = true;
          next = next.map((t) => {
            if (!selSet.has(t.id)) return t;
            const qOld = new THREE.Quaternion().setFromEuler(
              new THREE.Euler(t.rotation[0], t.rotation[1], t.rotation[2], 'XYZ')
            );
            const qNew = snap.deltaQuat.clone().multiply(qOld);
            const eNew = new THREE.Euler().setFromQuaternion(qNew, 'XYZ');
            const p = new THREE.Vector3(...t.position)
              .sub(snap.pivot)
              .applyQuaternion(snap.deltaQuat)
              .add(snap.pivot)
              .add(snap.deltaPos);
            return {
              ...t,
              position: [round4(p.x), round4(p.y), round4(p.z)] as [number, number, number],
              rotation: [round4(eNew.x), round4(eNew.y), round4(eNew.z)] as [
                number,
                number,
                number,
              ],
            };
          });
        }
      }

      commit(next);
      if (snapped) {
        set({ saveNotice: '🧲 已自动磁吸对齐到相邻磁力片边缘！' });
      }
    },

    rotateSelected: (axis, deg) => {
      const state = get();
      if (state.selectedIds.length === 0) return;
      const selSet = new Set(state.selectedIds);
      const selTiles = state.tiles.filter((t) => selSet.has(t.id));

      const axisVec =
        axis === 'x'
          ? new THREE.Vector3(1, 0, 0)
          : axis === 'y'
          ? new THREE.Vector3(0, 1, 0)
          : new THREE.Vector3(0, 0, 1);
      const qDelta = new THREE.Quaternion().setFromAxisAngle(axisVec, deg * DEG2RAD);

      // Compute cluster center when rotating multiple tiles so they stay intact together
      const groupPivot = new THREE.Vector3();
      if (selTiles.length > 1) {
        for (const t of selTiles) {
          groupPivot.add(getTileWorldCenter(t));
        }
        groupPivot.divideScalar(selTiles.length);
      }

      const next = state.tiles.map((t) => {
        if (!selSet.has(t.id)) return t;
        const oldCenter = getTileWorldCenter(t);
        const qOld = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(t.rotation[0], t.rotation[1], t.rotation[2], 'XYZ')
        );
        const qNew = qDelta.clone().multiply(qOld);
        const eNew = new THREE.Euler().setFromQuaternion(qNew, 'XYZ');

        let targetCenter = oldCenter;
        if (selTiles.length > 1) {
          targetCenter = oldCenter
            .clone()
            .sub(groupPivot)
            .applyQuaternion(qDelta)
            .add(groupPivot);
        }

        const newPos = computeTilePositionForCenter(t.type, targetCenter, eNew);
        return {
          ...t,
          position: newPos,
          rotation: [round4(eNew.x), round4(eNew.y), round4(eNew.z)] as [number, number, number],
        };
      });

      commit(next);
    },

    rotateSelectedByQuat: (quatXYZW, autoSnap = false) => {
      const state = get();
      if (state.selectedIds.length === 0) return;
      const qDelta = new THREE.Quaternion(
        quatXYZW[0],
        quatXYZW[1],
        quatXYZW[2],
        quatXYZW[3]
      ).normalize();
      const selSet = new Set(state.selectedIds);
      const selTiles = state.tiles.filter((t) => selSet.has(t.id));

      const pivot = new THREE.Vector3();
      for (const t of selTiles) {
        pivot.add(getTileWorldCenter(t));
      }
      pivot.divideScalar(selTiles.length);

      let next = state.tiles.map((t) => {
        if (!selSet.has(t.id)) return t;
        const qOld = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(t.rotation[0], t.rotation[1], t.rotation[2], 'XYZ')
        );
        const qNew = qDelta.clone().multiply(qOld);
        const eNew = new THREE.Euler().setFromQuaternion(qNew, 'XYZ');

        const basePos = new THREE.Vector3(...t.position);
        const newPosVec = basePos.sub(pivot).applyQuaternion(qDelta).add(pivot);

        return {
          ...t,
          position: [round4(newPosVec.x), round4(newPosVec.y), round4(newPosVec.z)] as [
            number,
            number,
            number,
          ],
          rotation: [round4(eNew.x), round4(eNew.y), round4(eNew.z)] as [number, number, number],
        };
      });

      let snapped = false;
      if (autoSnap && state.magnetSnapEnabled) {
        const visible = next.filter((t) => t.step <= state.currentStep);
        const movedSel = visible.filter((t) => selSet.has(t.id));
        const snap = computeMagneticSnap(movedSel, visible, 0.36);
        if (snap) {
          snapped = true;
          next = next.map((t) => {
            if (!selSet.has(t.id)) return t;
            const qOld = new THREE.Quaternion().setFromEuler(
              new THREE.Euler(t.rotation[0], t.rotation[1], t.rotation[2], 'XYZ')
            );
            const qNew = snap.deltaQuat.clone().multiply(qOld);
            const eNew = new THREE.Euler().setFromQuaternion(qNew, 'XYZ');
            const p = new THREE.Vector3(...t.position)
              .sub(snap.pivot)
              .applyQuaternion(snap.deltaQuat)
              .add(snap.pivot)
              .add(snap.deltaPos);
            return {
              ...t,
              position: [round4(p.x), round4(p.y), round4(p.z)] as [number, number, number],
              rotation: [round4(eNew.x), round4(eNew.y), round4(eNew.z)] as [
                number,
                number,
                number,
              ],
            };
          });
        }
      }

      commit(next);
      if (snapped) {
        set({ saveNotice: '🧲 已自动磁吸对齐到相邻磁力片边缘！' });
      }
    },

    setSelectedYXZDeg: (axis, deg) => {
      const state = get();
      if (state.selectedIds.length === 0 || Number.isNaN(deg)) return;
      const selSet = new Set(state.selectedIds);
      const rad = deg * DEG2RAD;

      const next = state.tiles.map((t) => {
        if (!selSet.has(t.id)) return t;
        const oldCenter = getTileWorldCenter(t);
        const qOld = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(t.rotation[0], t.rotation[1], t.rotation[2], 'XYZ')
        );
        const yxz = new THREE.Euler().setFromQuaternion(qOld, 'YXZ');
        const nextPitch = axis === 'pitch' ? rad : yxz.x;
        const nextYaw = axis === 'yaw' ? rad : yxz.y;
        const nextRoll = axis === 'roll' ? rad : yxz.z;

        const qNew = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(nextPitch, nextYaw, nextRoll, 'YXZ')
        );
        const eXYZ = new THREE.Euler().setFromQuaternion(qNew, 'XYZ');
        const newPos = computeTilePositionForCenter(t.type, oldCenter, eXYZ);
        return {
          ...t,
          position: newPos,
          rotation: [round4(eXYZ.x), round4(eXYZ.y), round4(eXYZ.z)] as [number, number, number],
        };
      });

      commit(next);
    },

    snapSelectedToNeighbor: () => {
      const state = get();
      if (state.selectedIds.length === 0) return false;
      const selSet = new Set(state.selectedIds);
      const visible = state.tiles.filter((t) => t.step <= state.currentStep);
      const selTiles = visible.filter((t) => selSet.has(t.id));
      const snap = computeMagneticSnap(selTiles, visible, 0.85);
      if (!snap) {
        set({ saveNotice: '附近 0.85 格内未找到同长度可吸附的相邻边缘，请先移近一点再试' });
        return false;
      }

      const next = state.tiles.map((t) => {
        if (!selSet.has(t.id)) return t;
        const qOld = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(t.rotation[0], t.rotation[1], t.rotation[2], 'XYZ')
        );
        const qNew = snap.deltaQuat.clone().multiply(qOld);
        const eNew = new THREE.Euler().setFromQuaternion(qNew, 'XYZ');
        const p = new THREE.Vector3(...t.position)
          .sub(snap.pivot)
          .applyQuaternion(snap.deltaQuat)
          .add(snap.pivot)
          .add(snap.deltaPos);
        return {
          ...t,
          position: [round4(p.x), round4(p.y), round4(p.z)] as [number, number, number],
          rotation: [round4(eNew.x), round4(eNew.y), round4(eNew.z)] as [number, number, number],
        };
      });

      commit(next);
      set({
        saveNotice:
          snap.kind === 'coplanar'
            ? '🧲 已磁吸贴合（共面无缝对齐，已自动消除倾角误差）！'
            : '🧲 已磁吸贴合（90° 垂直边精准对齐）！',
      });
      return true;
    },

    levelSelectedFlat: () => {
      const state = get();
      if (state.selectedIds.length === 0) return;
      const selSet = new Set(state.selectedIds);
      const visible = state.tiles.filter((t) => t.step <= state.currentStep);

      const next = state.tiles.map((t) => {
        if (!selSet.has(t.id)) return t;
        const oldCenter = getTileWorldCenter(t);
        const qOld = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(t.rotation[0], t.rotation[1], t.rotation[2], 'XYZ')
        );
        // Preserve horizontal compass yaw while forcing dead-flat pitch = -90°, roll = 0°
        const yxz = new THREE.Euler().setFromQuaternion(qOld, 'YXZ');
        const qFlat = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(-Math.PI / 2, yxz.y, 0, 'YXZ')
        );
        const eXYZ = new THREE.Euler().setFromQuaternion(qFlat, 'XYZ');

        // Rest cleanly on ground or right on top of any underlying flat floor tile
        const supportY = findSupportFloorY(oldCenter.x, oldCenter.z, selSet, visible);
        const targetCenter = new THREE.Vector3(oldCenter.x, supportY, oldCenter.z);
        const newPos = computeTilePositionForCenter(t.type, targetCenter, eXYZ);
        return {
          ...t,
          position: newPos,
          rotation: [round4(eXYZ.x), round4(eXYZ.y), round4(eXYZ.z)] as [number, number, number],
        };
      });

      commit(next);
      set({ saveNotice: '📐 已放平贴地（保留水平朝向，自动消除倾斜与穿模）！' });
    },

    setSelectedOrientation: (orientation) => {
      const state = get();
      if (state.selectedIds.length === 0) return;
      const selSet = new Set(state.selectedIds);
      const euler =
        orientation === 'flat'
          ? new THREE.Euler(-Math.PI / 2, 0, 0, 'XYZ')
          : orientation === 'wallX'
          ? new THREE.Euler(0, 0, 0, 'XYZ')
          : new THREE.Euler(0, Math.PI / 2, 0, 'XYZ');

      const next = state.tiles.map((t) => {
        if (!selSet.has(t.id)) return t;
        const oldCenter = getTileWorldCenter(t);
        if (orientation === 'flat') {
          // Snap flat tile cleanly to nearest integer level
          oldCenter.y = Math.max(0, Math.round(oldCenter.y - 0.35)) + TILE_THICKNESS / 2;
        }
        const newPos = computeTilePositionForCenter(t.type, oldCenter, euler);
        return {
          ...t,
          position: newPos,
          rotation: [round4(euler.x), round4(euler.y), round4(euler.z)] as [
            number,
            number,
            number,
          ],
        };
      });

      commit(next);
    },

    changeSelectedType: (type) => {
      const state = get();
      if (state.selectedIds.length === 0) return;
      const selSet = new Set(state.selectedIds);
      const next = state.tiles.map((t) => (selSet.has(t.id) ? { ...t, type } : t));
      commit(next);
    },

    changeSelectedStep: (step) => {
      const state = get();
      if (state.selectedIds.length === 0) return;
      const clamped = Math.max(1, Math.min(state.maxStep, step));
      const selSet = new Set(state.selectedIds);
      const next = state.tiles.map((t) => (selSet.has(t.id) ? { ...t, step: clamped } : t));
      commit(next);
    },

    duplicateSelected: (offset) => {
      const state = get();
      if (state.selectedIds.length === 0) return;
      const selSet = new Set(state.selectedIds);
      const delta = offset ?? [state.gridStep, 0, 0];
      const created: CompiledTile[] = [];
      const newIds: string[] = [];
      const stamp = Date.now().toString(36);

      state.tiles.forEach((t, idx) => {
        if (!selSet.has(t.id)) return;
        const newId = `t_dup_${stamp}_${idx}`;
        newIds.push(newId);
        created.push({
          ...t,
          id: newId,
          position: [
            round4(t.position[0] + delta[0]),
            round4(t.position[1] + delta[1]),
            round4(t.position[2] + delta[2]),
          ],
          rotation: [...t.rotation],
          explodeVec: [...t.explodeVec],
        });
      });

      commit([...state.tiles, ...created], newIds);
    },

    addNewTile: ({ type, orientation, color }) => {
      const state = get();
      const euler =
        orientation === 'flat'
          ? new THREE.Euler(-Math.PI / 2, 0, 0, 'XYZ')
          : orientation === 'wallX'
          ? new THREE.Euler(0, 0, 0, 'XYZ')
          : new THREE.Euler(0, Math.PI / 2, 0, 'XYZ');

      // Smart spawn position: right beside the last selected tile, or near center
      let spawnCenter = new THREE.Vector3(
        0.5,
        orientation === 'flat' ? TILE_THICKNESS / 2 : 0.5,
        0.5
      );
      if (state.selectedIds.length > 0) {
        const lastId = state.selectedIds[state.selectedIds.length - 1];
        const ref = state.tiles.find((t) => t.id === lastId);
        if (ref) {
          const c = getTileWorldCenter(ref);
          spawnCenter = new THREE.Vector3(
            Math.round((c.x + 1) * 2) / 2,
            orientation === 'flat' ? Math.max(0, Math.round(c.y - 0.25)) + TILE_THICKNESS / 2 : c.y,
            Math.round(c.z * 2) / 2
          );
        }
      }

      const pos = computeTilePositionForCenter(type, spawnCenter, euler);
      const id = `t_add_${Date.now().toString(36)}`;
      const cleanColor = color.toUpperCase();
      const newTile: CompiledTile = {
        id,
        type,
        color: cleanColor,
        originalColor: cleanColor,
        position: pos,
        rotation: [round4(euler.x), round4(euler.y), round4(euler.z)],
        step: state.currentStep,
        group: 'custom_added',
        groupLabel: '手动补添磁力片',
        explodeVec: [pos[0] * 0.12, Math.max(0, pos[1] * 0.5 + 0.3), pos[2] * 0.12],
      };

      commit([...state.tiles, newTile], [id]);
      set({ interactionMode: 'select' });
    },

    deleteSelected: () => {
      const state = get();
      if (state.selectedIds.length === 0) return;
      const selSet = new Set(state.selectedIds);
      const next = state.tiles.filter((t) => !selSet.has(t.id));
      commit(next, []);
    },

    undo: () => {
      const state = get();
      if (state.undoStack.length === 0) return;
      const prev = state.undoStack[state.undoStack.length - 1];
      const modified = !tilesEqualToOriginal(prev, state.originalTiles);
      if (state.workId) {
        saveTiles(state.workId, modified ? prev : null);
      }
      const validIds = new Set(prev.map((t) => t.id));
      set({
        tiles: prev,
        isModified: modified,
        selectedIds: state.selectedIds.filter((id) => validIds.has(id)),
        undoStack: state.undoStack.slice(0, -1),
        redoStack: [...state.redoStack, cloneTiles(state.tiles)],
      });
    },

    redo: () => {
      const state = get();
      if (state.redoStack.length === 0) return;
      const next = state.redoStack[state.redoStack.length - 1];
      const modified = !tilesEqualToOriginal(next, state.originalTiles);
      if (state.workId) {
        saveTiles(state.workId, modified ? next : null);
      }
      const validIds = new Set(next.map((t) => t.id));
      set({
        tiles: next,
        isModified: modified,
        selectedIds: state.selectedIds.filter((id) => validIds.has(id)),
        redoStack: state.redoStack.slice(0, -1),
        undoStack: [...state.undoStack, cloneTiles(state.tiles)],
      });
    },

    resetAllEdits: () => {
      const state = get();
      if (!state.isModified) return;
      commit(cloneTiles(state.originalTiles), []);
    },

    buildExportModel: (work) => {
      const state = get();
      const items: AtomicTileNode[] = state.tiles.map((t) => ({
        kind: 'tile',
        step: t.step,
        group: t.group,
        groupLabel: t.groupLabel,
        type: t.type,
        color: t.color,
        position: [round4(t.position[0]), round4(t.position[1]), round4(t.position[2])],
        rotationDeg: [
          round4(t.rotation[0] * RAD2DEG),
          round4(t.rotation[1] * RAD2DEG),
          round4(t.rotation[2] * RAD2DEG),
        ],
      }));
      return {
        ...work,
        items,
      };
    },
  };
});
