export type TileType =
  | 'square'
  | 'window_oct'
  | 'window_open'
  | 'window_circle'
  | 'window_grid'
  | 'eq_tri'
  | 'right_tri'
  | 'iso_tri'
  | 'half_rect'
  | 'fence';

export interface TileMeta {
  type: TileType;
  name: string;
  shortName: string;
  width: number;
  height: number;
  description: string;
}

export const TILE_CATALOG: Record<TileType, TileMeta> = {
  square: {
    type: 'square',
    name: '标准正方形',
    shortName: '正方形',
    width: 1,
    height: 1,
    description: '1×1 实心钻石彩窗方片',
  },
  window_oct: {
    type: 'window_oct',
    name: '八角空心窗',
    shortName: '八角窗',
    width: 1,
    height: 1,
    description: '1×1 厚框八角镂空方片',
  },
  window_open: {
    type: 'window_open',
    name: '大口方框窗',
    shortName: '大方框',
    width: 1,
    height: 1,
    description: '1×1 细框大开口方片',
  },
  window_circle: {
    type: 'window_circle',
    name: '圆孔舷窗片',
    shortName: '圆孔窗',
    width: 1,
    height: 1,
    description: '1×1 居中圆洞方片',
  },
  window_grid: {
    type: 'window_grid',
    name: '田字四格窗',
    shortName: '田字窗',
    width: 1,
    height: 1,
    description: '1×1 十字田字格窗片',
  },
  eq_tri: {
    type: 'eq_tri',
    name: '等边三角形',
    shortName: '等边三角',
    width: 1,
    height: Math.sqrt(3) / 2,
    description: '边长 1 的正三角形（60°）',
  },
  right_tri: {
    type: 'right_tri',
    name: '等腰直角三角形',
    shortName: '直角三角',
    width: 1,
    height: 1,
    description: '两条直角边为 1×1 的直角三角',
  },
  iso_tri: {
    type: 'iso_tri',
    name: '大等腰三角形',
    shortName: '大长三角',
    width: 1,
    height: 1.92,
    description: '底 1 高约 2 的长等腰三角形',
  },
  half_rect: {
    type: 'half_rect',
    name: '半块小长方形',
    shortName: '小长方',
    width: 1,
    height: 0.5,
    description: '1×0.5 实心半块长方片',
  },
  fence: {
    type: 'fence',
    name: '栅栏城垛片',
    shortName: 'E字栅栏',
    width: 1,
    height: 0.5,
    description: '1×0.5 三齿 E 字形栅栏片',
  },
};

export const TILE_TYPE_ORDER: TileType[] = [
  'square',
  'eq_tri',
  'iso_tri',
  'right_tri',
  'half_rect',
  'fence',
  'window_oct',
  'window_open',
  'window_circle',
  'window_grid',
];

export interface BuildStepInfo {
  step: number;
  title: string;
  tip: string;
}

// ---------- DSL Nodes ----------

export interface BaseDslNode {
  step: number;
  group: string;
  groupLabel: string;
}

export interface FloorCellSpec {
  x: number; // grid cell integer x (tile covers [x, x+1])
  z: number; // grid cell integer z (tile covers [z, z+1])
  color: string;
  type?: TileType;
  rotY?: number; // quarter-turn multiples in degrees (0, 90, 180, 270)
}

export interface FloorGridMacro extends BaseDslNode {
  kind: 'floor_grid';
  y?: number;
  defaultType?: TileType;
  cells: FloorCellSpec[];
}

export interface FloorRectMacro extends BaseDslNode {
  kind: 'floor_rect';
  x0: number;
  z0: number;
  width: number;
  depth: number;
  y?: number;
  color: string;
  type?: TileType;
}

export interface WallRingMacro extends BaseDslNode {
  kind: 'wall_ring';
  x0: number; // min x edge
  z0: number; // min z edge
  width: number; // along X
  depth: number; // along Z
  y?: number; // bottom edge y
  color: string;
  sideColors?: {
    north?: string; // z = z0
    south?: string; // z = z0 + depth
    west?: string; // x = x0
    east?: string; // x = x0 + width
  };
  type?: TileType;
}

