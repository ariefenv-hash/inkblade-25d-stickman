/* MD3E 主题层 · 墨影玄刃外壳
 * ------------------------------------------------------------
 * 真源：src/drop-in/aosp/dynamicColor.ts（实验田 md3e-try 第 43 轮同源，
 *       buildM3Theme / 10 变体 / MCU ColorSpec2021 + SchemeCmf 逐值移植）。
 * 本文件只做「偏好持久化 + 派生 CSS 变量」，不重新实现任何色彩算法。
 * 游戏内容（2.5D 骨骼战斗、水墨舞台图、存档、键位）不受本层影响。
 */
import { buildM3Theme, type M3ThemeTokens, type ThemeVariant } from '../drop-in/aosp/dynamicColor';

/** 与 sandtrix-vite 第 11 轮 / 实验田第 43 轮同一套 10 变体。 */
export const MD3E_VARIANTS: { id: ThemeVariant; name: string; hint: string }[] = [
  { id: 'tonal_spot',    name: '柔和', hint: 'A17 原生 · 系统默认' },
  { id: 'vibrant',       name: '鲜活', hint: 'A17 原生 · 高彩度强调' },
  { id: 'expressive',    name: '表现', hint: 'A17 原生 · 色相旋转撞色' },
  { id: 'spritz',        name: '清冽', hint: 'A17 原生 · 冷静灰调' },
  { id: 'monochromatic', name: '单色', hint: 'MCU 全量 · 零彩度灰阶' },
  { id: 'rainbow',       name: '彩虹', hint: 'MCU 全量 · 高彩度主色' },
  { id: 'fidelity',      name: '保真', hint: 'MCU 全量 · 补色第三色' },
  { id: 'content',       name: '内容', hint: 'MCU 全量 · 邻色第三色' },
  { id: 'fruit_salad',   name: '果盘', hint: 'MCU 全量 · 色相 -50°' },
  { id: 'cmf',           name: 'CMF',  hint: 'MCU 2026 · 单源比例色板' },
];

/** 种子色候选：M3 基线 + 取自本作水墨武侠美术的几颗。 */
export const MD3E_SEEDS: { hex: string; name: string }[] = [
  { hex: '#6750A4', name: '基线紫' },
  { hex: '#B3261E', name: '朱砂' },
  { hex: '#3E6B4F', name: '竹青' },
  { hex: '#00838F', name: '墨青' },
  { hex: '#8A4F2A', name: '赭石' },
  { hex: '#4A5A8C', name: '靛蓝' },
];

export interface Md3ePrefs {
  seed: string;
  variant: ThemeVariant;
  dark: boolean;
  /** 水墨舞台背景层不透明度（0-100），交给 AospExpressiveSlider 调节。 */
  backdropOpacity: number;
}

const KEY = 'inkblade/md3e-theme';

export const DEFAULT_MD3E_PREFS: Md3ePrefs = {
  seed: '#6750A4',
  variant: 'tonal_spot',
  dark: true,
  backdropOpacity: 45,
};

export function loadMd3ePrefs(): Md3ePrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_MD3E_PREFS;
    const p = JSON.parse(raw) as Partial<Md3ePrefs>;
    const variant = MD3E_VARIANTS.some((v) => v.id === p.variant)
      ? (p.variant as ThemeVariant) : DEFAULT_MD3E_PREFS.variant;
    return {
      seed: /^#[0-9a-fA-F]{6}$/.test(p.seed ?? '') ? p.seed! : DEFAULT_MD3E_PREFS.seed,
      variant,
      dark: typeof p.dark === 'boolean' ? p.dark : DEFAULT_MD3E_PREFS.dark,
      backdropOpacity: typeof p.backdropOpacity === 'number'
        ? Math.max(0, Math.min(100, p.backdropOpacity)) : DEFAULT_MD3E_PREFS.backdropOpacity,
    };
  } catch {
    return DEFAULT_MD3E_PREFS;
  }
}

export function saveMd3ePrefs(p: Md3ePrefs): void {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* 隐私模式下静默 */ }
}

/** 把 M3ThemeTokens 摊成 CSS 自定义属性，供全站 Tailwind 重映射层消费。 */
export function md3eCssVars(t: M3ThemeTokens): Record<string, string> {
  return {
    '--m3-primary': t.primary,
    '--m3-on-primary': t.onPrimary,
    '--m3-primary-container': t.primaryContainer,
    '--m3-on-primary-container': t.onPrimaryContainer,
    '--m3-secondary': t.secondary,
    '--m3-on-secondary': t.onSecondary,
    '--m3-secondary-container': t.secondaryContainer,
    '--m3-on-secondary-container': t.onSecondaryContainer,
    '--m3-tertiary': t.tertiary,
    '--m3-on-tertiary': t.onTertiary,
    '--m3-tertiary-container': t.tertiaryContainer,
    '--m3-on-tertiary-container': t.onTertiaryContainer,
    '--m3-surface': t.surface,
    '--m3-surface-low': t.surfaceContainerLow,
    '--m3-surface-container': t.surfaceContainer,
    '--m3-surface-high': t.surfaceContainerHigh,
    '--m3-surface-highest': t.surfaceContainerHighest,
    '--m3-on-surface': t.onSurface,
    '--m3-on-surface-variant': t.onSurfaceVariant,
    '--m3-outline': t.outline,
    '--m3-outline-variant': t.outlineVariant,
    '--m3-inverse-surface': t.inverseSurface,
    '--m3-inverse-on-surface': t.inverseOnSurface,
    '--m3-inverse-primary': t.inversePrimary,
  };
}

export function buildMd3eTheme(p: Md3ePrefs): M3ThemeTokens {
  return buildM3Theme(p.seed, p.variant, p.dark);
}
