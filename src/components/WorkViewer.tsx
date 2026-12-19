import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  ClipboardList,
  Compass,
  Image as ImageIcon,
  Moon,
  Palette,
  RefreshCw,
  Save,
  Shapes,
  Sun,
  Trees,
  X,
} from 'lucide-react';
import { WorkModel } from '../types/tile';
import { compileWorkModel } from '../engine/compiler';
import { STAGE_THEMES, StageTheme } from '../engine/presets';
import { CameraPreset, useViewerStore } from '../store/useViewerStore';
import { Stage3D } from './Stage3D';
import { ColorStudioPanel } from './ColorStudioPanel';
import { StepPlayer } from './StepPlayer';
import { PartsListModal } from './PartsListModal';

interface WorkViewerProps {
  work: WorkModel;
  onBack: () => void;
  onOpenKit: () => void;
}

export const WorkViewer: React.FC<WorkViewerProps> = ({ work, onBack, onOpenKit }) => {
  const initWork = useViewerStore((s) => s.initWork);
  const stageTheme = useViewerStore((s) => s.stageTheme);
  const setStageTheme = useViewerStore((s) => s.setStageTheme);
  const autoRotate = useViewerStore((s) => s.autoRotate);
  const setAutoRotate = useViewerStore((s) => s.setAutoRotate);
  const triggerCameraPreset = useViewerStore((s) => s.triggerCameraPreset);
  const interactionMode = useViewerStore((s) => s.interactionMode);
  const setInteractionMode = useViewerStore((s) => s.setInteractionMode);
  const activeColor = useViewerStore((s) => s.activeColor);
  const selectedIds = useViewerStore((s) => s.selectedIds);
  const isModified = useViewerStore((s) => s.isModified);
  const isSaving = useViewerStore((s) => s.isSaving);
  const saveNotice = useViewerStore((s) => s.saveNotice);
  const saveEdits = useViewerStore((s) => s.saveEdits);
  const clearSaveNotice = useViewerStore((s) => s.clearSaveNotice);

  const [showStudio, setShowStudio] = useState(false);
  const [showPartsModal, setShowPartsModal] = useState(false);
  const [showPhotoCard, setShowPhotoCard] = useState(true);
  const [photoExpanded, setPhotoExpanded] = useState(false);

  // Auto-dismiss save notice toast after 3.2s
  useEffect(() => {
    if (!saveNotice) return;
    const t = window.setTimeout(() => clearSaveNotice(), 3200);
    return () => window.clearTimeout(t);
  }, [saveNotice, clearSaveNotice]);

  useEffect(() => {
    const compiled = compileWorkModel(work);
    const maxStep = Math.max(
      1,
      work.steps.reduce((m, s) => Math.max(m, s.step), 1),
      compiled.reduce((m, t) => Math.max(m, t.step), 1)
    );
    initWork(work.id, compiled, maxStep);
  }, [work, initWork]);

  // Keyboard shortcuts for effortless multi-select nudging, rotating, deleting, and undo/redo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }

      const st = useViewerStore.getState();

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          st.redo();
        } else {
          st.undo();
        }
        return;
      }

      if (e.key === 'Escape' && st.selectedIds.length > 0) {
        st.clearSelection();
        return;
      }

      if (st.selectedIds.length === 0) return;
      const step = st.gridStep;

      switch (e.key) {
        case 'ArrowLeft':
          e.preventDefault();
          st.moveSelected(-step, 0, 0);
          break;
        case 'ArrowRight':
          e.preventDefault();
          st.moveSelected(step, 0, 0);
          break;
        case 'ArrowUp':
          e.preventDefault();
          st.moveSelected(0, 0, -step);
          break;
        case 'ArrowDown':
          e.preventDefault();
          st.moveSelected(0, 0, step);
          break;
        case 'q':
        case 'Q':
          e.preventDefault();
          st.moveSelected(0, -step, 0);
          break;
        case 'e':
        case 'E':
          e.preventDefault();
          st.moveSelected(0, step, 0);
          break;
        case 'r':
        case 'R':
          e.preventDefault();
          st.rotateSelected('y', e.shiftKey ? -st.rotStepDeg : st.rotStepDeg);
          break;
        case 'Delete':
        case 'Backspace':
          e.preventDefault();
          st.deleteSelected();
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleToggleStudio = () => {
    setShowStudio((prev) => {
      const next = !prev;
      if (next && interactionMode === 'view') {
        setInteractionMode('select');
      }
      return next;
    });
  };

  const baseUrl = import.meta.env.BASE_URL;
  const photoUrl = work.photo ? `${baseUrl}data/works/${work.id}/${work.photo}` : null;
  const isDark = STAGE_THEMES[stageTheme].isDark;

  const cameraButtons: { id: CameraPreset; label: string }[] = [
    { id: 'default', label: '实拍角' },
    { id: 'iso', label: '另一侧' },
    { id: 'front', label: '正视' },
    { id: 'side', label: '侧视' },
    { id: 'top', label: '俯视' },
  ];

  const themeCycle: { id: StageTheme; icon: React.ReactNode; label: string }[] = [
    { id: 'warm', icon: <Sun className="h-3.5 w-3.5" />, label: '奶油' },
    { id: 'wood', icon: <Trees className="h-3.5 w-3.5" />, label: '柔木' },
    { id: 'night', icon: <Moon className="h-3.5 w-3.5" />, label: '夜灯' },
  ];

  return (
    <div className="relative h-screen w-screen overflow-hidden">
      {/* Fullscreen Interactive 3D Stage */}
      <Stage3D work={work} />

      {/* Top Floating Header */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-2 p-3 sm:p-4">
        {/* Back + Title Pill */}
        <div className="pointer-events-auto flex items-center gap-2 rounded-3xl border border-wood-200/80 bg-cream-50/95 py-1.5 pl-2 pr-4 shadow-pill backdrop-blur-md">
          <button
            onClick={onBack}
            className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white text-wood-800 shadow-sm ring-1 ring-wood-200/70 transition hover:bg-amber-50"
            title="返回博物馆大厅"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-sm font-extrabold text-wood-800 sm:text-base">{work.title}</h1>
              <span className="rounded-full bg-amber-400/90 px-2 py-0.5 text-[10px] font-extrabold text-white">
                {work.ageLabel}
              </span>
            </div>
            <p className="hidden text-[11px] text-wood-600 sm:block">
              {work.date} · {work.subtitle ?? '3D 磁力片建档作品'}
            </p>
          </div>
        </div>

        {/* Right Action Pills */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Stage lighting theme switcher */}
          <div className="flex items-center gap-0.5 rounded-2xl border border-wood-200/80 bg-cream-50/95 p-1 shadow-pill backdrop-blur-md">
            {themeCycle.map((t) => (
              <button
                key={t.id}
                onClick={() => setStageTheme(t.id)}
                className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                  stageTheme === t.id
                    ? 'bg-wood-800 text-cream-50 shadow-sm'
                    : 'text-wood-600 hover:bg-white hover:text-wood-800'
                }`}
                title={`切换${t.label}展台`}
              >
                {t.icon}
                <span className="hidden md:inline">{t.label}</span>
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowPartsModal(true)}
            className="flex items-center gap-1.5 rounded-2xl border border-wood-200/80 bg-cream-50/95 px-3.5 py-2 text-xs font-bold text-wood-800 shadow-pill backdrop-blur-md transition hover:bg-amber-50"
          >
            <ClipboardList className="h-4 w-4 text-amber-600" />
            <span>零件清单</span>
          </button>

          {isModified && (
            <button
              onClick={() => saveEdits(work)}
              disabled={isSaving}
              className="flex items-center gap-1.5 rounded-2xl border border-emerald-400 bg-emerald-500 px-3.5 py-2 text-xs font-bold text-white shadow-pill transition hover:bg-emerald-600 disabled:opacity-60"
              title="将当前的换色与位置修正保存下来"
            >
              <Save className="h-4 w-4" />
              <span>{isSaving ? '保存中...' : '保存修改'}</span>
            </button>
          )}

          <button
            onClick={handleToggleStudio}
            className={`flex items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-bold shadow-pill backdrop-blur-md transition ${
              showStudio || interactionMode !== 'view'
                ? 'border-pink-400 bg-gradient-to-r from-pink-500 to-amber-400 text-white'
                : 'border-wood-200/80 bg-cream-50/95 text-wood-800 hover:bg-amber-50'
            }`}
          >
            <Palette className="h-4 w-4" />
            <span>换色与修正</span>
            {selectedIds.length > 0 ? (
              <span className="rounded-full bg-white/25 px-1.5 py-0.5 text-[10px]">
                已选{selectedIds.length}
              </span>
            ) : isModified ? (
              <span className="rounded-full bg-amber-400/30 px-1.5 py-0.5 text-[10px]">已修改</span>
            ) : null}
          </button>

          {photoUrl && (
            <button
              onClick={() => setShowPhotoCard((v) => !v)}
              className={`flex items-center gap-1.5 rounded-2xl border px-3 py-2 text-xs font-bold shadow-pill backdrop-blur-md transition ${
                showPhotoCard
                  ? 'border-amber-400 bg-amber-50/95 text-amber-800'
                  : 'border-wood-200/80 bg-cream-50/95 text-wood-800 hover:bg-amber-50'
              }`}
              title="显示或隐藏实拍对照图"
            >
              <ImageIcon className="h-4 w-4" />
              <span className="hidden sm:inline">原图</span>
            </button>
          )}

          <button
            onClick={onOpenKit}
            className="hidden items-center gap-1.5 rounded-2xl border border-wood-200/80 bg-cream-50/95 px-3 py-2 text-xs font-bold text-wood-800 shadow-pill backdrop-blur-md transition hover:bg-amber-50 lg:flex"
            title="查看 10 种专属磁力片图鉴"
          >
            <Shapes className="h-4 w-4 text-amber-500" />
            <span>片型库</span>
          </button>
        </div>
      </div>

      {/* Save Confirmation Toast */}
      {saveNotice && (
        <div className="pointer-events-none fixed left-1/2 top-20 z-40 -translate-x-1/2">
          <div className="flex items-center gap-2 rounded-full border border-emerald-300 bg-emerald-50/95 px-4 py-2 text-xs font-bold text-emerald-800 shadow-soft backdrop-blur-md">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>{saveNotice}</span>
          </div>
        </div>
      )}

      {/* Left Floating Camera Viewpoint Bar */}
      <div className="pointer-events-auto fixed left-3 top-1/2 z-20 hidden -translate-y-1/2 flex-col gap-1.5 rounded-3xl border border-wood-200/80 bg-cream-50/95 p-1.5 shadow-pill backdrop-blur-md sm:flex">
        <div className="flex items-center justify-center py-1 text-[10px] font-bold text-wood-500">
          <Compass className="h-3.5 w-3.5" />
        </div>
        {cameraButtons.map((btn) => (
          <button
            key={btn.id}
            onClick={() => triggerCameraPreset(btn.id)}
            className="rounded-2xl px-2.5 py-1.5 text-[11px] font-bold text-wood-700 transition hover:bg-white hover:text-amber-600"
          >
            {btn.label}
          </button>
        ))}
        <div className="my-0.5 h-px bg-wood-200/60" />
        <button
          onClick={() => setAutoRotate(!autoRotate)}
          className={`flex flex-col items-center rounded-2xl px-2 py-1.5 text-[10px] font-bold transition ${
            autoRotate
              ? 'bg-amber-400 text-white shadow-sm'
              : 'text-wood-600 hover:bg-white hover:text-wood-800'
          }`}
          title="开启或停止自动旋转展示"
        >
          <RefreshCw className={`mb-0.5 h-3.5 w-3.5 ${autoRotate ? 'animate-spin' : ''}`} />
          <span>转台</span>
        </button>
      </div>

      {/* Mobile Compact Viewpoint Pills */}
      <div className="pointer-events-auto fixed left-3 top-[4.5rem] z-10 flex items-center gap-1 rounded-2xl border border-wood-200/80 bg-cream-50/95 p-1 shadow-sm backdrop-blur-md sm:hidden">
        <Camera className="ml-1 h-3.5 w-3.5 text-wood-500" />
        {cameraButtons.slice(0, 4).map((btn) => (
          <button
            key={btn.id}
            onClick={() => triggerCameraPreset(btn.id)}
            className="rounded-xl px-2 py-1 text-[11px] font-bold text-wood-700 hover:bg-white"
          >
            {btn.label}
          </button>
        ))}
        <button
          onClick={() => triggerCameraPreset('top')}
          className="rounded-xl px-2 py-1 text-[11px] font-bold text-wood-700 hover:bg-white"
        >
          俯视
        </button>
      </div>

      {/* Right Floating Multi-Select Color & Position Correction Studio */}
      {showStudio && (
        <div className="pointer-events-auto fixed right-3 top-20 z-30 sm:right-4 sm:top-[4.5rem]">
          <ColorStudioPanel work={work} onClose={() => setShowStudio(false)} />
        </div>
      )}

      {/* Floating Original Photo Comparison Thumbnail */}
      {photoUrl && showPhotoCard && !showStudio && (
        <div className="pointer-events-auto fixed right-3 top-[5.5rem] z-20 hidden w-40 overflow-hidden rounded-3xl border-2 border-white/95 bg-white shadow-soft sm:block md:right-4 md:top-[4.75rem] md:w-44">
          <div className="relative">
            <img
              src={photoUrl}
              alt={`${work.title} 实拍原图`}
              onClick={() => setPhotoExpanded(true)}
              className="aspect-[4/3] w-full cursor-zoom-in object-cover transition hover:brightness-105"
            />
            <button
              onClick={() => setShowPhotoCard(false)}
              className="absolute right-1.5 top-1.5 rounded-full bg-wood-800/65 p-1 text-white backdrop-blur-sm transition hover:bg-wood-800"
              title="隐藏原图"
            >
              <X className="h-3 w-3" />
            </button>
            <div className="pointer-events-none absolute bottom-1.5 left-2 rounded-full bg-wood-800/70 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
              实拍原图 · 点此放大
            </div>
          </div>
        </div>
      )}

      {/* Bottom Floating Stack: Mode Status Pill + Collapsible StepPlayer (zero overlap!) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-3 z-20 flex flex-col items-center gap-2 px-3 sm:bottom-4 sm:px-4">
        {interactionMode !== 'view' && !showStudio && (
          <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-amber-300 bg-white/95 px-3.5 py-1.5 text-xs font-bold text-wood-800 shadow-pill backdrop-blur-md">
            <span
              className="h-3.5 w-3.5 rounded-full ring-1 ring-black/15"
              style={{ backgroundColor: activeColor }}
            />
            <span>
              {interactionMode === 'select' &&
                (selectedIds.length > 0
                  ? `多选编辑中（已选 ${selectedIds.length} 片）· 点右上角「换色与修正」调色或移位`
                  : '多选编辑模式 · 连续点击多块磁力片进行批量换色或微调位置')}
              {interactionMode === 'paint_single' && '单片点涂中 · 点击任意磁力片立即上色'}
              {interactionMode === 'paint_sameColor' && '同色全换中 · 点击某片替换全部同色'}
              {interactionMode === 'paint_group' && '整模块换色中 · 点击某片替换整个模块'}
            </span>
          </div>
        )}
        <StepPlayer steps={work.steps} />
      </div>

      {/* Subtle interaction hint */}
      <div
        className={`pointer-events-none fixed bottom-4 right-4 z-10 hidden text-[11px] font-medium xl:block ${
          isDark ? 'text-slate-400' : 'text-wood-500'
        }`}
      >
        拖动旋转 · 滚轮/双指缩放 · 右键平移
      </div>

      {/* Modals */}
      {showPartsModal && <PartsListModal work={work} onClose={() => setShowPartsModal(false)} />}

      {photoExpanded && photoUrl && (
        <div
          onClick={() => setPhotoExpanded(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-3xl bg-white p-2 shadow-2xl"
          >
            <img
              src={photoUrl}
              alt={work.title}
              className="max-h-[82vh] w-auto rounded-2xl object-contain"
            />
            <div className="mt-2 flex items-center justify-between px-3 pb-1">
              <div className="text-xs font-bold text-wood-800">
                {work.title} · 实拍原图（{work.date}）
              </div>
              <button
                onClick={() => setPhotoExpanded(false)}
                className="rounded-full bg-cream-100 px-3 py-1 text-xs font-bold text-wood-800 hover:bg-amber-100"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
