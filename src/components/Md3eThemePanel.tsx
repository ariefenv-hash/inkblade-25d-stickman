/* 主题设置：配色 / 明暗 / 舞台浓度 / 图片取色。
 * 控件取自实验田 drop-in，界面只呈现玩家用得到的操作，不陈列组件与实现出处。 */
import { useState } from 'react';
import { AospExpressiveSlider } from '../drop-in/components/AospExpressiveSlider';
import { AospExpressiveSwitch } from '../drop-in/components/AospExpressiveSwitch';
import { AospRippleSurface } from '../drop-in/components/AospRippleSurface';
import { ImagePlus, Moon, Palette } from '../drop-in/icons';
import type { M3ThemeTokens } from '../drop-in/aosp/dynamicColor';
import { MD3E_SEEDS, MD3E_VARIANTS, type Md3ePrefs } from '../theme/md3e';
import { analyzeImageFile, type ImageSeedAnalysis } from '../theme/imagePalette';
import { md3eRippleProps, md3eSwitchColors } from '../theme/ripple';

interface Md3eThemePanelProps {
  prefs: Md3ePrefs;
  theme: M3ThemeTokens;
  onChange: (patch: Partial<Md3ePrefs>) => void;
}

export function Md3eThemePanel({ prefs, theme, onChange }: Md3eThemePanelProps) {
  const ripple = md3eRippleProps();
  const sw = md3eSwitchColors();
  const [analysis, setAnalysis] = useState<ImageSeedAnalysis | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const result = await analyzeImageFile(file);
      setAnalysis(result);
      if (result.dominant) onChange({ seed: result.dominant });
    } catch {
      setError('图片解析失败，换一张试试');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-4" aria-label="主题设置">
      <div className="flex items-baseline justify-between border-b border-white/[0.08] pb-2.5">
        <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
          <Palette size={20} />
          主题设置
        </h2>
      </div>

      <div className="m3-card p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 左：配色 / 种子 / 图片取色 */}
        <div className="lg:col-span-8 space-y-5">
          <div>
            <div className="text-xs text-slate-400 mb-2.5">配色方案</div>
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
          </div>

          <div>
            <div className="text-xs text-slate-400 mb-2.5">种子色</div>
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="种子色">
              {MD3E_SEEDS.map((s) => (
                <SeedChip
                  key={s.hex}
                  hex={s.hex}
                  label={'种子色 ' + s.name}
                  name={s.name}
                  active={prefs.seed.toLowerCase() === s.hex.toLowerCase()}
                  onClick={() => onChange({ seed: s.hex })}
                />
              ))}

              {/* 上传图片 → 本地取色（不上传服务器） */}
              <label
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors"
                style={{
                  backgroundColor: 'var(--m3-surface-high)',
                  color: 'var(--m3-on-surface-variant)',
                  border: '1px dashed var(--m3-outline-variant)',
                }}
              >
                <ImagePlus size={14} />
                {busy ? '分析中…' : '从图片取色'}
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  aria-label="上传图片取色"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    void handleFile(f);
                  }}
                />
              </label>

              {analysis?.seeds.map((s) => (
                <SeedChip
                  key={'img-' + s.hex}
                  hex={s.hex}
                  label={'图片取色 ' + s.hex}
                  active={prefs.seed.toLowerCase() === s.hex.toLowerCase()}
                  onClick={() => onChange({ seed: s.hex })}
                />
              ))}
            </div>
            {error && <p className="text-[11px] text-rose-300 mt-2">{error}</p>}
          </div>
        </div>

        {/* 右：明暗 / 舞台浓度 */}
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
        </div>
      </div>
    </section>
  );
}

function SeedChip({
  hex, label, name, active, onClick,
}: { hex: string; label: string; name?: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={name ? undefined : hex.toUpperCase()}
      onClick={onClick}
      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer"
      style={{
        backgroundColor: active ? 'var(--m3-primary-container)' : 'var(--m3-surface-high)',
        color: active ? 'var(--m3-on-primary-container)' : 'var(--m3-on-surface-variant)',
        border: active ? '1px solid transparent' : '1px solid var(--m3-outline-variant)',
      }}
    >
      <span className="w-3.5 h-3.5 rounded-full shrink-0"
            style={{ backgroundColor: hex, border: '1px solid var(--m3-outline-variant)' }} />
      {name ?? ''}
    </button>
  );
}
