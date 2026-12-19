import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { X } from 'lucide-react';
import { TILE_CATALOG, TILE_TYPE_ORDER, TileType } from '../types/tile';
import { getTileGeometryPack } from '../engine/geometries';
import { RECOMMENDED_SWATCHES } from '../engine/presets';
import { TileIcon } from './TileIcon';

const DEFAULT_COLORS: Record<TileType, string> = {
  square: '#4D7C0F',
  window_oct: '#FACC15',
  window_open: '#10B981',
  window_circle: '#8B5CF6',
  window_grid: '#0EA5E9',
  eq_tri: '#10B981',
  right_tri: '#10B981',
  iso_tri: '#F472B6',
  half_rect: '#B45309',
  fence: '#8B5CF6',
};

const SpinningTile: React.FC<{ type: TileType; color: string }> = ({ type, color }) => {
  const ref = useRef<THREE.Group>(null);
  const pack = useMemo(() => getTileGeometryPack(type), [type]);

  const { frameColor, panelColor } = useMemo(() => {
    const base = new THREE.Color(color);
    return {
      frameColor: base.clone().multiplyScalar(0.84),
      panelColor: base.clone().lerp(new THREE.Color('#FFFFFF'), 0.14),
    };
  }, [color]);

  useFrame((_, dt) => {
    if (ref.current) {
      ref.current.rotation.y += Math.min(dt, 0.05) * 0.65;
    }
  });

  return (
    <group ref={ref} position={[0, -pack.center[1], 0]}>
      <mesh geometry={pack.frame}>
        <meshPhysicalMaterial
          color={frameColor}
          transparent
          opacity={0.88}
          roughness={0.15}
          metalness={0.04}
          clearcoat={1}
          clearcoatRoughness={0.08}
          side={THREE.DoubleSide}
        />
      </mesh>
      {pack.panel && (
        <mesh geometry={pack.panel}>
          <meshPhysicalMaterial
            color={panelColor}
            transparent
            opacity={0.56}
            roughness={0.1}
            clearcoat={1}
            flatShading
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
      <mesh geometry={pack.magnets}>
        <meshStandardMaterial color="#D8E1EB" metalness={0.85} roughness={0.25} />
      </mesh>
    </group>
  );
};

interface KitShowcaseModalProps {
  onClose: () => void;
}

export const KitShowcaseModal: React.FC<KitShowcaseModalProps> = ({ onClose }) => {
  const [selected, setSelected] = useState<TileType>('square');
  const [previewColor, setPreviewColor] = useState<string>(DEFAULT_COLORS.square);

  const handleSelect = (t: TileType) => {
    setSelected(t);
    setPreviewColor(DEFAULT_COLORS[t]);
  };

  const meta = TILE_CATALOG[selected];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-wood-800/35 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-[2rem] border border-wood-200 bg-cream-50 shadow-2xl">
        <div className="flex items-center justify-between border-b border-wood-100 bg-cream-100/80 px-6 py-4">
          <div>
            <h2 className="text-lg font-extrabold text-wood-800">
              🧱 专属 10 种磁力片 3D 图鉴
            </h2>
            <p className="text-xs text-wood-600">
              已按你家的实拍磁力片套装 1:1 建模，点选任意片型可 360° 查看并自由试色
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-wood-600 transition hover:bg-wood-100 hover:text-wood-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid flex-1 gap-4 overflow-y-auto p-6 md:grid-cols-12">
          {/* Left: 3D Turntable */}
          <div className="flex flex-col md:col-span-6">
            <div className="relative h-64 overflow-hidden rounded-3xl border border-wood-200/70 bg-gradient-to-b from-cream-100 to-cream-200/60 md:h-72">
              <Canvas camera={{ position: [0, 0.35, 2.7], fov: 38 }} dpr={[1, 2]}>
                <ambientLight intensity={0.95} />
                <directionalLight position={[4, 6, 5]} intensity={1.7} color="#FFF8EB" />
                <directionalLight position={[-4, 3, -3]} intensity={0.8} color="#E0F2FE" />
                <Environment resolution={128}>
                  <Lightformer form="ring" intensity={2} position={[0, 5, 2]} scale={8} />
                </Environment>
                <SpinningTile type={selected} color={previewColor} />
                <OrbitControls enablePan={false} minDistance={1.5} maxDistance={5} />
              </Canvas>
              <div className="pointer-events-none absolute bottom-3 left-3 rounded-2xl bg-white/85 px-3 py-1.5 backdrop-blur-sm">
                <div className="text-xs font-bold text-wood-800">{meta.name}</div>
                <div className="text-[11px] text-wood-600">
                  代号 <span className="font-mono">{meta.type}</span> · {meta.description}
                </div>
              </div>
            </div>

            {/* Free Color Preview */}
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <label className="relative flex cursor-pointer items-center gap-1.5 rounded-xl bg-white px-2.5 py-1 text-xs font-semibold text-wood-800 ring-1 ring-wood-200">
                <span
                  className="h-3.5 w-3.5 rounded-full ring-1 ring-black/15"
                  style={{ backgroundColor: previewColor }}
                />
                自由试色
                <input
                  type="color"
                  value={previewColor}
                  onChange={(e) => setPreviewColor(e.target.value)}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
              </label>
              {RECOMMENDED_SWATCHES.slice(0, 9).map((sw) => (
                <button
                  key={sw.hex}
                  onClick={() => setPreviewColor(sw.hex)}
                  className="h-6 w-6 rounded-lg ring-1 ring-black/10 transition hover:scale-110"
                  style={{ backgroundColor: sw.hex }}
                  title={sw.name}
                />
              ))}
            </div>
          </div>

          {/* Right: 10 Tile Grid */}
          <div className="grid grid-cols-2 gap-2.5 md:col-span-6">
            {TILE_TYPE_ORDER.map((type) => {
              const info = TILE_CATALOG[type];
              const active = selected === type;
              return (
                <button
                  key={type}
                  onClick={() => handleSelect(type)}
                  className={`flex items-center gap-2.5 rounded-2xl border p-2.5 text-left transition ${
                    active
                      ? 'border-amber-400 bg-amber-50 shadow-sm'
                      : 'border-wood-100 bg-white hover:border-wood-200'
                  }`}
                >
                  <TileIcon type={type} color={DEFAULT_COLORS[type]} size={36} />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-wood-800">{info.shortName}</div>
                    <div className="truncate font-mono text-[10px] text-wood-500">{type}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
