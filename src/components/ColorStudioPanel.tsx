import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Brush,
  Check,
  Copy,
  Download,
  Hand,
  Layers,
  Magnet,
  MousePointerClick,
  Move,
  PaintBucket,
  Palette,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Save,
  Shuffle,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { COLOR_THEME_PRESETS, RECOMMENDED_SWATCHES } from '../engine/presets';
import { TILE_CATALOG, TILE_TYPE_ORDER, TileType, WorkModel } from '../types/tile';
import { GizmoMode, GridStep, RotStepDeg, useViewerStore } from '../store/useViewerStore';
import { TileIcon } from './TileIcon';

interface ColorStudioPanelProps {
  work: WorkModel;
  onClose: () => void;
}

export const ColorStudioPanel: React.FC<ColorStudioPanelProps> = ({ work, onClose }) => {
  const tiles = useViewerStore((s) => s.tiles);
  const isModified = useViewerStore((s) => s.isModified);
  const maxStep = useViewerStore((s) => s.maxStep);
  const interactionMode = useViewerStore((s) => s.interactionMode);
  const activeColor = useViewerStore((s) => s.activeColor);
  const selectedIds = useViewerStore((s) => s.selectedIds);
  const gridStep = useViewerStore((s) => s.gridStep);
  const rotStepDeg = useViewerStore((s) => s.rotStepDeg);
  const gizmoMode = useViewerStore((s) => s.gizmoMode);
  const magnetSnapEnabled = useViewerStore((s) => s.magnetSnapEnabled);
  const undoStack = useViewerStore((s) => s.undoStack);
  const redoStack = useViewerStore((s) => s.redoStack);

  const setInteractionMode = useViewerStore((s) => s.setInteractionMode);
  const setActiveColor = useViewerStore((s) => s.setActiveColor);
  const setGridStep = useViewerStore((s) => s.setGridStep);
  const setRotStepDeg = useViewerStore((s) => s.setRotStepDeg);
  const setGizmoMode = useViewerStore((s) => s.setGizmoMode);
  const setMagnetSnapEnabled = useViewerStore((s) => s.setMagnetSnapEnabled);
  const clearSelection = useViewerStore((s) => s.clearSelection);
  const selectSameColorAsSelected = useViewerStore((s) => s.selectSameColorAsSelected);
  const selectSameGroupAsSelected = useViewerStore((s) => s.selectSameGroupAsSelected);
  const selectSameHeightAsSelected = useViewerStore((s) => s.selectSameHeightAsSelected);

  const applyColorToSelected = useViewerStore((s) => s.applyColorToSelected);
  const replaceColor = useViewerStore((s) => s.replaceColor);
  const paintGroup = useViewerStore((s) => s.paintGroup);
  const applyThemePalette = useViewerStore((s) => s.applyThemePalette);
  const applyRandomRainbow = useViewerStore((s) => s.applyRandomRainbow);
  const resetColorsOnly = useViewerStore((s) => s.resetColorsOnly);

  const moveSelected = useViewerStore((s) => s.moveSelected);
  const rotateSelected = useViewerStore((s) => s.rotateSelected);
  const setSelectedYXZDeg = useViewerStore((s) => s.setSelectedYXZDeg);
  const snapSelectedToNeighbor = useViewerStore((s) => s.snapSelectedToNeighbor);
  const levelSelectedFlat = useViewerStore((s) => s.levelSelectedFlat);
  const setSelectedOrientation = useViewerStore((s) => s.setSelectedOrientation);
  const changeSelectedType = useViewerStore((s) => s.changeSelectedType);
  const changeSelectedStep = useViewerStore((s) => s.changeSelectedStep);
  const duplicateSelected = useViewerStore((s) => s.duplicateSelected);
  const addNewTile = useViewerStore((s) => s.addNewTile);
  const deleteSelected = useViewerStore((s) => s.deleteSelected);

  const undo = useViewerStore((s) => s.undo);
  const redo = useViewerStore((s) => s.redo);
  const resetAllEdits = useViewerStore((s) => s.resetAllEdits);
  const buildExportModel = useViewerStore((s) => s.buildExportModel);
  const saveEdits = useViewerStore((s) => s.saveEdits);
  const isSaving = useViewerStore((s) => s.isSaving);

  const [tab, setTab] = useState<'color' | 'position' | 'add' | 'themes'>('color');
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [tab]);
  const [hexDraft, setHexDraft] = useState(activeColor);
  const [newTileType, setNewTileType] = useState<TileType>('square');
  const [newTileOrient, setNewTileOrient] = useState<'flat' | 'wallX' | 'wallZ'>('flat');
  const [copiedJson, setCopiedJson] = useState(false);

  const selCount = selectedIds.length;

  const activeColorSummary = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of tiles) {
      const c = t.color.toUpperCase();
      map.set(c, (map.get(c) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [tiles]);

  const groupSummary = useMemo(() => {
    const map = new Map<string, { id: string; label: string; count: number; sampleColor: string }>();
    for (const t of tiles) {
      const existing = map.get(t.group);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(t.group, {
          id: t.group,
          label: t.groupLabel,
          count: 1,
          sampleColor: t.color,
        });
      }
    }
    return Array.from(map.values());
  }, [tiles]);

  const firstSelectedTile = useMemo(() => {
    if (selCount === 0) return null;
    return tiles.find((t) => t.id === selectedIds[0]) ?? null;
  }, [tiles, selectedIds, selCount]);

  const handlePickColor = (hex: string) => {
    const clean = hex.toUpperCase();
    setActiveColor(clean);
    setHexDraft(clean);
    // If tiles are currently multi-selected, immediately recolor all of them!
    if (selCount > 0) {
      applyColorToSelected(clean);
    } else if (interactionMode === 'view') {
      setInteractionMode('select');
    }
  };

  const handleHexInput = (val: string) => {
    setHexDraft(val);
    if (/^#[0-9A-Fa-f]{6}$/.test(val)) {
      const clean = val.toUpperCase();
      setActiveColor(clean);
      if (selCount > 0) {
        applyColorToSelected(clean);
      }
    }
  };

  const handleCopyJson = async () => {
    const exported = buildExportModel(work);
    const text = JSON.stringify(exported, null, 2);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 2200);
    } catch {
      handleDownloadJson();
    }
  };

  const handleDownloadJson = () => {
    const exported = buildExportModel(work);
    const blob = new Blob([JSON.stringify(exported, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${work.id}-model.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const stepOptions: { val: GridStep; label: string }[] = [
    { val: 1, label: '1 格' },
    { val: 0.5, label: '半格' },
    { val: 0.1, label: '精细' },
  ];

  const rotStepOptions: RotStepDeg[] = [90, 45, 30, 15, 5, 1];
  const gizmoOptions: { id: GizmoMode; label: string }[] = [
    { id: 'translate', label: '3D 移动箭头' },
    { id: 'rotate', label: '3D 旋转圆环' },
    { id: 'off', label: '隐藏手柄' },
  ];

  const RAD2DEG = 180 / Math.PI;
  const selYXZDeg = useMemo(() => {
    if (!firstSelectedTile) return { yaw: 0, pitch: 0, roll: 0 };
    const q = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(
        firstSelectedTile.rotation[0],
        firstSelectedTile.rotation[1],
        firstSelectedTile.rotation[2],
        'XYZ'
      )
    );
    const yxz = new THREE.Euler().setFromQuaternion(q, 'YXZ');
    return {
      yaw: Math.round(yxz.y * RAD2DEG * 10) / 10,
      pitch: Math.round(yxz.x * RAD2DEG * 10) / 10,
      roll: Math.round(yxz.z * RAD2DEG * 10) / 10,
    };
  }, [firstSelectedTile]);

  return (
    <div className="flex max-h-[calc(100vh-12.5rem)] w-[348px] max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-3xl border border-wood-200/80 bg-cream-50/95 shadow-soft backdrop-blur-md">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-wood-100 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-400 to-amber-400 text-white shadow-sm">
            <Palette className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-wood-800">换色与位置修正工坊</h3>
            <p className="text-[11px] text-wood-600">支持多选换色、移位、旋转与补缺</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="rounded-full p-1.5 text-wood-600 transition hover:bg-wood-100 hover:text-wood-800"
          title="收起工坊面板"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Undo / Redo / Save / Reset Bar */}
      <div className="flex items-center justify-between gap-1 border-b border-wood-100 bg-cream-100/70 px-3 py-2">
        <div className="flex items-center gap-0.5">
          <button
            onClick={undo}
            disabled={undoStack.length === 0}
            className="flex items-center gap-0.5 rounded-xl px-2 py-1 text-xs font-medium text-wood-800 transition hover:bg-white disabled:opacity-35"
            title="撤销 (Ctrl/Cmd+Z)"
          >
            <Undo2 className="h-3.5 w-3.5" />
            撤销
          </button>
          <button
            onClick={redo}
            disabled={redoStack.length === 0}
            className="flex items-center gap-0.5 rounded-xl px-2 py-1 text-xs font-medium text-wood-800 transition hover:bg-white disabled:opacity-35"
            title="重做"
          >
            <Redo2 className="h-3.5 w-3.5" />
            重做
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => saveEdits(work)}
            disabled={!isModified || isSaving}
            className="flex items-center gap-1 rounded-xl bg-emerald-500 px-2.5 py-1 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-600 disabled:bg-wood-200 disabled:text-wood-500"
            title="保存所有换色与位置修改到作品档案"
          >
            <Save className="h-3.5 w-3.5" />
            {isSaving ? '保存中...' : '保存'}
          </button>
          <button
            onClick={resetAllEdits}
            disabled={!isModified}
            className="flex items-center gap-1 rounded-xl bg-white px-2 py-1 text-xs font-semibold text-amber-700 shadow-sm ring-1 ring-wood-200/70 transition hover:bg-amber-50 disabled:opacity-40"
            title="放弃未保存修改，恢复原档案"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            还原
          </button>
        </div>
      </div>

      {/* Quick Interaction Mode Strip */}
      <div className="grid grid-cols-3 gap-1 border-b border-wood-100 bg-white/75 px-3 py-2">
        <button
          onClick={() => setInteractionMode('select')}
          className={`flex items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-bold transition ${
            interactionMode === 'select'
              ? 'bg-amber-400 text-white shadow-sm'
              : 'bg-cream-100 text-wood-700 hover:bg-amber-50'
          }`}
        >
          <MousePointerClick className="h-3.5 w-3.5" />
          多选编辑
        </button>
        <button
          onClick={() => setInteractionMode('paint_single')}
          className={`flex items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-bold transition ${
            interactionMode === 'paint_single'
              ? 'bg-pink-500 text-white shadow-sm'
              : 'bg-cream-100 text-wood-700 hover:bg-pink-50'
          }`}
        >
          <Brush className="h-3.5 w-3.5" />
          单片点涂
        </button>
        <button
          onClick={() => setInteractionMode('view')}
          className={`flex items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-bold transition ${
            interactionMode === 'view'
              ? 'bg-wood-800 text-white shadow-sm'
              : 'bg-cream-100 text-wood-700 hover:bg-wood-100'
          }`}
        >
          <Hand className="h-3.5 w-3.5" />
          纯观赏
        </button>
      </div>

      {/* Live Multi-Selection Bar */}
      <div className="border-b border-wood-100 bg-amber-50/75 px-3.5 py-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-amber-900">
            {selCount > 0 ? `已多选 ${selCount} 片磁力片` : '在 3D 场景中连续点击可多选磁力片'}
          </span>
          {selCount > 0 && (
            <button
              onClick={clearSelection}
              className="rounded-lg bg-white px-2 py-0.5 text-[11px] font-semibold text-wood-700 ring-1 ring-wood-200 hover:bg-amber-100"
            >
              清空已选
            </button>
          )}
        </div>
        {selCount > 0 && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            <button
              onClick={selectSameColorAsSelected}
              className="rounded-lg bg-white px-2 py-0.5 text-[11px] font-semibold text-wood-700 ring-1 ring-wood-200/80 hover:border-amber-400 hover:bg-amber-50"
            >
              + 选全部同色
            </button>
            <button
              onClick={selectSameGroupAsSelected}
              className="rounded-lg bg-white px-2 py-0.5 text-[11px] font-semibold text-wood-700 ring-1 ring-wood-200/80 hover:border-amber-400 hover:bg-amber-50"
            >
              + 选同模块
            </button>
            <button
              onClick={selectSameHeightAsSelected}
              className="rounded-lg bg-white px-2 py-0.5 text-[11px] font-semibold text-wood-700 ring-1 ring-wood-200/80 hover:border-amber-400 hover:bg-amber-50"
            >
              + 选同层
            </button>
          </div>
        )}
      </div>

      {/* 4 Feature Tabs */}
      <div className="grid grid-cols-4 gap-1 bg-cream-100/80 p-1.5">
        {[
          { id: 'color', label: '换色' },
          { id: 'position', label: '位置修正' },
          { id: 'add', label: '补添片' },
          { id: 'themes', label: '主题/导出' },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => {
              setTab(item.id as 'color' | 'position' | 'add' | 'themes');
              if ((item.id === 'position' || item.id === 'add') && interactionMode !== 'select') {
                setInteractionMode('select');
              }
            }}
            className={`rounded-xl py-1.5 text-xs font-bold transition ${
              tab === item.id
                ? 'bg-white text-wood-800 shadow-sm'
                : 'text-wood-600 hover:text-wood-800'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Scrollable Body */}
      <div ref={bodyRef} className="flex-1 overflow-y-auto px-4 py-3">
        {/* TAB 1: COLOR STUDIO (with Multi-Select support) */}
        {tab === 'color' && (
          <div className="space-y-4">
            {/* Free Arbitrary Color Picker */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-wood-800">
                  {selCount > 0 ? `点击颜色立即涂改已选 ${selCount} 片` : '任意调色盘'}
                </span>
                <div className="flex items-center gap-1.5">
                  <label className="relative flex cursor-pointer items-center gap-1 rounded-xl bg-white px-2 py-1 text-xs font-medium text-wood-800 ring-1 ring-wood-200 transition hover:ring-amber-400">
                    <span
                      className="h-3.5 w-3.5 rounded-full ring-1 ring-black/15"
                      style={{ backgroundColor: activeColor }}
                    />
                    <span>自由取色</span>
                    <input
                      type="color"
                      value={activeColor}
                      onChange={(e) => handlePickColor(e.target.value)}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                  </label>
                  <input
                    type="text"
                    value={hexDraft}
                    onChange={(e) => handleHexInput(e.target.value)}
                    maxLength={7}
                    className="w-[68px] rounded-xl bg-white px-1.5 py-1 font-mono text-xs uppercase text-wood-800 ring-1 ring-wood-200 focus:outline-none focus:ring-2 focus:ring-amber-400"
                    aria-label="HEX 颜色代码"
                  />
                </div>
              </div>

              <div className="grid grid-cols-8 gap-1.5">
                {RECOMMENDED_SWATCHES.map((sw) => {
                  const isActive = activeColor.toUpperCase() === sw.hex.toUpperCase();
                  return (
                    <button
                      key={sw.hex}
                      onClick={() => handlePickColor(sw.hex)}
                      title={sw.name}
                      className={`h-7 w-7 rounded-xl transition-transform hover:scale-110 ${
                        isActive
                          ? 'scale-110 ring-2 ring-wood-800 ring-offset-2 ring-offset-cream-50'
                          : 'ring-1 ring-black/10'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    />
                  );
                })}
                <label
                  title="打开全色域调色盘"
                  className="relative flex h-7 w-7 cursor-pointer items-center justify-center rounded-xl bg-[conic-gradient(#F472B6,#FACC15,#10B981,#0EA5E9,#8B5CF6,#F472B6)] ring-1 ring-black/10 transition-transform hover:scale-110"
                >
                  <span className="h-2.5 w-2.5 rounded-full bg-white/90" />
                  <input
                    type="color"
                    value={activeColor}
                    onChange={(e) => handlePickColor(e.target.value)}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  />
                </label>
              </div>

              {selCount > 0 && (
                <button
                  onClick={() => applyColorToSelected(activeColor)}
                  className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 to-amber-400 py-2 text-xs font-bold text-white shadow-sm transition hover:brightness-105"
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full ring-2 ring-white"
                    style={{ backgroundColor: activeColor }}
                  />
                  应用当前颜色到已选 {selCount} 片
                </button>
              )}
            </div>

            {/* Extra 1-click brush tools */}
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setInteractionMode('paint_sameColor')}
                className={`flex items-center gap-1.5 rounded-2xl border p-2.5 text-left text-xs font-semibold transition ${
                  interactionMode === 'paint_sameColor'
                    ? 'border-pink-400 bg-pink-50 text-pink-800'
                    : 'border-wood-100 bg-white text-wood-700 hover:border-wood-200'
                }`}
              >
                <PaintBucket className="h-4 w-4 shrink-0" />
                <div>
                  <div>同色全换笔</div>
                  <div className="text-[10px] font-normal opacity-75">点一片换全部同色</div>
                </div>
              </button>
              <button
                onClick={() => setInteractionMode('paint_group')}
                className={`flex items-center gap-1.5 rounded-2xl border p-2.5 text-left text-xs font-semibold transition ${
                  interactionMode === 'paint_group'
                    ? 'border-pink-400 bg-pink-50 text-pink-800'
                    : 'border-wood-100 bg-white text-wood-700 hover:border-wood-200'
                }`}
              >
                <Layers className="h-4 w-4 shrink-0" />
                <div>
                  <div>整模块画笔</div>
                  <div className="text-[10px] font-normal opacity-75">点一片换整个模块</div>
                </div>
              </button>
            </div>

            {/* Batch replace by existing color */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-bold text-wood-700">按已有颜色一键替换</span>
                <button
                  onClick={resetColorsOnly}
                  className="text-[11px] font-semibold text-amber-700 hover:underline"
                >
                  仅还原颜色
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeColorSummary.map(([hex, count]) => (
                  <button
                    key={hex}
                    onClick={() => replaceColor(hex, activeColor)}
                    className="flex items-center gap-1.5 rounded-full border border-wood-200/80 bg-white px-2.5 py-1 text-xs font-medium text-wood-800 transition hover:border-amber-400 hover:bg-amber-50"
                    title={`将全部 ${hex} 替换为 ${activeColor}`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full ring-1 ring-black/15"
                      style={{ backgroundColor: hex }}
                    />
                    <span>×{count}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Module list */}
            <div>
              <p className="mb-1.5 text-xs font-bold text-wood-700">按模块整块换色</p>
              <div className="space-y-1.5">
                {groupSummary.map((g) => (
                  <button
                    key={g.id}
                    onClick={() => paintGroup(g.id, activeColor)}
                    className="flex w-full items-center justify-between rounded-2xl border border-wood-100 bg-white px-3 py-1.5 text-left transition hover:border-amber-300 hover:bg-amber-50/50"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3.5 w-3.5 rounded-md ring-1 ring-black/15"
                        style={{ backgroundColor: g.sampleColor }}
                      />
                      <span className="text-xs font-semibold text-wood-800">{g.label}</span>
                    </div>
                    <span className="text-[11px] text-wood-500">{g.count} 片</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: POSITION & ROTATION CORRECTION (Single & Multi-Select!) */}
        {tab === 'position' && (
          <div className="space-y-3.5">
            {selCount === 0 ? (
              <div className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/60 p-4 text-center">
                <Move className="mx-auto mb-2 h-6 w-6 text-amber-500" />
                <p className="text-xs font-bold text-wood-800">请先在 3D 场景中点击选择磁力片</p>
                <p className="mt-1 text-[11px] leading-relaxed text-wood-600">
                  支持连续点击多选多块偏移的磁力片，选中后可用 3D 箭头直接拖拽，或用下方步进键精准对齐！
                </p>
              </div>
            ) : (
              <>
                {/* Magnetic Edge Snapping & Leveling Bar */}
                <div className="space-y-2 rounded-2xl border border-amber-200/90 bg-amber-50/75 p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1 text-[11px] font-extrabold text-amber-900">
                      <Magnet className="h-3.5 w-3.5 text-amber-600" />
                      磁力吸附与放平对齐
                    </span>
                    <button
                      onClick={() => setMagnetSnapEnabled(!magnetSnapEnabled)}
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                        magnetSnapEnabled
                          ? 'bg-emerald-500 text-white'
                          : 'bg-white text-wood-600 ring-1 ring-wood-200'
                      }`}
                    >
                      拖拽自动磁吸：{magnetSnapEnabled ? '开' : '关'}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      onClick={snapSelectedToNeighbor}
                      className="flex items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 py-1.5 text-[11px] font-bold text-white shadow-sm transition hover:brightness-105"
                      title="自动对齐到附近最近的一条同长度磁力片边缘，消除缝隙和倾角"
                    >
                      <Magnet className="h-3.5 w-3.5" />
                      磁吸贴合邻片
                    </button>
                    <button
                      onClick={levelSelectedFlat}
                      className="flex items-center justify-center gap-1 rounded-xl bg-white py-1.5 text-[11px] font-bold text-wood-800 shadow-sm ring-1 ring-wood-200 transition hover:bg-amber-100"
                      title="保持当前水平旋转角度，立即消除倾角并平贴到地面或底板上方"
                    >
                      📐 一键放平贴地
                    </button>
                  </div>
                </div>

                {/* 3D Interactive Gizmo Mode Switcher (Move Arrows vs Rotate Rings) */}
                <div className="grid grid-cols-3 gap-1 rounded-2xl bg-cream-100 p-1">
                  {gizmoOptions.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setGizmoMode(opt.id)}
                      className={`rounded-xl py-1.5 text-[11px] font-bold transition ${
                        gizmoMode === opt.id
                          ? 'bg-amber-400 text-white shadow-sm'
                          : 'text-wood-600 hover:bg-white hover:text-wood-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* Move Step Increment */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-wood-700">移动步长</span>
                  <div className="flex items-center gap-1 rounded-xl bg-cream-100 p-1">
                    {stepOptions.map((opt) => (
                      <button
                        key={opt.val}
                        onClick={() => setGridStep(opt.val)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                          gridStep === opt.val
                            ? 'bg-white text-wood-800 shadow-sm'
                            : 'text-wood-600 hover:text-wood-800'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Directional Nudge Pad (Color-coded to match 3D Axes Compass: Red=X, Green=Y, Blue=Z) */}
                <div className="grid grid-cols-12 gap-2 rounded-2xl border border-wood-100 bg-white p-3">
                  {/* Horizontal X/Z cross */}
                  <div className="col-span-7 grid grid-cols-3 gap-1">
                    <div />
                    <button
                      onClick={() => moveSelected(0, 0, -gridStep)}
                      className="flex flex-col items-center justify-center rounded-xl bg-blue-50 py-1.5 text-blue-700 transition hover:bg-blue-100"
                      title="沿蓝轴向后移动 (-Z)"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                      <span className="text-[10px] font-bold">-Z</span>
                    </button>
                    <div />

                    <button
                      onClick={() => moveSelected(-gridStep, 0, 0)}
                      className="flex flex-col items-center justify-center rounded-xl bg-red-50 py-1.5 text-red-700 transition hover:bg-red-100"
                      title="沿红轴向左移动 (-X)"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span className="text-[10px] font-bold">-X</span>
                    </button>
                    <div className="flex flex-col items-center justify-center text-[9px] font-bold leading-tight text-wood-500">
                      <span className="text-red-500">红X</span>
                      <span className="text-blue-500">蓝Z</span>
                    </div>
                    <button
                      onClick={() => moveSelected(gridStep, 0, 0)}
                      className="flex flex-col items-center justify-center rounded-xl bg-red-50 py-1.5 text-red-700 transition hover:bg-red-100"
                      title="沿红轴向右移动 (+X)"
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                      <span className="text-[10px] font-bold">+X</span>
                    </button>

                    <div />
                    <button
                      onClick={() => moveSelected(0, 0, gridStep)}
                      className="flex flex-col items-center justify-center rounded-xl bg-blue-50 py-1.5 text-blue-700 transition hover:bg-blue-100"
                      title="沿蓝轴向前移动 (+Z)"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                      <span className="text-[10px] font-bold">+Z</span>
                    </button>
                    <div />
                  </div>

                  {/* Vertical Y (Green) */}
                  <div className="col-span-5 flex flex-col justify-center gap-1.5 border-l border-wood-100 pl-2">
                    <button
                      onClick={() => moveSelected(0, gridStep, 0)}
                      className="flex items-center justify-center gap-1 rounded-xl bg-emerald-50 py-2 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100"
                      title="沿绿轴向上移动 (+Y)"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                      上移 +Y
                    </button>
                    <button
                      onClick={() => moveSelected(0, -gridStep, 0)}
                      className="flex items-center justify-center gap-1 rounded-xl bg-emerald-50 py-2 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100"
                      title="沿绿轴向下移动 (-Y)"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                      下移 -Y
                    </button>
                  </div>
                </div>

                {/* Flexible Arbitrary-Angle Rotation & Quick Orientation */}
                <div className="space-y-2.5 rounded-2xl border border-wood-100 bg-white p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-wood-700">自由角度旋转</span>
                    <span className="text-[10px] text-wood-500">支持 1° 精调与 3D 圆环拖拽</span>
                  </div>

                  {/* Rotation Step Selector */}
                  <div className="grid grid-cols-6 gap-1 rounded-xl bg-cream-100 p-1">
                    {rotStepOptions.map((deg) => (
                      <button
                        key={deg}
                        onClick={() => setRotStepDeg(deg)}
                        className={`rounded-lg py-1 text-[11px] font-bold transition ${
                          rotStepDeg === deg
                            ? 'bg-white text-amber-700 shadow-sm'
                            : 'text-wood-600 hover:text-wood-800'
                        }`}
                      >
                        {deg}°
                      </button>
                    ))}
                  </div>

                  {/* Bidirectional -/+ Rotation & Gimbal-Free YXZ Sliders */}
                  <div className="space-y-1.5">
                    {[
                      {
                        axis: 'y' as const,
                        yxzKey: 'yaw' as const,
                        label: '水平旋转 (不倾斜)',
                        val: selYXZDeg.yaw,
                      },
                      {
                        axis: 'x' as const,
                        yxzKey: 'pitch' as const,
                        label: '前后倾斜 (仰俯)',
                        val: selYXZDeg.pitch,
                      },
                      {
                        axis: 'z' as const,
                        yxzKey: 'roll' as const,
                        label: '左右侧翻 (滚转)',
                        val: selYXZDeg.roll,
                      },
                    ].map((row) => (
                      <div key={row.axis} className="space-y-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-[11px] font-semibold text-wood-700">
                            {row.label}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => rotateSelected(row.axis, -rotStepDeg)}
                              className="flex items-center gap-0.5 rounded-lg bg-cream-100 px-2 py-1 text-[11px] font-bold text-wood-800 transition hover:bg-amber-100"
                              title={`逆时针旋转 ${rotStepDeg}°`}
                            >
                              <RotateCcw className="h-3 w-3" />−{rotStepDeg}°
                            </button>
                            <input
                              type="number"
                              step={0.5}
                              value={row.val}
                              onChange={(e) => {
                                const parsed = parseFloat(e.target.value);
                                if (!Number.isNaN(parsed)) {
                                  setSelectedYXZDeg(row.yxzKey, parsed);
                                }
                              }}
                              className="w-14 rounded-lg border border-wood-200 bg-cream-50 px-1.5 py-0.5 text-center font-mono text-[11px] font-bold text-wood-800 focus:border-amber-400 focus:outline-none"
                              aria-label={`${row.label}精确角度`}
                            />
                            <button
                              onClick={() => rotateSelected(row.axis, rotStepDeg)}
                              className="flex items-center gap-0.5 rounded-lg bg-cream-100 px-2 py-1 text-[11px] font-bold text-wood-800 transition hover:bg-amber-100"
                              title={`顺时针旋转 ${rotStepDeg}°`}
                            >
                              +{rotStepDeg}°<RotateCw className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                        <input
                          type="range"
                          min={-180}
                          max={180}
                          step={0.5}
                          value={Math.max(-180, Math.min(180, row.val))}
                          onChange={(e) =>
                            setSelectedYXZDeg(row.yxzKey, parseFloat(e.target.value))
                          }
                          className="h-1.5 w-full cursor-pointer accent-amber-500"
                          aria-label={`${row.label}滑动条`}
                        />
                      </div>
                    ))}
                  </div>

                  {/* Quick Orientation Snap Buttons */}
                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    <button
                      onClick={() => setSelectedOrientation('flat')}
                      className="rounded-xl bg-cream-100 py-1.5 text-[11px] font-bold text-wood-800 hover:bg-amber-100"
                    >
                      平放地板
                    </button>
                    <button
                      onClick={() => setSelectedOrientation('wallX')}
                      className="rounded-xl bg-cream-100 py-1.5 text-[11px] font-bold text-wood-800 hover:bg-amber-100"
                    >
                      X 竖墙
                    </button>
                    <button
                      onClick={() => setSelectedOrientation('wallZ')}
                      className="rounded-xl bg-cream-100 py-1.5 text-[11px] font-bold text-wood-800 hover:bg-amber-100"
                    >
                      Z 竖墙
                    </button>
                  </div>
                </div>

                {/* Duplicate to fill blank gap + Delete */}
                <div className="space-y-2 rounded-2xl border border-wood-100 bg-white p-3">
                  <div className="text-[11px] font-bold text-wood-700">快速复制补缺（沿方向复制 1 格）</div>
                  <div className="grid grid-cols-5 gap-1">
                    {[
                      { label: '-X', d: [-1, 0, 0] as [number, number, number] },
                      { label: '+X', d: [1, 0, 0] as [number, number, number] },
                      { label: '-Z', d: [0, 0, -1] as [number, number, number] },
                      { label: '+Z', d: [0, 0, 1] as [number, number, number] },
                      { label: '+Y', d: [0, 1, 0] as [number, number, number] },
                    ].map((btn) => (
                      <button
                        key={btn.label}
                        onClick={() => duplicateSelected(btn.d)}
                        className="rounded-xl bg-emerald-50 py-1.5 text-[11px] font-bold text-emerald-700 transition hover:bg-emerald-100"
                      >
                        复制{btn.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Change shape & step & delete */}
                <div className="space-y-2 rounded-2xl border border-wood-100 bg-white p-3">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] font-bold text-wood-700">修改片型</label>
                    <select
                      value={firstSelectedTile?.type ?? 'square'}
                      onChange={(e) => changeSelectedType(e.target.value as TileType)}
                      className="rounded-xl border border-wood-200 bg-cream-50 px-2 py-1 text-xs font-semibold text-wood-800"
                    >
                      {TILE_TYPE_ORDER.map((t) => (
                        <option key={t} value={t}>
                          {TILE_CATALOG[t].name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] font-bold text-wood-700">所属搭建步骤</label>
                    <select
                      value={firstSelectedTile?.step ?? 1}
                      onChange={(e) => changeSelectedStep(Number(e.target.value))}
                      className="rounded-xl border border-wood-200 bg-cream-50 px-2 py-1 text-xs font-semibold text-wood-800"
                    >
                      {Array.from({ length: maxStep }, (_, i) => i + 1).map((st) => (
                        <option key={st} value={st}>
                          第 {st} 步
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    onClick={deleteSelected}
                    className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-xl bg-rose-50 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    删除已选 {selCount} 片磁力片
                  </button>
                </div>

                <p className="text-center text-[10px] text-wood-500">
                  键盘快捷键：方向键移动 X/Z · Q/E 升降 · R 旋转 · Delete 删除
                </p>
              </>
            )}
          </div>
        )}

        {/* TAB 3: ADD MISSING TILE */}
        {tab === 'add' && (
          <div className="space-y-3.5">
            <p className="text-xs leading-relaxed text-wood-600">
              如果识别漏掉了一块磁力片，选好形状、摆放方向和颜色后点击添加，新磁力片会自动选中，直接拖到空位即可！
            </p>

            {/* Orientation */}
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: 'flat', label: '平放地板' },
                { id: 'wallX', label: 'X 竖墙' },
                { id: 'wallZ', label: 'Z 竖墙' },
              ].map((o) => (
                <button
                  key={o.id}
                  onClick={() => setNewTileOrient(o.id as 'flat' | 'wallX' | 'wallZ')}
                  className={`rounded-xl py-1.5 text-xs font-bold transition ${
                    newTileOrient === o.id
                      ? 'bg-amber-400 text-white shadow-sm'
                      : 'bg-white text-wood-700 ring-1 ring-wood-200'
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>

            {/* 10 Shapes */}
            <div className="grid grid-cols-2 gap-2">
              {TILE_TYPE_ORDER.map((type) => {
                const active = newTileType === type;
                return (
                  <button
                    key={type}
                    onClick={() => setNewTileType(type)}
                    className={`flex items-center gap-2 rounded-2xl border p-2 text-left transition ${
                      active
                        ? 'border-amber-400 bg-amber-50 shadow-sm'
                        : 'border-wood-100 bg-white hover:border-wood-200'
                    }`}
                  >
                    <TileIcon type={type} color={activeColor} size={30} />
                    <span className="truncate text-xs font-bold text-wood-800">
                      {TILE_CATALOG[type].shortName}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => {
                addNewTile({
                  type: newTileType,
                  orientation: newTileOrient,
                  color: activeColor,
                });
                setTab('position');
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 py-2.5 text-xs font-bold text-white shadow-sm transition hover:brightness-105"
            >
              <Plus className="h-4 w-4" />
              添加「{TILE_CATALOG[newTileType].shortName}」并进入位置微调
            </button>
          </div>
        )}

        {/* TAB 4: THEMES & PERMANENT EXPORT */}
        {tab === 'themes' && (
          <div className="space-y-4">
            {/* Export Edited Model JSON for Permanent Archiving */}
            <div className="rounded-2xl border border-amber-200 bg-amber-50/75 p-3">
              <div className="mb-1 text-xs font-extrabold text-wood-800">
                💾 永久保存修正结果到作品库
              </div>
              <p className="mb-2.5 text-[11px] leading-relaxed text-wood-600">
                你的换色和位置修正已自动暂存在本机浏览器。如需永久同步到 GitHub 博物馆，导出下方 JSON 覆盖{' '}
                <code className="rounded bg-white px-1 font-mono text-[10px]">
                  works/{work.id}/model.json
                </code>{' '}
                或直接发给 OpenCode 即可！
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={handleCopyJson}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-white py-2 text-xs font-bold text-wood-800 shadow-sm ring-1 ring-wood-200 transition hover:bg-amber-100"
                >
                  {copiedJson ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      已复制 JSON
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      复制 JSON
                    </>
                  )}
                </button>
                <button
                  onClick={handleDownloadJson}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-wood-800 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-wood-600"
                >
                  <Download className="h-3.5 w-3.5" />
                  下载 model.json
                </button>
              </div>
            </div>

            {/* Inspiration Color Themes */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-wood-700">一键灵感配色主题</div>
              {COLOR_THEME_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => applyThemePalette(preset.palette)}
                  className="flex w-full items-center justify-between rounded-2xl border border-wood-100 bg-white p-2.5 text-left transition hover:border-amber-300 hover:bg-amber-50/50"
                >
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-wood-800">
                      <span>{preset.emoji}</span>
                      <span>{preset.name}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-wood-600">{preset.description}</p>
                  </div>
                  <div className="flex -space-x-1">
                    {preset.palette.slice(0, 5).map((hex) => (
                      <span
                        key={hex}
                        className="h-5 w-5 rounded-full ring-2 ring-white"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </button>
              ))}

              <button
                onClick={applyRandomRainbow}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 via-amber-400 to-sky-500 px-3 py-2.5 text-xs font-bold text-white shadow-sm transition hover:brightness-105"
              >
                <Shuffle className="h-4 w-4" />
                <span>随机打乱成惊喜彩虹！</span>
                <Sparkles className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
