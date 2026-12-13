import {
  ArrowRight,
  BookOpen,
  Crown,
  Dumbbell,
  Flame,
  HardDrive,
  Swords,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AospRippleSurface } from './drop-in/components/AospRippleSurface';
import { Md3eThemePanel } from './components/Md3eThemePanel';
import { SceneLoadingOverlay } from './components/SceneLoadingOverlay';
import {
  buildMd3eTheme, loadMd3ePrefs, md3eCssVars, saveMd3ePrefs,
  type Md3ePrefs,
} from './theme/md3e';
import { md3eRippleProps } from './theme/ripple';
import { AmbientInkCanvas } from './components/AmbientInkCanvas';
import { ClassSelectView } from './components/ClassSelectView';
import { ControlsGuideModal } from './components/ControlsGuideModal';
import { FighterPreviewCanvas } from './components/FighterPreviewCanvas';
import { GameArena } from './components/GameArena';
import { SaveManagerModal } from './components/SaveManagerModal';
import { StageSelectView } from './components/StageSelectView';
import { PLAYABLE_CLASS_IDS, getClassDef } from './game/data/classes';
import {
  BOSS_TRIAL_REGISTRY,
  getAllImplementedStages,
} from './game/data/stages';
import { MatchStartConfig } from './game/engine/combatEngine';
import {
  applyMatchResultToSlot,
  createEmptySlot,
  getActiveSlotId,
  loadAllSaveSlots,
  saveAllSlots,
  setActiveSlotId,
} from './game/storage/saveSystem';
import {
  BossTrialEntry,
  FighterClassId,
  GameMode,
  GameSettings,
  MatchSummaryResult,
  SaveSlotData,
  StageDef,
} from './game/types';

type ScreenState = 'menu' | 'class_select' | 'stage_select' | 'arena';

const MENU_BACKDROP_SRC = '/src/assets/images/wuxia_menu_backdrop_1795874334477.jpg';

