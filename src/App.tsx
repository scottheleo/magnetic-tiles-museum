import React, { useCallback, useEffect, useState } from 'react';
import { WorkModel, WorksIndex } from './types/tile';
import { MuseumHall } from './components/MuseumHall';
import { WorkViewer } from './components/WorkViewer';
import { KitShowcaseModal } from './components/KitShowcaseModal';

function readHashWorkId(): string | null {
  const hash = window.location.hash;
  const match = hash.match(/^#\/work\/([^/?#]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export const App: React.FC = () => {
  const [index, setIndex] = useState<WorksIndex | null>(null);
  const [activeWorkId, setActiveWorkId] = useState<string | null>(() => readHashWorkId());
  const [activeWork, setActiveWork] = useState<WorkModel | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showKitModal, setShowKitModal] = useState(false);

  const baseUrl = import.meta.env.BASE_URL;

  // Load museum works index
  useEffect(() => {
    let cancelled = false;
    fetch(`${baseUrl}data/index.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`无法加载作品目录 (${res.status})`);
        return res.json();
      })
      .then((data: WorksIndex) => {
        if (!cancelled) {
          setIndex(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [baseUrl]);

  // Listen to hash changes for shareable read-only work links
  useEffect(() => {
    const onHash = () => {
      setActiveWorkId(readHashWorkId());
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Load selected work model JSON
  useEffect(() => {
    if (!activeWorkId) {
      setActiveWork(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetch(`${baseUrl}data/works/${activeWorkId}/model.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`找不到作品档案：${activeWorkId}`);
        return res.json();
      })
      .then((data: WorkModel) => {
        if (!cancelled) {
          setActiveWork(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeWorkId, baseUrl]);

  const handleSelectWork = useCallback((id: string) => {
    window.location.hash = `#/work/${encodeURIComponent(id)}`;
  }, []);

  const handleBackHome = useCallback(() => {
    window.location.hash = '#/';
  }, []);

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-cream-50 p-6 text-center">
        <div className="max-w-md rounded-3xl border border-wood-200 bg-white p-8 shadow-soft">
          <div className="mb-3 text-4xl">🧱</div>
          <h2 className="mb-2 text-lg font-extrabold text-wood-800">哎呀，展品加载失败了</h2>
          <p className="mb-5 text-xs text-wood-600">{error}</p>
          <button
            onClick={() => {
              setError(null);
              handleBackHome();
            }}
            className="rounded-2xl bg-amber-400 px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-amber-500"
          >
            返回博物馆大厅
          </button>
        </div>
      </div>
    );
  }

  if (loading && !index) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-amber-200 border-t-amber-500" />
          <p className="text-xs font-bold text-wood-600">正在点亮 3D 磁力片博物馆...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {activeWorkId && activeWork ? (
        <WorkViewer
          work={activeWork}
          onBack={handleBackHome}
          onOpenKit={() => setShowKitModal(true)}
        />
      ) : index ? (
        <MuseumHall
          index={index}
          onSelectWork={handleSelectWork}
          onOpenKit={() => setShowKitModal(true)}
        />
      ) : null}

      {showKitModal && <KitShowcaseModal onClose={() => setShowKitModal(false)} />}
    </>
  );
};
export default App;
