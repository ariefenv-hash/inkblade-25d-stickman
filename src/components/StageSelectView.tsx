import { ArrowLeft, Crown, Flame, Lock, Play, Star } from 'lucide-react';
import { useState } from 'react';
import {
  BOSS_TRIAL_REGISTRY,
  CHAPTER_REGISTRY,
  getAllImplementedStages,
} from '../game/data/stages';
import { BossTrialEntry, SaveSlotData, StageDef } from '../game/types';

interface StageSelectViewProps {
  activeSlot: SaveSlotData;
  onStartCampaignStage: (stage: StageDef) => void;
  onStartBossTrial: (boss: BossTrialEntry) => void;
  onStartEndless: () => void;
  onBack: () => void;
}

const STAGE_ART_MAP: Partial<Record<string, string>> = {
  bamboo: '/src/assets/images/wuxia_bamboo_stage_1795874335325.jpg',
  summit: '/src/assets/images/wuxia_summit_boss_1795874335858.jpg',
};

function formatClearTime(ms: number | null | undefined): string {
  if (ms == null) return '--:--';
  const sec = Math.floor(ms / 1000);
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(
    sec % 60
  ).padStart(2, '0')}`;
}

export function StageSelectView({
  activeSlot,
  onStartCampaignStage,
  onStartBossTrial,
  onStartEndless,
  onBack,
}: StageSelectViewProps) {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const totalChapter1Stars = getAllImplementedStages().reduce(
    (sum, s) => sum + (activeSlot.stageProgress[s.id]?.stars ?? 0),
    0
  );

  return (
    <div className="min-h-[100dvh] bg-[#090c12] text-[#f4f1ea] flex flex-col">
      <header className="border-b border-white/[0.08] bg-[#090c12]/80 backdrop-blur-md px-4 sm:px-8 py-4 sticky top-0 z-20">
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
                主线闯关 · 首领试炼 · 无限模式
              </h1>
              <p className="text-xs text-slate-400">
                当前存档：{activeSlot.profileName} · 第一章总星数{' '}
                <span className="font-mono-num text-amber-300">
                  {totalChapter1Stars} / {getAllImplementedStages().length * 3}
                </span>
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 space-y-10">
        {/* CHAPTERS (5 Playable Stages + Pre-reserved Future Chapters) */}
        {CHAPTER_REGISTRY.map((chapter) => (
          <section key={chapter.id} className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/[0.08] pb-2.5">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                  {chapter.title}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {chapter.description}
                </p>
              </div>
              <span className="text-xs text-slate-400">{chapter.subtitle}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {chapter.stages.map((stage) => {
                const isPlaceholder = Boolean(stage.isExtensiblePlaceholder);
                const unlocked =
                  !isPlaceholder &&
                  activeSlot.unlockedStages.includes(stage.id);
                const prog = activeSlot.stageProgress[stage.id];
                const isBossStage = Boolean(stage.bossConfig);
                const artSrc = STAGE_ART_MAP[stage.arenaTheme];
                const showArt = Boolean(artSrc && !failedImages[stage.id]);

                return (
                  <div
                    key={stage.id}
                    className={`relative rounded-xl border overflow-hidden flex flex-col justify-between transition-all ${
                      isPlaceholder
                        ? 'bg-[#0c1018]/65 border-white/[0.06] border-dashed opacity-75'
                        : unlocked
                        ? 'panel-obsidian hover:border-white/25'
                        : 'bg-[#0c1018]/80 border-white/[0.06] opacity-70'
                    }`}
                  >
                    {/* Atmospheric Stage Card Backdrop */}
                    {showArt && artSrc && (
                      <div className="relative h-24 w-full overflow-hidden border-b border-white/[0.06]">
                        <img
                          src={artSrc}
                          alt={stage.name}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({
                              ...prev,
                              [stage.id]: true,
                            }))
                          }
                          className="w-full h-full object-cover opacity-75"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#0e131c] via-[#0e131c]/45 to-transparent" />
                      </div>
                    )}

                    <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-400 mb-1.5">
                          <span>
                            {stage.subtitle} · {stage.difficultyLabel}
                          </span>
                          {isBossStage && (
                            <span className="inline-flex items-center gap-1 text-rose-400 font-semibold">
                              <Crown className="w-3.5 h-3.5" />
                              首领战
                            </span>
                          )}
                        </div>

                        <h3 className="text-lg font-bold text-white">
                          {stage.name}
                        </h3>
                        <p className="text-xs text-slate-400 leading-relaxed mt-1.5">
                          {stage.description}
                        </p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-white/[0.07] flex items-center justify-between gap-3">
                        {isPlaceholder ? (
                          <span className="text-xs text-slate-500">
                            已预留 StageDef 扩展接口
                          </span>
                        ) : unlocked ? (
                          <>
                            <div className="flex items-center gap-3">
                              <div className="flex items-center gap-0.5">
                                {[1, 2, 3].map((s) => (
                                  <Star
                                    key={s}
                                    className={`w-4 h-4 ${
                                      s <= (prog?.stars ?? 0)
                                        ? 'text-amber-400 fill-amber-400'
                                        : 'text-slate-700'
                                    }`}
                                  />
                                ))}
                              </div>
                              <span className="font-mono-num text-xs text-slate-400">
                                {formatClearTime(prog?.bestTimeMs)}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => onStartCampaignStage(stage)}
                              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-gradient-to-b from-rose-500 to-rose-600 text-white text-xs font-semibold hover:from-rose-400 hover:to-rose-500 transition-all cursor-pointer whitespace-nowrap"
                            >
                              <Play className="w-3.5 h-3.5" />
                              出战
                            </button>
                          </>
                        ) : (
                          <div className="flex items-center gap-1.5 text-xs text-slate-500">
                            <Lock className="w-3.5 h-3.5" />
                            <span>通关前置关卡解锁</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}

        {/* BOSS TRIALS & ENDLESS MODE GATEWAY */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
          <div className="lg:col-span-7 space-y-3">
            <h2 className="font-display text-xl font-bold text-white">
              首领讨伐接口 (Boss Trial Registry)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {BOSS_TRIAL_REGISTRY.map((boss) => {
                const cleared = activeSlot.bossTrialsCleared.includes(boss.id);
                return (
                  <div
                    key={boss.id}
                    className={`rounded-xl border p-4 flex flex-col justify-between ${
                      boss.isImplemented
                        ? 'panel-obsidian'
                        : 'bg-[#0c1018]/65 border-white/[0.06] border-dashed opacity-75'
                    }`}
                  >
                    <div>
                      <div className="text-xs text-slate-400">
                        {boss.bossTitle} · {boss.difficultyLabel}
                      </div>
                      <h3 className="text-base font-bold text-white mt-1">
                        {boss.bossName}
                      </h3>
                    </div>
                    <div className="mt-4 pt-3 border-t border-white/[0.07] flex items-center justify-between">
                      <span className="text-xs text-slate-400">
                        {cleared
                          ? '已讨伐'
                          : boss.isImplemented
                          ? '可直接挑战'
                          : '扩展预留'}
                      </span>
                      {boss.isImplemented && (
                        <button
                          type="button"
                          onClick={() => onStartBossTrial(boss)}
                          className="px-3.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold hover:bg-amber-400 cursor-pointer whitespace-nowrap transition-colors"
                        >
                          发起挑战
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-3">
            <h2 className="font-display text-xl font-bold text-white">
              无限试炼 (Endless Mode)
            </h2>
            <div className="panel-obsidian rounded-xl p-5 flex flex-col justify-between h-[calc(100%-2.25rem)]">
              <div>
                <div className="flex items-center gap-2 text-cyan-300 text-xs font-semibold mb-1.5">
                  <Flame className="w-4 h-4" />
                  动态波次生成 · 每5波首领降临
                </div>
                <p className="text-xs text-slate-300 leading-relaxed mt-1">
                  敌军随波数实时成长，每通过一波恢复部分生命值。挑战你的连击极限与生存波数，最高纪录将存入当前存档。
                </p>
                <div className="mt-4 pt-3 border-t border-white/[0.07] flex items-center gap-6 text-xs text-slate-400 font-mono-num">
                  <span>
                    最高波数：
                    <strong className="text-cyan-300">
                      {activeSlot.endlessBestWave} 波
                    </strong>
                  </span>
                  <span>
                    最高积分：
                    <strong className="text-amber-300">
                      {activeSlot.endlessBestScore}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={onStartEndless}
                  className="px-5 py-2.5 rounded-lg bg-cyan-500 text-slate-950 text-sm font-semibold hover:bg-cyan-400 transition-colors cursor-pointer whitespace-nowrap"
                >
                  进入无限试炼
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
