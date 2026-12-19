import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Expand,
  Layers,
  Pause,
  Play,
} from 'lucide-react';
import { BuildStepInfo } from '../types/tile';
import { useViewerStore } from '../store/useViewerStore';

interface StepPlayerProps {
  steps: BuildStepInfo[];
}

export const StepPlayer: React.FC<StepPlayerProps> = ({ steps }) => {
  const currentStep = useViewerStore((s) => s.currentStep);
  const maxStep = useViewerStore((s) => s.maxStep);
  const isPlaying = useViewerStore((s) => s.isPlaying);
  const explodeAmount = useViewerStore((s) => s.explodeAmount);
  const tiles = useViewerStore((s) => s.tiles);

  const setCurrentStep = useViewerStore((s) => s.setCurrentStep);
  const setIsPlaying = useViewerStore((s) => s.setIsPlaying);
  const setExplodeAmount = useViewerStore((s) => s.setExplodeAmount);

  // Collapsed compact pill by default so the 3D stage stays spacious and unobstructed!
  const [expanded, setExpanded] = useState(false);

  // Auto-play timer
  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      const s = useViewerStore.getState();
      if (s.currentStep >= s.maxStep) {
        s.setIsPlaying(false);
      } else {
        s.setCurrentStep(s.currentStep + 1);
      }
    }, 1900);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const handleTogglePlay = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!isPlaying && currentStep >= maxStep) {
      setCurrentStep(1);
      setIsPlaying(true);
    } else {
      setIsPlaying(!isPlaying);
    }
  };

  const stepInfo = steps.find((st) => st.step === currentStep);
  const visibleCount = tiles.filter((t) => t.step <= currentStep).length;

  // Compact Collapsed Pill State
  if (!expanded) {
    return (
      <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-wood-200/85 bg-cream-50/95 py-1.5 pl-3 pr-2 shadow-pill backdrop-blur-md transition hover:border-amber-300">
        <button
          onClick={() => setExpanded(true)}
          className="flex items-center gap-2 text-left"
          title="点击展开分步搭建与爆炸视图控制栏"
        >
          <Layers className="h-4 w-4 text-amber-500" />
          <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-xs font-extrabold text-amber-800">
            第 {currentStep}/{maxStep} 步
          </span>
          <span className="hidden text-xs font-bold text-wood-800 sm:inline">
            {stepInfo?.title ?? '搭建步骤'}
          </span>
          <span className="text-[11px] font-medium text-wood-500">{visibleCount} 片</span>
        </button>

        <div className="h-4 w-px bg-wood-200/70" />

        <button
          onClick={handleTogglePlay}
          className="flex h-7 items-center gap-1 rounded-full bg-gradient-to-r from-amber-400 to-orange-400 px-2.5 text-[11px] font-bold text-white shadow-sm transition hover:brightness-105"
          title={isPlaying ? '暂停演示' : '分步动画演示'}
        >
          {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          <span>{isPlaying ? '暂停' : '演示'}</span>
        </button>

        <button
          onClick={() => setExpanded(true)}
          className="flex h-7 items-center gap-0.5 rounded-full bg-white px-2.5 text-[11px] font-bold text-wood-700 ring-1 ring-wood-200/70 transition hover:bg-amber-50 hover:text-wood-800"
          title="展开步骤与分解控制"
        >
          <span>展开</span>
          <ChevronUp className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  // Expanded Floating Card State
  return (
    <div className="pointer-events-auto w-full max-w-2xl rounded-3xl border border-wood-200/80 bg-cream-50/95 px-4 py-3 shadow-soft backdrop-blur-md">
      {/* Step Header & Collapse Button */}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center rounded-full bg-amber-400/25 px-2.5 py-0.5 text-xs font-bold text-amber-800">
            第 {currentStep} / {maxStep} 步
          </span>
          <span className="text-sm font-bold text-wood-800">
            {stepInfo?.title ?? '完整作品展示'}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="text-xs font-medium text-wood-600">
            已摆放 <strong className="text-wood-800">{visibleCount}</strong> / {tiles.length} 片
          </span>
          <button
            onClick={() => setExpanded(false)}
            className="flex items-center gap-0.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-wood-600 ring-1 ring-wood-200/80 transition hover:bg-amber-50 hover:text-wood-800"
            title="收起底部搭建步骤栏"
          >
            <span>收起</span>
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {stepInfo?.tip && (
        <p className="mb-2.5 text-xs leading-relaxed text-wood-600">{stepInfo.tip}</p>
      )}

      {/* Controls Row */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Prev / Play / Next */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              setIsPlaying(false);
              setCurrentStep(currentStep - 1);
            }}
            disabled={currentStep <= 1}
            className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white text-wood-800 shadow-sm ring-1 ring-wood-200/70 transition hover:bg-amber-50 disabled:opacity-35"
            title="上一步"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <button
            onClick={handleTogglePlay}
            className="flex h-9 items-center gap-1.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 px-3.5 text-xs font-bold text-white shadow-sm transition hover:brightness-105"
            title={isPlaying ? '暂停播放' : '分步动画演示'}
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{isPlaying ? '暂停' : '演示搭建'}</span>
          </button>

          <button
            onClick={() => {
              setIsPlaying(false);
              setCurrentStep(currentStep + 1);
            }}
            disabled={currentStep >= maxStep}
            className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white text-wood-800 shadow-sm ring-1 ring-wood-200/70 transition hover:bg-amber-50 disabled:opacity-35"
            title="下一步"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Step Slider */}
        <div className="flex min-w-[120px] flex-1 items-center gap-2">
          <input
            type="range"
            min={1}
            max={maxStep}
            step={1}
            value={currentStep}
            onChange={(e) => {
              setIsPlaying(false);
              setCurrentStep(Number(e.target.value));
            }}
            className="h-2 w-full cursor-pointer accent-amber-500"
            aria-label="搭建步骤滑块"
          />
        </div>

        {/* Exploded View Slider */}
        <div className="flex items-center gap-2 rounded-2xl bg-white/90 px-3 py-1.5 ring-1 ring-wood-200/70">
          <button
            onClick={() => setExplodeAmount(explodeAmount > 0.1 ? 0 : 0.75)}
            className={`flex items-center gap-1 text-xs font-semibold transition ${
              explodeAmount > 0.05 ? 'text-amber-600' : 'text-wood-600 hover:text-wood-800'
            }`}
            title="切换爆炸分解视图"
          >
            <Expand className="h-3.5 w-3.5" />
            <span>分解</span>
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={explodeAmount}
            onChange={(e) => setExplodeAmount(Number(e.target.value))}
            className="h-1.5 w-16 cursor-pointer accent-amber-500"
            aria-label="爆炸视图程度"
          />
        </div>
      </div>
    </div>
  );
};