export default function App() {
  const [slots, setSlots] = useState<Record<1 | 2 | 3, SaveSlotData>>(() =>
    loadAllSaveSlots()
  );
  const [activeSlotId, setActiveSlotState] = useState<1 | 2 | 3>(() =>
    getActiveSlotId()
  );

  const activeSlot = slots[activeSlotId];

  const [screen, setScreen] = useState<ScreenState>('menu');
  const [pendingMode, setPendingMode] = useState<GameMode>('campaign');
  const [p1Class, setP1Class] = useState<FighterClassId>(
    () => activeSlot.selectedClass
  );
  const [p2Class, setP2Class] = useState<FighterClassId>('brawler');
  const [heroShowcaseClass, setHeroShowcaseClass] = useState<FighterClassId>(
    () => activeSlot.selectedClass
  );
  const [matchConfig, setMatchConfig] = useState<MatchStartConfig | null>(null);

  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showControlsModal, setShowControlsModal] = useState(false);
  const [bgFailed, setBgFailed] = useState(false);

  /* 主题层：偏好 → 色板派生 → CSS 变量 */
  const [md3e, setMd3e] = useState<Md3ePrefs>(() => loadMd3ePrefs());
  const theme = useMemo(() => buildMd3eTheme(md3e), [md3e]);
  const ripple = useMemo(() => md3eRippleProps(), [theme.primary]);
  const themeStyle = useMemo(
    () => ({ ...md3eCssVars(theme), '--ink-backdrop-opacity': String(md3e.backdropOpacity / 100) }) as React.CSSProperties,
    [theme, md3e.backdropOpacity]
  );
  /* 进入场景时按需初始化：主界面不常驻加载指示器 */
  const [sceneLoading, setSceneLoading] = useState(false);
  useEffect(() => {
    setSceneLoading(screen !== 'menu');
  }, [screen]);
  const finishSceneInit = useCallback(() => setSceneLoading(false), []);
  const sceneOverlay = sceneLoading
    ? <SceneLoadingOverlay theme={theme} onDone={finishSceneInit} />
    : null;

  const patchMd3e = useCallback((patch: Partial<Md3ePrefs>) => {
    setMd3e((prev) => {
      const next = { ...prev, ...patch };
      saveMd3ePrefs(next);
      return next;
    });
  }, []);

  const updateSlots = useCallback(
    (
      updater: (
        prev: Record<1 | 2 | 3, SaveSlotData>
      ) => Record<1 | 2 | 3, SaveSlotData>
    ) => {
      setSlots((prev) => {
        const next = updater(prev);
        saveAllSlots(next);
        return next;
      });
    },
    []
  );

  const handleUpdateSettings = useCallback(
    (patch: Partial<GameSettings>) => {
      updateSlots((prev) => ({
        ...prev,
        [activeSlotId]: {
          ...prev[activeSlotId],
          updatedAt: new Date().toISOString(),
          settings: {
            ...prev[activeSlotId].settings,
            ...patch,
          },
        },
      }));
    },
    [activeSlotId, updateSlots]
  );

  const handleMatchComplete = useCallback(
    (summary: MatchSummaryResult) => {
      updateSlots((prev) => ({
        ...prev,
        [activeSlotId]: applyMatchResultToSlot(
          prev[activeSlotId],
          p1Class,
          summary,
          matchConfig?.bossTrial?.id
        ),
      }));
    },
    [activeSlotId, matchConfig?.bossTrial?.id, p1Class, updateSlots]
  );

  const launchModeFlow = (mode: GameMode) => {
    setPendingMode(mode);
    setP1Class(activeSlot.selectedClass);
    setScreen('class_select');
  };

  const handleClassConfirm = (
    chosenP1: FighterClassId,
    chosenP2: FighterClassId
  ) => {
    setP1Class(chosenP1);
    setP2Class(chosenP2);
    updateSlots((prev) => ({
      ...prev,
      [activeSlotId]: {
        ...prev[activeSlotId],
        selectedClass: chosenP1,
      },
    }));

    if (pendingMode === 'campaign' || pendingMode === 'boss_trial') {
      setScreen('stage_select');
      return;
    }

    setMatchConfig({
      mode: pendingMode,
      p1Class: chosenP1,
      p2Class: chosenP2,
    });
    setScreen('arena');
  };

  const handleStartCampaignStage = (stage: StageDef) => {
    setMatchConfig({
      mode: 'campaign',
      p1Class,
      stageId: stage.id,
    });
    setScreen('arena');
  };

  const handleStartBossTrial = (boss: BossTrialEntry) => {
    setMatchConfig({
      mode: 'boss_trial',
      p1Class,
      bossTrial: boss,
    });
    setScreen('arena');
  };

  const handleStartEndless = () => {
    setMatchConfig({
      mode: 'endless',
      p1Class,
    });
    setScreen('arena');
  };

  const handleQuickPlay = (overrideClass?: FighterClassId) => {
    const chosenClass = overrideClass ?? activeSlot.selectedClass;
    const stages = getAllImplementedStages();
    const highestUnlocked =
      stages
        .slice()
        .reverse()
        .find((s) => activeSlot.unlockedStages.includes(s.id)) ?? stages[0];
    setP1Class(chosenClass);
    updateSlots((prev) => ({
      ...prev,
      [activeSlotId]: {
        ...prev[activeSlotId],
        selectedClass: chosenClass,
      },
    }));
    setMatchConfig({
      mode: 'campaign',
      p1Class: chosenClass,
      stageId: highestUnlocked.id,
    });
    setScreen('arena');
  };

  // =========================================================================
  // RENDER ACTIVE SCREEN
  // =========================================================================
  if (screen === 'arena' && matchConfig) {
    return (
      <>
      <GameArena
        key={`${matchConfig.mode}_${matchConfig.stageId ?? ''}_${matchConfig.bossTrial?.id ?? ''}_${matchConfig.p1Class}_${matchConfig.p2Class ?? ''}`}
        matchConfig={matchConfig}
        settings={activeSlot.settings}
        onUpdateSettings={handleUpdateSettings}
        onMatchComplete={handleMatchComplete}
        onNextStage={(nextId) => {
          setMatchConfig({
            mode: 'campaign',
            p1Class,
            stageId: nextId,
          });
        }}
        onExitToMenu={() => setScreen('menu')}
      />
      {sceneOverlay}
      </>
    );
  }

  if (screen === 'class_select') {
    return (
      <>
      <ClassSelectView
        mode={pendingMode}
        activeSlot={activeSlot}
        initialP1={p1Class}
        initialP2={p2Class}
        onConfirm={handleClassConfirm}
        onBack={() => setScreen('menu')}
      />
      {sceneOverlay}
      </>
    );
  }

  if (screen === 'stage_select') {
    return (
      <>
      <StageSelectView
        activeSlot={activeSlot}
        onStartCampaignStage={handleStartCampaignStage}
        onStartBossTrial={handleStartBossTrial}
        onStartEndless={handleStartEndless}
        onBack={() => setScreen('class_select')}
      />
      {sceneOverlay}
      </>
    );
  }

  const clearedStagesCount = Object.values(activeSlot.stageProgress).filter(
    (p) => p.cleared
  ).length;
  const totalStagesCount = getAllImplementedStages().length;
  const totalStars = Object.values(activeSlot.stageProgress).reduce(
    (sum, p) => sum + p.stars,
    0
  );
  const showcasedDef = getClassDef(heroShowcaseClass);

  return (
    <>
    <div
      className="relative min-h-[100dvh] bg-[#090c12] text-[#f4f1ea] flex flex-col overflow-x-hidden"
      style={themeStyle}
      data-md3e="on"
      data-md3e-variant={md3e.variant}
      data-md3e-dark={String(md3e.dark)}
      data-md3e-seed={md3e.seed}
    >
      {/* LAYERED ATMOSPHERIC BACKDROP */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        {!bgFailed ? (
          <img
            src={MENU_BACKDROP_SRC}
            alt="水墨武侠崖顶楼阁背景"
            referrerPolicy="no-referrer"
            onError={() => setBgFailed(true)}
            className="w-full h-full object-cover object-center scale-[1.02]"
            style={{ opacity: 'var(--ink-backdrop-opacity, .45)' }}
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#0f1726] via-[#090c12] to-[#1a1019]" />
        )}
        {/* Measured Scrims for High Text Legibility */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#090c12]/95 via-[#090c12]/78 to-[#090c12]/55" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090c12] via-transparent to-[#090c12]/80" />
        <div className="absolute inset-0 ink-grain-overlay" />
      </div>

      {/* FLOATING EMBER / INK WISPS */}
      <AmbientInkCanvas />

      {/* TOP NAVIGATION BAR (Strict 3-zone contract) */}
      <header className="relative z-20 border-b border-white/[0.08] bg-[#090c12]/72 backdrop-blur-md px-4 sm:px-8 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setScreen('menu');
            }}
            className="font-display text-2xl font-bold tracking-wider text-white whitespace-nowrap shrink-0"
          >
            墨影玄刃
          </a>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-300">
            <button
              type="button"
              onClick={() => launchModeFlow('campaign')}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-amber-400/70"
            >
              主线闯关
            </button>
            <button
              type="button"
              onClick={() => launchModeFlow('versus')}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-amber-400/70"
            >
              双人对战
            </button>
            <button
              type="button"
              onClick={() => setShowControlsModal(true)}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-amber-400/70"
            >
              操作指南
            </button>
            <button
              type="button"
              onClick={() => setShowSaveModal(true)}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-amber-400/70"
            >
              存档管理
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <AospRippleSurface
              role="button" tabIndex={0} ariaLabel="快速出战"
              onClick={() => handleQuickPlay()}
              className="m3-filled-btn !px-5 !py-2 !text-sm shrink-0"
              {...ripple}
            >
              快速出战
            </AospRippleSurface>
          </div>
        </div>
      </header>

      {/* MAIN MENU CONTENT */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-12">
        {/* HERO SPLIT */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="text-xs tracking-wide text-amber-200/85 flex flex-wrap items-center gap-2.5">
              <span>2.5D纵深骨骼格斗</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span>同屏双人对战</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span>多槽位本地存档</span>
            </div>

            <h1 className="font-display text-4xl sm:text-6xl font-bold text-white leading-[1.12] tracking-tight [text-wrap:balance] drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)]">
              水墨武侠火柴人，疾风连招破界而来
            </h1>

            <p className="text-sm sm:text-base text-slate-200/90 leading-relaxed max-w-2xl">
              依托2.5D纵深视角与高精度关节骨骼建模，呈现拳拳到肉的顿帧打击感、凌厉刀光与精准弹反机制。四大武道职业各具分支连招与觉醒奥义，支持单人五关试炼、无限挑战与同机双人对决。
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <AospRippleSurface
                role="button" tabIndex={0} ariaLabel="开启闯关冒险"
                onClick={() => launchModeFlow('campaign')}
                className="m3-filled-btn !px-6 !py-3"
                {...ripple}
              >
                <Swords className="w-4 h-4" />
                开启闯关冒险
              </AospRippleSurface>
              <button
                type="button"
                onClick={() => launchModeFlow('versus')}
                className="m3-tonal-btn !px-5 !py-3"
              >
                <Users className="w-4 h-4 text-cyan-300" />
                本地双人对战
              </button>
              <button
                type="button"
                onClick={() => setShowSaveModal(true)}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-lg bg-[#0e131c]/75 border border-white/10 text-slate-300 text-sm hover:text-white hover:border-white/25 transition-colors cursor-pointer whitespace-nowrap"
              >
                <HardDrive className="w-4 h-4 text-amber-300" />
                存档：{activeSlot.profileName}
              </button>
              <button
                type="button"
                onClick={() => setShowControlsModal(true)}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-lg bg-[#0e131c]/75 border border-white/10 text-slate-300 text-sm hover:text-white hover:border-white/25 transition-colors cursor-pointer whitespace-nowrap md:hidden"
              >
                <BookOpen className="w-4 h-4" />
                操作指南
              </button>
            </div>

            {/* Clean Tabular Progress Strip */}
            <div className="pt-5 border-t border-white/[0.08] grid grid-cols-3 gap-6 max-w-lg">
              <div>
                <div className="text-xs text-slate-400">主线关卡进度</div>
                <div className="font-mono-num text-xl font-bold text-white mt-1">
                  {clearedStagesCount} / {totalStagesCount} 关
                </div>
              </div>
              <div className="border-l border-white/[0.07] pl-5">
                <div className="text-xs text-slate-400">累计通关星数</div>
                <div className="font-mono-num text-xl font-bold text-amber-300 mt-1">
                  {totalStars} / {totalStagesCount * 3} ★
                </div>
              </div>
              <div className="border-l border-white/[0.07] pl-5">
                <div className="text-xs text-slate-400">无限试炼纪录</div>
                <div className="font-mono-num text-xl font-bold text-cyan-300 mt-1">
                  第 {activeSlot.endlessBestWave} 波
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: LIVE 2.5D SKELETAL PEDESTAL */}
          <div className="lg:col-span-5 panel-obsidian rounded-2xl p-5 sm:p-6 relative overflow-hidden">
            {/* Ambient class-colored radial spotlight */}
            <div
              className="absolute -top-16 -right-16 w-64 h-64 rounded-full blur-3xl opacity-20 pointer-events-none transition-colors duration-300"
              style={{ backgroundColor: showcasedDef.colors.accent }}
            />

            <div className="relative flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
              <div>
                <div className="text-xs text-slate-400">{showcasedDef.roleTag}</div>
                <div className="font-display text-xl font-bold text-white mt-0.5">
                  {showcasedDef.name}
                </div>
              </div>

              {/* Segmented Class Switcher */}
              <div className="flex items-center gap-1 p-1 bg-[#080b10]/90 border border-white/[0.06] rounded-lg">
                {PLAYABLE_CLASS_IDS.map((cid) => {
                  const short =
                    getClassDef(cid).name.split('·')[1]?.trim() ?? cid;
                  const active = heroShowcaseClass === cid;
                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => setHeroShowcaseClass(cid)}
                      className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-slate-700/90 text-white font-semibold shadow-sm'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {short}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="relative flex justify-center my-2">
              <FighterPreviewCanvas
                archetypeId={heroShowcaseClass}
                facing={1}
                width={260}
                height={235}
                showcaseAttack={true}
              />
            </div>

            <p className="text-xs text-slate-300/90 text-center leading-relaxed max-w-sm mx-auto">
              {showcasedDef.description}
            </p>

            {/* Quick Stat Strip + Direct Launch */}
            <div className="mt-4 pt-3.5 border-t border-white/[0.08] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs text-slate-400 font-mono-num">
                <span>
                  生命 <strong className="text-slate-100">{showcasedDef.stats.maxHp}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  爆发 <strong className="text-rose-300">{showcasedDef.stats.powerRating}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  机动 <strong className="text-cyan-300">{showcasedDef.stats.speedRating}</strong>
                </span>
              </div>

              <button
                type="button"
                onClick={() => handleQuickPlay(heroShowcaseClass)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 hover:text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                以此职业出战
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>

        {/* 主题设置 */}
        <Md3eThemePanel prefs={md3e} theme={theme} onChange={patchMd3e} />

        {/* GAME MODES DECK */}
        <section className="space-y-4">
          <div className="flex items-baseline justify-between border-b border-white/[0.08] pb-2.5">
            <h2 className="font-display text-2xl font-bold text-white">
              选择武道模式
            </h2>
            <span className="text-xs text-slate-400">
              全平台自适应 · 键盘与触控双支持
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <ModeCard
              icon={<Swords className="w-5 h-5 text-rose-400" />}
              accentLine="from-rose-500/70"
              title="主线闯关模式"
              meta="第一章五关 · 预留扩展"
              desc="从竹林演武场征战至天巅剑魔，体验多波次敌军、精锐压制与二阶段首领战。"
              cta="进入选关"
              onClick={() => launchModeFlow('campaign')}
            />
            <ModeCard
              icon={<Users className="w-5 h-5 text-amber-400" />}
              accentLine="from-amber-400/70"
              title="同屏双人对战"
              meta="本地1V1 · 无冲突双键位"
              desc="同一台设备即可与好友切磋四大职业连招、精准弹反与奥义，无需小键盘。"
              cta="双人对决"
              onClick={() => launchModeFlow('versus')}
            />
            <ModeCard
              icon={<Flame className="w-5 h-5 text-cyan-400" />}
              accentLine="from-cyan-400/70"
              title="无限试炼模式"
              meta="动态波次 · 挑战极限"
              desc="敌军强度随波数实时成长，每五波首领降临。冲击更高波次与最高连击分。"
              cta="开始试炼"
              onClick={() => launchModeFlow('endless')}
            />
            <ModeCard
              icon={<Crown className="w-5 h-5 text-emerald-400" />}
              accentLine="from-emerald-400/70"
              title="首领挑战 / 练功房"
              meta={`${BOSS_TRIAL_REGISTRY.filter((b) => b.isImplemented).length}名首领 · 自由练招`}
              desc="直接讨伐强力首领，或进入练功房自由测试浮空追击与各职业分支连段。"
              cta="练功房"
              secondaryCta="首领挑战"
              onClick={() => launchModeFlow('training')}
              onSecondaryClick={() => launchModeFlow('boss_trial')}
            />
          </div>
        </section>
      </main>

      {/* CLEAN FOOTER */}
      <footer className="relative z-10 border-t border-white/[0.07] bg-[#090c12]/80 backdrop-blur-sm px-4 sm:px-8 py-4 text-xs text-slate-400">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <span>墨影玄刃 · 2.5D骨骼动作格斗</span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setShowControlsModal(true)}
              className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              出招与键位说明
            </button>
            <button
              type="button"
              onClick={() => launchModeFlow('training')}
              className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
            >
              <Dumbbell className="w-3.5 h-3.5" />
              练功房
            </button>
          </div>
        </div>
      </footer>

      {/* MODALS */}
      {showSaveModal && (
        <SaveManagerModal
          slots={slots}
          activeSlotId={activeSlotId}
          onSelectSlot={(id) => {
            setActiveSlotState(id);
            setActiveSlotId(id);
            setP1Class(slots[id].selectedClass);
            setHeroShowcaseClass(slots[id].selectedClass);
          }}
          onRenameSlot={(id, name) => {
            updateSlots((prev) => ({
              ...prev,
              [id]: {
                ...prev[id],
                profileName: name,
                updatedAt: new Date().toISOString(),
              },
            }));
          }}
          onImportSlot={(id, imported) => {
            updateSlots((prev) => ({
              ...prev,
              [id]: imported,
            }));
            if (id === activeSlotId) {
              setP1Class(imported.selectedClass);
              setHeroShowcaseClass(imported.selectedClass);
            }
          }}
          onResetSlot={(id) => {
            updateSlots((prev) => ({
              ...prev,
              [id]: createEmptySlot(id),
            }));
          }}
          onClose={() => setShowSaveModal(false)}
        />
      )}

      {showControlsModal && (
        <ControlsGuideModal onClose={() => setShowControlsModal(false)} />
      )}
    </div>
    {sceneOverlay}
    </>
  );
}

interface ModeCardProps {
  icon: React.ReactNode;
  accentLine: string;
  title: string;
  meta: string;
  desc: string;
  cta: string;
  secondaryCta?: string;
  onClick: () => void;
  onSecondaryClick?: () => void;
}

function ModeCard({
  icon,
  accentLine,
  title,
  meta,
  desc,
  cta,
  secondaryCta,
  onClick,
  onSecondaryClick,
}: ModeCardProps) {
  return (
    <div className="group relative panel-obsidian rounded-xl p-5 flex flex-col justify-between overflow-hidden hover:-translate-y-0.5 hover:border-white/20 transition-all duration-200">
      {/* Subtle top-edge highlight line */}
      <div
        className={`absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r ${accentLine} to-transparent opacity-70 group-hover:opacity-100 transition-opacity`}
      />

      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="p-2 rounded-lg bg-white/[0.04] border border-white/[0.06]">
            {icon}
          </div>
          <span className="text-xs text-slate-400">{meta}</span>
        </div>
        <h3 className="text-lg font-bold text-white">{title}</h3>
        <p className="text-xs text-slate-400 leading-relaxed mt-2">{desc}</p>
      </div>

      <div className="mt-5 flex items-center gap-2">
        <button
          type="button"
          onClick={onClick}
          className="m3-tonal-btn flex-1 !px-3.5 !py-2 !text-xs"
        >
          {cta}
        </button>
        {secondaryCta && onSecondaryClick && (
          <button
            type="button"
            onClick={onSecondaryClick}
            className="px-3.5 py-2 rounded-lg bg-amber-500/18 border border-amber-400/35 text-amber-200 text-xs font-semibold hover:bg-amber-500/28 transition-colors cursor-pointer whitespace-nowrap"
          >
            {secondaryCta}
          </button>
        )}
      </div>
    </div>
  );
}
