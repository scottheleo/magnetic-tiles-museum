import React, { useMemo, useState } from 'react';
import { Printer, X, Layers, Palette } from 'lucide-react';
import { TILE_CATALOG, TILE_TYPE_ORDER, TileType, WorkModel } from '../types/tile';
import { useViewerStore } from '../store/useViewerStore';
import { TileIcon } from './TileIcon';

interface PartsListModalProps {
  work: WorkModel;
  onClose: () => void;
}

export const PartsListModal: React.FC<PartsListModalProps> = ({ work, onClose }) => {
  const tiles = useViewerStore((s) => s.tiles);
  const currentStep = useViewerStore((s) => s.currentStep);
  const maxStep = useViewerStore((s) => s.maxStep);

  const [groupByColor, setGroupByColor] = useState(true);
  const [scope, setScope] = useState<'all' | 'step'>('all');

  const filteredTiles = useMemo(() => {
    return scope === 'all' ? tiles : tiles.filter((t) => t.step === currentStep);
  }, [tiles, scope, currentStep]);

  const shapeOnlyList = useMemo(() => {
    const map = new Map<TileType, number>();
    for (const t of filteredTiles) {
      map.set(t.type, (map.get(t.type) ?? 0) + 1);
    }
    return TILE_TYPE_ORDER.filter((type) => map.has(type)).map((type) => ({
      type,
      count: map.get(type)!,
    }));
  }, [filteredTiles]);

  const shapeAndColorList = useMemo(() => {
    const map = new Map<string, { type: TileType; color: string; count: number }>();
    for (const t of filteredTiles) {
      const color = t.color.toUpperCase();
      const key = `${t.type}__${color}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, { type: t.type, color, count: 1 });
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      const orderDiff = TILE_TYPE_ORDER.indexOf(a.type) - TILE_TYPE_ORDER.indexOf(b.type);
      if (orderDiff !== 0) return orderDiff;
      return b.count - a.count;
    });
  }, [filteredTiles]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-wood-800/35 p-4 backdrop-blur-sm">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-[2rem] border border-wood-200 bg-cream-50 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-wood-100 bg-cream-100/80 px-6 py-4">
          <div>
            <h2 className="text-lg font-extrabold text-wood-800">
              🧩 搭建零件清单 · {work.title}
            </h2>
            <p className="text-xs text-wood-600">
              小朋友可以照着彩色图标先数好零件，再去还原搭建哦！（随换色与增删实时更新）
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="hidden items-center gap-1.5 rounded-2xl bg-white px-3 py-1.5 text-xs font-semibold text-wood-800 shadow-sm ring-1 ring-wood-200 transition hover:bg-amber-50 sm:flex"
            >
              <Printer className="h-3.5 w-3.5" />
              打印清单
            </button>
            <button
              onClick={onClose}
              className="rounded-full p-2 text-wood-600 transition hover:bg-wood-100 hover:text-wood-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-wood-100 px-6 py-3">
          <div className="flex items-center gap-1.5 rounded-2xl bg-cream-100 p-1">
            <button
              onClick={() => setGroupByColor(true)}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                groupByColor ? 'bg-white text-wood-800 shadow-sm' : 'text-wood-600'
              }`}
            >
              <Palette className="h-3.5 w-3.5" />
              按形状 + 颜色
            </button>
            <button
              onClick={() => setGroupByColor(false)}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                !groupByColor ? 'bg-white text-wood-800 shadow-sm' : 'text-wood-600'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              仅按形状（不限色）
            </button>
          </div>

          <div className="flex items-center gap-1.5 rounded-2xl bg-cream-100 p-1">
            <button
              onClick={() => setScope('all')}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                scope === 'all' ? 'bg-white text-wood-800 shadow-sm' : 'text-wood-600'
              }`}
            >
              整座作品（{tiles.length} 片）
            </button>
            <button
              onClick={() => setScope('step')}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                scope === 'step' ? 'bg-white text-wood-800 shadow-sm' : 'text-wood-600'
              }`}
            >
              仅第 {currentStep}/{maxStep} 步
            </button>
          </div>
        </div>

        {/* Grid of Parts */}
        <div className="flex-1 overflow-y-auto p-6">
          {groupByColor ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {shapeAndColorList.map((item) => (
                <div
                  key={`${item.type}_${item.color}`}
                  className="flex items-center justify-between rounded-2xl border border-wood-100 bg-white p-3 shadow-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <TileIcon type={item.type} color={item.color} size={40} />
                    <div>
                      <div className="text-xs font-bold text-wood-800">
                        {TILE_CATALOG[item.type].shortName}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 text-[11px] font-mono text-wood-500">
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-full ring-1 ring-black/10"
                          style={{ backgroundColor: item.color }}
                        />
                        {item.color}
                      </div>
                    </div>
                  </div>
                  <div className="text-xl font-extrabold text-amber-600">×{item.count}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {shapeOnlyList.map((item) => (
                <div
                  key={item.type}
                  className="flex items-center justify-between rounded-2xl border border-wood-100 bg-white p-3.5 shadow-sm"
                >
                  <div className="flex items-center gap-3">
                    <TileIcon type={item.type} color="#F59E0B" size={44} />
                    <div>
                      <div className="text-sm font-bold text-wood-800">
                        {TILE_CATALOG[item.type].shortName}
                      </div>
                      <div className="text-[11px] text-wood-500">任意颜色皆可</div>
                    </div>
                  </div>
                  <div className="text-2xl font-extrabold text-amber-600">×{item.count}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
