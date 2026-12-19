import React from 'react';
import { Blocks, Calendar, Sparkles, ArrowRight, Shapes } from 'lucide-react';
import { WorksIndex } from '../types/tile';

interface MuseumHallProps {
  index: WorksIndex;
  onSelectWork: (id: string) => void;
  onOpenKit: () => void;
}

export const MuseumHall: React.FC<MuseumHallProps> = ({
  index,
  onSelectWork,
  onOpenKit,
}) => {
  const totalTiles = index.works.reduce((sum, w) => sum + w.tileCount, 0);
  const baseUrl = import.meta.env.BASE_URL;

  return (
    <div className="min-h-screen bg-gradient-to-b from-cream-100 via-cream-50 to-cream-100/70">
      {/* Decorative stained-glass glow blobs */}
      <div className="pointer-events-none fixed inset-x-0 top-0 -z-0 h-80 overflow-hidden opacity-55">
        <div className="absolute -left-16 -top-16 h-64 w-64 rounded-full bg-pink-200/60 blur-3xl" />
        <div className="absolute right-10 top-4 h-72 w-72 rounded-full bg-amber-200/60 blur-3xl" />
        <div className="absolute left-1/2 top-10 h-56 w-56 -translate-x-1/2 rounded-full bg-sky-200/50 blur-3xl" />
      </div>

      <div className="relative z-10 mx-auto max-w-6xl px-5 pb-16 pt-8 sm:px-8">
        {/* Museum Hero Banner */}
        <header className="mb-10 rounded-[2.25rem] border border-wood-200/70 bg-white/85 p-6 shadow-soft backdrop-blur-md sm:p-9">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full bg-amber-100/90 px-3.5 py-1 text-xs font-bold text-amber-800">
                <Sparkles className="h-3.5 w-3.5" />
                <span>{index.architectName} 的云端 3D 创意档案</span>
              </div>
              <h1 className="text-3xl font-black tracking-tight text-wood-800 sm:text-4xl">
                {index.museumName}
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-wood-600 sm:text-base">
                {index.museumSubtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-4 rounded-3xl border border-wood-100 bg-cream-50 px-5 py-3.5">
                <div className="text-center">
                  <div className="text-2xl font-black text-amber-600">{index.works.length}</div>
                  <div className="text-[11px] font-semibold text-wood-600">馆藏作品</div>
                </div>
                <div className="h-8 w-px bg-wood-200/70" />
                <div className="text-center">
                  <div className="text-2xl font-black text-pink-500">{totalTiles}</div>
                  <div className="text-[11px] font-semibold text-wood-600">累计磁力片</div>
                </div>
              </div>

              <button
                onClick={onOpenKit}
                className="flex items-center gap-2 rounded-3xl border border-wood-200/80 bg-white px-4 py-3.5 text-xs font-bold text-wood-800 shadow-sm transition hover:-translate-y-0.5 hover:border-amber-400 hover:bg-amber-50/70"
              >
                <Shapes className="h-4 w-4 text-amber-500" />
                <span>10 种磁力片 3D 图鉴</span>
              </button>
            </div>
          </div>
        </header>

        {/* Gallery Section Title */}
        <div className="mb-5 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-wood-800">
            <Blocks className="h-5 w-5 text-amber-500" />
            <span>创意展厅</span>
          </h2>
          <span className="text-xs font-medium text-wood-500">
            点击作品进入 360° 3D 展台 · 支持自由换色与分步还原
          </span>
        </div>

        {/* Works Grid */}
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {index.works.map((work, idx) => (
            <article
              key={work.id}
              onClick={() => onSelectWork(work.id)}
              className="group flex cursor-pointer flex-col overflow-hidden rounded-[2rem] border border-wood-200/75 bg-white shadow-card transition duration-300 hover:-translate-y-1.5 hover:border-amber-300 hover:shadow-xl"
            >
              {/* Photo Thumbnail */}
              <div className="relative aspect-[4/3] overflow-hidden bg-cream-100">
                {work.photo ? (
                  <img
                    src={`${baseUrl}${work.photo}`}
                    alt={work.title}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-wood-400">
                    3D 磁力片作品
                  </div>
                )}

                {/* Exhibition Number & Age Pill */}
                <div className="absolute left-3.5 top-3.5 flex items-center gap-1.5">
                  <span className="rounded-full bg-wood-800/75 px-2.5 py-1 font-mono text-[11px] font-bold text-cream-50 backdrop-blur-sm">
                    NO.{String(idx + 1).padStart(3, '0')}
                  </span>
                  <span className="rounded-full bg-amber-400/95 px-2.5 py-1 text-[11px] font-extrabold text-white shadow-sm">
                    {work.ageLabel}
                  </span>
                </div>

                {/* Tile count badge */}
                <div className="absolute bottom-3 right-3 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-wood-800 shadow-sm backdrop-blur-sm">
                  {work.tileCount} 片磁力片
                </div>
              </div>

              {/* Card Body */}
              <div className="flex flex-1 flex-col p-5">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <h3 className="text-lg font-extrabold text-wood-800 transition group-hover:text-amber-600">
                    {work.title}
                  </h3>
                </div>

                {work.subtitle && (
                  <p className="mb-2.5 text-xs font-semibold text-amber-700/85">{work.subtitle}</p>
                )}

                <p className="mb-4 line-clamp-3 flex-1 text-xs leading-relaxed text-wood-600">
                  {work.story}
                </p>

                {/* Accent colors + Footer */}
                <div className="flex items-center justify-between border-t border-wood-100 pt-3.5">
                  <div className="flex items-center gap-2">
                    <div className="flex -space-x-1">
                      {work.accentColors.map((hex) => (
                        <span
                          key={hex}
                          className="h-4 w-4 rounded-full ring-2 ring-white"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <span className="flex items-center gap-1 text-[11px] font-medium text-wood-500">
                      <Calendar className="h-3 w-3" />
                      {work.date}
                    </span>
                  </div>

                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700 transition group-hover:bg-amber-400 group-hover:text-white">
                    看 3D 模型
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* Gentle Footer */}
        <footer className="mt-14 text-center text-xs text-wood-500">
          温暖明亮的亲子磁力片 3D 档案馆 · 每次作品经本地 AI 建档后云端同步保存
        </footer>
      </div>
    </div>
  );
};
