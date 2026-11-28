import { ArrowLeft, Swords } from 'lucide-react';
import { useState } from 'react';
import { PLAYABLE_CLASS_IDS, getClassDef } from '../game/data/classes';
import { FighterClassId, GameMode, SaveSlotData } from '../game/types';
import { FighterPreviewCanvas } from './FighterPreviewCanvas';

interface ClassSelectViewProps {
  mode: GameMode;
  activeSlot: SaveSlotData;
  initialP1: FighterClassId;
  initialP2?: FighterClassId;
  onConfirm: (p1: FighterClassId, p2: FighterClassId) => void;
  onBack: () => void;
}

export function ClassSelectView({
  mode,
  activeSlot,
  initialP1,
  initialP2 = 'brawler',
  onConfirm,
  onBack,
}: ClassSelectViewProps) {
  const [p1Class, setP1Class] = useState<FighterClassId>(initialP1);
  const [p2Class, setP2Class] = useState<FighterClassId>(initialP2);
  const [editingSlot, setEditingSlot] = useState<'p1' | 'p2'>('p1');
  const [detailTab, setDetailTab] = useState<'combos' | 'skills'>('combos');

  const isVersus = mode === 'versus';
  const inspectedId = editingSlot === 'p2' && isVersus ? p2Class : p1Class;
  const inspectedDef = getClassDef(inspectedId);
  const mastery = activeSlot.classMastery[inspectedId];

  const modeLabel =
    mode === 'versus'
      ? '同屏双人对战 · 阵容选择'
      : mode === 'campaign'
      ? '主线闯关 · 职业选择'
      : mode === 'endless'
      ? '无限试炼 · 职业选择'
      : mode === 'boss_trial'
      ? '首领挑战 · 职业选择'
      : '自由练功房 · 职业选择';

  const handleSelectClass = (id: FighterClassId) => {
    if (isVersus && editingSlot === 'p2') {
      setP2Class(id);
    } else {
      setP1Class(id);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#090c12] text-[#f4f1ea] flex flex-col relative overflow-x-hidden">
      {/* Subtle Radial Glow */}
      <div
        className="fixed top-20 right-1/4 w-96 h-96 rounded-full blur-3xl opacity-10 pointer-events-none transition-colors duration-300"
        style={{ backgroundColor: inspectedDef.colors.accent }}
      />

      {/* Sub-header */}
      <header className="relative z-10 border-b border-white/[0.08] bg-[#090c12]/80 backdrop-blur-md px-4 sm:px-8 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/[0.05] border border-white/[0.08] text-slate-200 hover:bg-white/[0.1] hover:text-white text-sm cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              返回
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-white truncate">
                {modeLabel}
              </h1>
              <p className="text-xs text-slate-400">
                点击四大流派查看骨骼招式演示、属性分布与技能奥义
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onConfirm(p1Class, p2Class)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gradient-to-b from-rose-500 to-rose-600 text-white font-semibold text-sm shadow-[0_6px_20px_-4px_rgba(225,29,72,0.55),inset_0_1px_0_rgba(255,255,255,0.25)] hover:from-rose-400 hover:to-rose-500 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <Swords className="w-4 h-4" />
            {mode === 'campaign' ? '选择关卡' : '进入战场'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: 4 Class Roster Cards + 2P Slot Toggle */}
        <div className="lg:col-span-5 space-y-4">
          {isVersus && (
            <div className="grid grid-cols-2 gap-1.5 p-1 panel-obsidian rounded-xl">
              <button
                type="button"
                onClick={() => setEditingSlot('p1')}
                className={`py-2 px-3 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  editingSlot === 'p1'
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                P1 · {getClassDef(p1Class).name.split('·')[0].trim()}
              </button>
              <button
                type="button"
                onClick={() => setEditingSlot('p2')}
                className={`py-2 px-3 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  editingSlot === 'p2'
                    ? 'bg-cyan-400 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                P2 · {getClassDef(p2Class).name.split('·')[0].trim()}
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
            {PLAYABLE_CLASS_IDS.map((cid) => {
              const def = getClassDef(cid);
              const isSelectedP1 = p1Class === cid;
              const isSelectedP2 = isVersus && p2Class === cid;
              const isInspected = inspectedId === cid;

              return (
                <button
                  key={cid}
                  type="button"
                  onClick={() => handleSelectClass(cid)}
                  className={`relative text-left p-4 rounded-xl border transition-all cursor-pointer overflow-hidden ${
                    isInspected
                      ? 'panel-obsidian border-white/25 shadow-lg'
                      : 'bg-[#0e131c]/70 border-white/[0.07] hover:border-white/20'
                  }`}
                >
                  {isInspected && (
                    <div
                      className="absolute top-0 inset-x-0 h-[2px]"
                      style={{ backgroundColor: def.colors.accent }}
                    />
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-3 h-3 rounded-sm shrink-0"
                        style={{ backgroundColor: def.colors.accent }}
                      />
                      <span className="font-bold text-base text-white truncate">
                        {def.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs font-mono-num shrink-0">
                      {isSelectedP1 && (
                        <span className="text-amber-300 font-bold">P1</span>
                      )}
                      {isSelectedP2 && (
                        <span className="text-cyan-300 font-bold">P2</span>
                      )}
                    </div>
                  </div>

                  <div className="text-xs text-slate-400 mt-1.5 flex items-center gap-2">
                    <span>{def.title}</span>
                    <span aria-hidden="true">·</span>
                    <span>{def.roleTag}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {isVersus && (
            <div className="panel-obsidian rounded-xl p-4 flex items-center justify-around gap-4">
              <div className="flex flex-col items-center">
                <span className="text-xs text-amber-300 font-semibold mb-1">
                  P1 出战
                </span>
                <FighterPreviewCanvas
                  archetypeId={p1Class}
                  facing={1}
                  width={130}
                  height={130}
                  showcaseAttack={false}
                />
              </div>
              <span className="font-display text-2xl font-bold text-slate-500">
                VS
              </span>
              <div className="flex flex-col items-center">
                <span className="text-xs text-cyan-300 font-semibold mb-1">
                  P2 出战
                </span>
                <FighterPreviewCanvas
                  archetypeId={p2Class}
                  facing={-1}
                  width={130}
                  height={130}
                  showcaseAttack={false}
                />
              </div>
            </div>
          )}
        </div>

        {/* Right: Detailed Skeletal Showcase, Stats & Tabbed Move Lab */}
        <div className="lg:col-span-7 panel-obsidian rounded-2xl p-5 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-[230px_1fr] gap-6 items-center pb-6 border-b border-white/[0.08]">
            <div className="relative flex items-center justify-center bg-[#080b10]/90 border border-white/[0.06] rounded-xl py-2 overflow-hidden">
              <div
                className="absolute inset-0 opacity-15 pointer-events-none"
                style={{
                  background: `radial-gradient(circle at 50% 60%, ${inspectedDef.colors.accent}, transparent 70%)`,
                }}
              />
              <FighterPreviewCanvas
                archetypeId={inspectedId}
                facing={1}
                width={215}
                height={215}
                showcaseAttack={true}
              />
            </div>

            <div>
              <div className="text-xs text-slate-400 mb-1">
                {inspectedDef.roleTag}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                {inspectedDef.name}
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed mt-2">
                {inspectedDef.description}
              </p>

              {/* Segmented Attribute Pips */}
              <div className="grid grid-cols-2 gap-x-5 gap-y-2.5 mt-4 text-xs">
                <div className="flex items-center justify-between text-slate-300 py-1 border-b border-white/[0.06]">
                  <span className="text-slate-400">基础生命</span>
                  <span className="font-mono-num font-bold text-white">
                    {inspectedDef.stats.maxHp}
                  </span>
                </div>
                <PipMeter
                  label="爆发力"
                  value={inspectedDef.stats.powerRating}
                  color="#f43f5e"
                />
                <PipMeter
                  label="机动性"
                  value={inspectedDef.stats.speedRating}
                  color="#22d3ee"
                />
                <PipMeter
                  label="攻击距"
                  value={inspectedDef.stats.reachRating}
                  color="#10b981"
                />
              </div>

              <div className="mt-4 pt-3 border-t border-white/[0.07] flex flex-wrap items-center gap-4 text-xs text-slate-400 font-mono-num">
                <span>胜场 {mastery.wins}</span>
                <span aria-hidden="true">·</span>
                <span>最高连击 {mastery.highestCombo}</span>
                <span aria-hidden="true">·</span>
                <span>累计击破 {mastery.totalKOs}</span>
              </div>
            </div>
          </div>

          {/* Move-Lab Tab Bar */}
          <div className="pt-5">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div className="inline-flex items-center gap-1 p-1 bg-[#080b10]/90 border border-white/[0.06] rounded-lg">
                <button
                  type="button"
                  onClick={() => setDetailTab('combos')}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    detailTab === 'combos'
                      ? 'bg-slate-700/90 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  分支连招表
                </button>
                <button
                  type="button"
                  onClick={() => setDetailTab('skills')}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    detailTab === 'skills'
                      ? 'bg-slate-700/90 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  职业技能与奥义
                </button>
              </div>
              <span className="text-xs text-slate-500 hidden sm:inline">
                支持收招取消与180ms连段输入缓冲
              </span>
            </div>

            {detailTab === 'combos' ? (
              <div className="space-y-2.5 text-xs">
                {inspectedDef.comboTreeDisplay.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-4 p-3 rounded-lg bg-[#0a0e15]/80 border border-white/[0.05]"
                  >
                    <div>
                      <div className="font-semibold text-slate-100 text-sm">
                        {item.name}
                      </div>
                      <p className="text-slate-400 mt-0.5">{item.desc}</p>
                    </div>
                    <span className="keycap shrink-0">{item.input}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="bg-[#0a0e15]/80 border border-white/[0.06] rounded-xl p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-cyan-300 text-sm">
                      技能 1 · {inspectedDef.skillsDisplay.skill1.name}
                    </span>
                    <span className="font-mono-num text-slate-400">
                      冷却 {inspectedDef.skillsDisplay.skill1.cooldownSec}s
                    </span>
                  </div>
                  <p className="text-slate-300 mt-1.5 leading-relaxed">
                    {inspectedDef.skillsDisplay.skill1.desc}
                  </p>
                </div>

                <div className="bg-[#0a0e15]/80 border border-white/[0.06] rounded-xl p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-cyan-300 text-sm">
                      技能 2 · {inspectedDef.skillsDisplay.skill2.name}
                    </span>
                    <span className="font-mono-num text-slate-400">
                      冷却 {inspectedDef.skillsDisplay.skill2.cooldownSec}s
                    </span>
                  </div>
                  <p className="text-slate-300 mt-1.5 leading-relaxed">
                    {inspectedDef.skillsDisplay.skill2.desc}
                  </p>
                </div>

                <div className="bg-[#180d14]/80 border border-rose-500/35 rounded-xl p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-rose-400 text-sm">
                      觉醒奥义 · {inspectedDef.skillsDisplay.ultimate.name}
                    </span>
                    <span className="font-mono-num text-amber-300">
                      100% 能量释放
                    </span>
                  </div>
                  <p className="text-slate-300 mt-1.5 leading-relaxed">
                    {inspectedDef.skillsDisplay.ultimate.desc}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

function PipMeter({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2 py-1 border-b border-white/[0.06]">
      <span className="text-slate-400">{label}</span>
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <span
            key={n}
            className="w-3 h-1.5 rounded-[2px]"
            style={{
              backgroundColor: n <= value ? color : 'rgba(255,255,255,0.09)',
            }}
          />
        ))}
      </div>
    </div>
  );
}
