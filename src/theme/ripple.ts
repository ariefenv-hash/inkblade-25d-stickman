/* 实验田 drop-in 组件所需的涟漪参数，从当前 M3E 主题令牌即时读取。
 * 归档源码里各视图不层层传 props，统一走这一份工厂，保证主题切换后
 * AospRippleSurface / AospExpressiveSwitch / AospExpressiveSlider 同步换色。 */
import { hexToRgb01 } from '../drop-in/aosp/dynamicColor';

export interface Md3eRippleProps {
  mode: 'framework';
  color: { r: number; g: number; b: number; a: number };
  waveColor: { r: number; g: number; b: number; a: number };
  sparkleColor: { r: number; g: number; b: number; a: number };
  sparkleStrength: number;
  distortionStrength: number;
  systemUiShape: 'circle';
  speedMultiplier: number;
  densityScale: number;
  accentHex: string;
}

function token(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

export function md3eRippleProps(): Md3eRippleProps {
  const accentHex = token('--m3-primary', '#d0bcff');
  const [r, g, b] = hexToRgb01(accentHex);
  const c = { r, g, b, a: 0.24 };
  return {
    mode: 'framework',
    color: c,
    waveColor: c,
    sparkleColor: { r: 1, g: 1, b: 1, a: 0x8d / 255 },
    sparkleStrength: 0.3,
    distortionStrength: 1.0,
    systemUiShape: 'circle',
    speedMultiplier: 1.0,
    densityScale: 2.1,
    accentHex,
  };
}

/** 给 AospExpressiveSwitch 的补充色值（轨道 / 小球 / 描边）。 */
export function md3eSwitchColors() {
  return {
    onPrimaryHex: token('--m3-on-primary', '#381e72'),
    inactiveTrackHex: token('--m3-surface-high', '#2b2930'),
    outlineHex: token('--m3-outline', '#938f99'),
  };
}
