export interface SwatchColor {
  name: string;
  hex: string;
}

/**
 * Curated translucent stained-glass palette inspired by real magnetic tiles,
 * while users can always pick ANY arbitrary HEX color via the free color picker.
 */
export const RECOMMENDED_SWATCHES: SwatchColor[] = [
  { name: '草莓粉', hex: '#F472B6' },
  { name: '活力橙', hex: '#F97316' },
  { name: '琥珀棕', hex: '#B45309' },
  { name: '柠檬黄', hex: '#FACC15' },
  { name: '翡翠绿', hex: '#10B981' },
  { name: '橄榄绿', hex: '#4D7C0F' },
  { name: '晴空蓝', hex: '#0EA5E9' },
  { name: '宝石蓝', hex: '#2563EB' },
  { name: '梦幻紫', hex: '#8B5CF6' },
  { name: '烟灰蓝', hex: '#64748B' },
  { name: '烟熏黑', hex: '#334155' },
  { name: '宝石红', hex: '#EF4444' },
  { name: '薄荷青', hex: '#14B8A6' },
  { name: '蜜桃红', hex: '#FB7185' },
  { name: '冰晶白', hex: '#E2E8F0' },
];

export interface ColorThemePreset {
  id: string;
  name: string;
  emoji: string;
  description: string;
  palette: string[];
}

export const COLOR_THEME_PRESETS: ColorThemePreset[] = [
  {
    id: 'frozen',
    name: '冰雪奇缘',
    emoji: '❄️',
    description: '冰蓝、雪白与梦幻淡紫',
    palette: ['#38BDF8', '#0284C7', '#BAE6FD', '#A78BFA', '#E0F2FE', '#6366F1'],
  },
  {
    id: 'macaron',
    name: '糖果马卡龙',
    emoji: '🍬',
    description: '粉嫩柔和的甜点彩窗',
    palette: ['#F9A8D4', '#FDE047', '#6EE7B7', '#93C5FD', '#C4B5FD', '#FDBA74'],
  },
  {
    id: 'sunset',
    name: '日落黄金堡',
    emoji: '🌅',
    description: '琥珀、暖金与晚霞绯红',
    palette: ['#F59E0B', '#EA580C', '#EF4444', '#FACC15', '#D97706', '#EC4899'],
  },
  {
    id: 'forest',
    name: '精灵森林',
    emoji: '🌿',
    description: '祖母绿、青苔与阳光琥珀',
    palette: ['#10B981', '#059669', '#84CC16', '#FBBF24', '#14B8A6', '#65A30D'],
  },
  {
    id: 'neon',
    name: '赛博彩虹',
    emoji: '🌈',
    description: '高饱和鲜艳彩虹配色',
    palette: ['#EC4899', '#8B5CF6', '#06B6D4', '#22C55E', '#FACC15', '#F97316'],
  },
];

export type StageTheme = 'warm' | 'wood' | 'night';

export const STAGE_THEMES: Record<
  StageTheme,
  {
    label: string;
    bg: string;
    floorColor: string;
    gridColor: string;
    gridSubColor: string;
    ambientIntensity: number;
    isDark: boolean;
  }
> = {
  warm: {
    label: '奶油展台',
    bg: '#FFF9F0',
    floorColor: '#FFF4E4',
    gridColor: '#E5CFAF',
    gridSubColor: '#F3E5D0',
    ambientIntensity: 0.9,
    isDark: false,
  },
  wood: {
    label: '柔木画室',
    bg: '#F4E8D6',
    floorColor: '#EBD7BC',
    gridColor: '#C59F72',
    gridSubColor: '#DEC6A6',
    ambientIntensity: 0.85,
    isDark: false,
  },
  night: {
    label: '彩窗夜灯',
    bg: '#131B2E',
    floorColor: '#1B2540',
    gridColor: '#334166',
    gridSubColor: '#243052',
    ambientIntensity: 0.45,
    isDark: true,
  },
};