export interface WallSegmentMacro extends BaseDslNode {
  kind: 'wall_segment';
  axis: 'x' | 'z';
  start: number;
  fixed: number; // z if axis='x', x if axis='z'
  count: number;
  y?: number;
  color: string;
  colors?: string[];
  type?: TileType;
}

export interface CornerLMacro extends BaseDslNode {
  kind: 'corner_l';
  cornerX: number; // exact vertex X of the L corner
  cornerZ: number; // exact vertex Z of the L corner
  dirX: 1 | -1; // direction along X from vertex
  dirZ: 1 | -1; // direction along Z from vertex
  y: number;
  color: string;
  type?: TileType;
}

export interface CubeTowerMacro extends BaseDslNode {
  kind: 'cube_tower';
  x: number; // cell x (covers [x, x+1])
  z: number; // cell z (covers [z, z+1])
  y?: number;
  height?: number; // number of stacked 1U tiers (default 1)
  wallColor: string;
  wallType?: TileType;
  includeFloor?: boolean;
  floorColor?: string;
  roof?: {
    type?: 'eq_tri' | 'iso_tri';
    color: string;
    colors?: [string, string, string, string]; // N, E, S, W
    step?: number;
  };
}

export interface TriangleGableMacro extends BaseDslNode {
  kind: 'triangle_gable';
  axis: 'x' | 'z';
  center: number; // midpoint along the wall axis
  fixed: number; // z if axis='x', x if axis='z'
  y: number;
  tiers: 1 | 2 | 3;
  color: string;
  colors?: string[];
}

export interface PyramidRoofMacro extends BaseDslNode {
  kind: 'pyramid_roof';
  cx: number; // center x of 1×1 base
  cz: number; // center z of 1×1 base
  y: number; // base rim elevation
  tileType?: 'eq_tri' | 'iso_tri';
  color: string;
  colors?: [string, string, string, string]; // north(-Z), east(+X), south(+Z), west(-X)
}

export interface GeodesicPyramidMacro extends BaseDslNode {
  kind: 'geodesic_pyramid';
  x0: number; // min x of the 2×2 footprint
  z0: number; // min z of the 2×2 footprint
  y: number; // base elevation (e.g. 1 on top of a 2×2 box)
  quadrantColors: {
    nw: string; // (x0, z0)
    ne: string; // (x0+1, z0)
    sw: string; // (x0, z0+1)
    se: string; // (x0+1, z0+1)
  };
  notchColors: {
    north: string;
    east: string;
    south: string;
    west: string;
  };
  crownColors: [string, string, string, string]; // N, E, S, W
  crownStep?: number;
}

export interface AtomicTileNode extends BaseDslNode {
  kind: 'tile';
  type: TileType;
  color: string;
  position: [number, number, number];
  rotationDeg?: [number, number, number];
  explodeVec?: [number, number, number];
}

export type DslNode =
  | FloorGridMacro
  | FloorRectMacro
  | WallRingMacro
  | WallSegmentMacro
  | CornerLMacro
  | CubeTowerMacro
  | TriangleGableMacro
  | PyramidRoofMacro
  | GeodesicPyramidMacro
  | AtomicTileNode;

export interface WorkModel {
  id: string;
  title: string;
  subtitle?: string;
  date: string;
  ageLabel: string;
  author?: string;
  story: string;
  photo?: string; // relative path inside works/<id>/
  camera?: {
    position: [number, number, number];
    target: [number, number, number];
  };
  steps: BuildStepInfo[];
  items: DslNode[];
}

export interface WorkSummary {
  id: string;
  title: string;
  subtitle?: string;
  date: string;
  ageLabel: string;
  story: string;
  tileCount: number;
  photo?: string;
  accentColors: string[];
}

export interface WorksIndex {
  museumName: string;
  museumSubtitle: string;
  architectName: string;
  works: WorkSummary[];
}

export interface CompiledTile {
  id: string;
  type: TileType;
  color: string;
  originalColor: string;
  position: [number, number, number];
  rotation: [number, number, number]; // radians
  step: number;
  group: string;
  groupLabel: string;
  explodeVec: [number, number, number];
}
