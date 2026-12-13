/* MD3E 主题设置卡 · 内容组件全部取自实验田 md3e-try/drop-in（第 43 轮同源包）
 * 组件：AospRippleSurface / AospExpressiveSwitch / AospExpressiveSlider /
 *       M3LoadingIndicator / 官方 Material Symbols 图标（Palette、Moon）。
 * 只改外壳主题偏好，不触碰 2.5D 战斗内容与存档数据。 */
import { AospExpressiveSlider } from '../drop-in/components/AospExpressiveSlider';
import { AospExpressiveSwitch } from '../drop-in/components/AospExpressiveSwitch';
import { AospRippleSurface } from '../drop-in/components/AospRippleSurface';
import { M3LoadingIndicator } from '../drop-in/components/M3LoadingIndicator';
import { Moon, Palette } from '../drop-in/icons';
import type { M3ThemeTokens } from '../drop-in/aosp/dynamicColor';
import { MD3E_SEEDS, MD3E_VARIANTS, type Md3ePrefs } from '../theme/md3e';
import { md3eRippleProps, md3eSwitchColors } from '../theme/ripple';

interface Md3eThemePanelProps {
  prefs: Md3ePrefs;
  theme: M3ThemeTokens;
  onChange: (patch: Partial<Md3ePrefs>) => void;
}

export function Md3eThemePanel({ prefs, theme, onChange }: Md3eThemePanelProps) {
  const ripple = md3eRippleProps();
  const sw = md3eSwitchColors();

  return (
    <section className="space-y-4" aria-label="MD3E 主题设置">
      <div className="flex items-baseline justify-between border-b border-white/[0.08] pb-2.5">
        <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
          <Palette size={20} />
          主题风格 · Material 3 Expressive
        </h2>
        <span className="text-xs text-slate-400">
          实验田 drop-in 组件 · HCT 10 变体
        </span>
      </div>

      <div className="m3-card p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 左：变体 / 种子 */}
        <div className="lg:col-span-8 space-y-5">
          <div>
            <div className="text-xs text-slate-400 mb-2.5">配色方案（前 4 项 A17 原生 · 后 6 项 MCU 全量拓展）</div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="配色方案">
              {MD3E_VARIANTS.map((v) => {
                const active = prefs.variant === v.id;
                return (
                  <AospRippleSurface
                    key={v.id}
                    className={'m3-chip' + (active ? ' active' : '')}
                    role="button"
                    tabIndex={0}
                    ariaLabel={'配色方案 ' + v.name}
                    ariaPressed={active}
                    onClick={() => onChange({ variant: v.id })}
                    {...ripple}
                  >
                    {v.name}
                  </AospRippleSurface>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-400 mt-2">
              当前：{MD3E_VARIANTS.find((v) => v.id === prefs.variant)?.hint}
            </p>
          </div>

          <div>
            <div className="text-xs text-slate-400 mb-2.5">种子色</div>
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="种子色">
              {MD3E_SEEDS.map((s) => {
                const active = prefs.seed.toLowerCase() === s.hex.toLowerCase();
                return (
                  <button
                    key={s.hex}
                    type="button"
                    aria-label={'种子色 ' + s.name}
                    aria-pressed={active}
                    onClick={() => onChange({ seed: s.hex })}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--m3-primary-container)' : 'var(--m3-surface-high)',
                      color: active ? 'var(--m3-on-primary-container)' : 'var(--m3-on-surface-variant)',
                      border: active ? '1px solid transparent' : '1px solid var(--m3-outline-variant)',
                    }}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: s.hex, border: '1px solid var(--m3-outline-variant)' }}
                    />
                    {s.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 右：实验田组件实机 */}
        <div className="lg:col-span-4 space-y-4 p-4 rounded-[28px]"
             style={{ background: 'var(--m3-surface-low)', border: '1px solid var(--m3-outline-variant)' }}>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-semibold text-slate-200 inline-flex items-center gap-2">
              <Moon size={16} />
              深色模式
            </span>
            <AospExpressiveSwitch
              checked={prefs.dark}
              onChange={(v) => onChange({ dark: v })}
              ariaLabel="深色模式开关"
              showIcons
              {...ripple}
              {...sw}
            />
          </div>

          <AospExpressiveSlider
            label="舞台背景浓度"
            value={prefs.backdropOpacity}
            min={0}
            max={100}
            step={5}
            size="xs"
            unit="%"
            compact
            theme={theme}
            onChange={(v) => onChange({ backdropOpacity: v })}
            {...ripple}
          />

          <div className="flex items-center justify-between gap-3 pt-1 border-t border-white/[0.08]">
            <span className="text-[11px] text-slate-400">M3 加载指示器（实验田组件）</span>
            <M3LoadingIndicator theme={theme} running contained indicatorSize={22} containerSize={34} />
          </div>
        </div>
      </div>
    </section>
  );
}
