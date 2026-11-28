import {
  Pause,
  Play,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
  Gamepad2,
  ChevronRight,
  Home,
  BookOpen,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getClassDef } from '../game/data/classes';
import { getAllImplementedStages } from '../game/data/stages';
import { audioEngine } from '../game/engine/audio';
import {
  CombatWorldState,
  MatchStartConfig,
  createCombatWorld,
  stepCombatWorld,
} from '../game/engine/combatEngine';
import { renderArenaScene } from '../game/engine/renderer';
import {
  FighterEntity,
  GameSettings,
  InputSnapshot,
  MatchSummaryResult,
} from '../game/types';

interface GameArenaProps {
  matchConfig: MatchStartConfig;
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onMatchComplete: (summary: MatchSummaryResult) => void;
  onNextStage?: (nextStageId: string) => void;
  onExitToMenu: () => void;
}

interface HudSnapshot {
  p1: {
    name: string;
    hp: number;
    maxHp: number;
    stamina: number;
    maxStamina: number;
    energy: number;
    combo: number;
    maxCombo: number;
    s1Cd: number;
    s2Cd: number;
    s1Name: string;
    s2Name: string;
    ultName: string;
    accent: string;
  } | null;
  p2OrBoss: {
    name: string;
    hp: number;
    maxHp: number;
    stamina: number;
    maxStamina: number;
    energy: number;
    guardGauge: number;
    maxGuardGauge: number;
    isBoss: boolean;
    bossPhase: 1 | 2;
    combo: number;
    accent: string;
  } | null;
  waveIndex: number;
  totalWaves: number;
  enemiesAlive: number;
  elapsedMs: number;
  endlessScore: number;
  bannerText: string;
  bannerVisible: boolean;
}

interface TouchInputState {
  moveX: number;
  moveZ: number;
  jump: boolean;
  light: boolean;
  heavy: boolean;
  dashGuard: boolean;
  skill1: boolean;
  skill2: boolean;
  ultimate: boolean;
}

function createEmptyTouch(): TouchInputState {
  return {
    moveX: 0,
    moveZ: 0,
    jump: false,
    light: false,
    heavy: false,
    dashGuard: false,
    skill1: false,
    skill2: false,
    ultimate: false,
  };
}

function getComboRank(hits: number): { rank: string; color: string; glow: string } {
  if (hits >= 25) return { rank: 'SSS', color: 'text-rose-400', glow: 'shadow-[0_0_24px_rgba(244,63,94,0.35)] border-rose-500/40' };
  if (hits >= 16) return { rank: 'SS', color: 'text-amber-300', glow: 'shadow-[0_0_20px_rgba(251,191,36,0.3)] border-amber-500/40' };
  if (hits >= 10) return { rank: 'S', color: 'text-cyan-300', glow: 'shadow-[0_0_16px_rgba(34,211,238,0.28)] border-cyan-500/35' };
  if (hits >= 6) return { rank: 'A', color: 'text-emerald-300', glow: 'border-emerald-500/30' };
  if (hits >= 3) return { rank: 'B', color: 'text-slate-100', glow: 'border-slate-500/30' };
  return { rank: 'C', color: 'text-slate-400', glow: 'border-slate-700/60' };
}

function formatMs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function GameArena({
  matchConfig,
  settings,
  onUpdateSettings,
  onMatchComplete,
  onNextStage,
  onExitToMenu,
}: GameArenaProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<CombatWorldState | null>(null);
  const keysDownRef = useRef<Set<string>>(new Set());
  const keysJustPressedRef = useRef<Set<string>>(new Set());
  const touchP1Ref = useRef<TouchInputState>(createEmptyTouch());
  const touchP1JustRef = useRef<Set<keyof TouchInputState>>(new Set());
  const touchP2Ref = useRef<TouchInputState>(createEmptyTouch());
  const touchP2JustRef = useRef<Set<keyof TouchInputState>>(new Set());
  const summaryDispatchedRef = useRef(false);

  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const [showMoveList, setShowMoveList] = useState(false);
  const [summary, setSummary] = useState<MatchSummaryResult | null>(null);
  const [hud, setHud] = useState<HudSnapshot>({
    p1: null,
    p2OrBoss: null,
    waveIndex: 0,
    totalWaves: 1,
    enemiesAlive: 0,
    elapsedMs: 0,
    endlessScore: 0,
    bannerText: '',
    bannerVisible: false,
  });

  const [isTouchDevice, setIsTouchDevice] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      'ontouchstart' in window
    );
  });

  const showTouchControls =
    settings.controlScheme === 'touch' ||
    (settings.controlScheme === 'auto' && isTouchDevice);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    audioEngine.setVolume(settings.masterVolume);
    audioEngine.setMuted(settings.muted);
  }, [settings.masterVolume, settings.muted]);

  const initWorld = useCallback(() => {
    worldRef.current = createCombatWorld(matchConfig, settings.screenShake);
    summaryDispatchedRef.current = false;
    setSummary(null);
    setPaused(false);
    pausedRef.current = false;
  }, [matchConfig, settings.screenShake]);

  useEffect(() => {
    initWorld();
  }, [initWorld]);

  // Keyboard Listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (
        [
          'Space',
          'ArrowUp',
          'ArrowDown',
          'ArrowLeft',
          'ArrowRight',
        ].includes(code)
      ) {
        e.preventDefault();
      }
      if (code === 'Escape' || code === 'KeyP') {
        if (!summaryDispatchedRef.current) {
          setPaused((prev) => !prev);
        }
        return;
      }
      if (!keysDownRef.current.has(code)) {
        keysJustPressedRef.current.add(code);
      }
      keysDownRef.current.add(code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysDownRef.current.delete(e.code);
    };

    const onBlur = () => {
      keysDownRef.current.clear();
      keysJustPressedRef.current.clear();
    };

    const onTouchDetect = () => setIsTouchDevice(true);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('touchstart', onTouchDetect, { once: true });

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('touchstart', onTouchDetect);
    };
  }, []);

  // Main Animation & Physics Loop + ResizeObserver
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let viewW = container.clientWidth || 1280;
    let viewH = container.clientHeight || 720;

    const updateSize = () => {
      if (!container || !canvas) return;
      const rect = container.getBoundingClientRect();
      viewW = Math.max(320, Math.floor(rect.width));
      viewH = Math.max(240, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(viewW * dpr);
      canvas.height = Math.floor(viewH * dpr);
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(container);

    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAcc = 0;

    const readInputs = (): {
      p1: InputSnapshot;
      p2: InputSnapshot | null;
    } => {
      const down = keysDownRef.current;
      const just = keysJustPressedRef.current;
      const isVersus = matchConfig.mode === 'versus';

      const tp1 = touchP1Ref.current;
      const jp1 = touchP1JustRef.current;

      // P1 Move
      let p1MoveX = tp1.moveX;
      let p1MoveZ = tp1.moveZ;
      if (down.has('KeyA') || (!isVersus && down.has('ArrowLeft'))) p1MoveX -= 1;
      if (down.has('KeyD') || (!isVersus && down.has('ArrowRight'))) p1MoveX += 1;
      if (down.has('KeyW') || (!isVersus && down.has('ArrowUp'))) p1MoveZ -= 1;
      if (down.has('KeyS') || (!isVersus && down.has('ArrowDown'))) p1MoveZ += 1;

      const p1: InputSnapshot = {
        moveX: Math.max(-1, Math.min(1, p1MoveX)),
        moveZ: Math.max(-1, Math.min(1, p1MoveZ)),
        jumpPressed:
          just.has('Space') ||
          just.has('KeyC') ||
          jp1.has('jump'),
        lightPressed:
          just.has('KeyF') ||
          (!isVersus && just.has('KeyJ')) ||
          jp1.has('light'),
        heavyPressed:
          just.has('KeyG') ||
          (!isVersus && just.has('KeyK')) ||
          jp1.has('heavy'),
        dashGuardPressed:
          just.has('KeyH') ||
          (!isVersus && just.has('KeyL')) ||
          jp1.has('dashGuard'),
        dashGuardHeld:
          down.has('KeyH') ||
          (!isVersus && down.has('KeyL')) ||
          tp1.dashGuard,
        skill1Pressed:
          just.has('KeyR') ||
          (!isVersus && just.has('KeyU')) ||
          jp1.has('skill1'),
        skill2Pressed:
          just.has('KeyT') ||
          (!isVersus && just.has('KeyI')) ||
          jp1.has('skill2'),
        ultimatePressed:
          just.has('KeyY') ||
          (!isVersus && just.has('KeyO')) ||
          jp1.has('ultimate'),
      };

      let p2: InputSnapshot | null = null;
      if (isVersus) {
        const tp2 = touchP2Ref.current;
        const jp2 = touchP2JustRef.current;
        let p2MoveX = tp2.moveX;
        let p2MoveZ = tp2.moveZ;
        if (down.has('ArrowLeft')) p2MoveX -= 1;
        if (down.has('ArrowRight')) p2MoveX += 1;
        if (down.has('ArrowUp')) p2MoveZ -= 1;
        if (down.has('ArrowDown')) p2MoveZ += 1;

        p2 = {
          moveX: Math.max(-1, Math.min(1, p2MoveX)),
          moveZ: Math.max(-1, Math.min(1, p2MoveZ)),
          jumpPressed:
            just.has('KeyM') || just.has('Numpad0') || jp2.has('jump'),
          lightPressed:
            just.has('KeyJ') || just.has('Numpad1') || jp2.has('light'),
          heavyPressed:
            just.has('KeyK') || just.has('Numpad2') || jp2.has('heavy'),
          dashGuardPressed:
            just.has('KeyL') || just.has('Numpad3') || jp2.has('dashGuard'),
          dashGuardHeld:
            down.has('KeyL') || down.has('Numpad3') || tp2.dashGuard,
          skill1Pressed:
            just.has('KeyU') || just.has('Numpad4') || jp2.has('skill1'),
          skill2Pressed:
            just.has('KeyI') || just.has('Numpad5') || jp2.has('skill2'),
          ultimatePressed:
            just.has('KeyO') || just.has('Numpad6') || jp2.has('ultimate'),
        };
      }

      just.clear();
      jp1.clear();
      touchP2JustRef.current.clear();

      return { p1, p2 };
    };

    const tick = (now: number) => {
      const dtMs = Math.min(34, Math.max(1, now - lastTime));
      lastTime = now;
      const world = worldRef.current;

      if (world) {
        world.screenShakeEnabled = settings.screenShake;

        if (!pausedRef.current) {
          const { p1, p2 } = readInputs();
          stepCombatWorld(world, dtMs, p1, p2, viewW, viewH);

          if (world.matchEnded && world.summary && !summaryDispatchedRef.current) {
            summaryDispatchedRef.current = true;
            setSummary(world.summary);
            onMatchComplete(world.summary);
          }
        }

        // Render 2.5D Arena
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        ctx.save();
        ctx.scale(dpr, dpr);
        renderArenaScene({
          ctx,
          viewW,
          viewH,
          theme: world.theme,
          timeMs: world.timeMs,
          camera: world.camera,
          fighters: world.fighters,
          projectiles: world.projectiles,
          particles: world.particles,
          floatingTexts: world.floatingTexts,
        });
        ctx.restore();

        // Sync React HUD at ~20Hz
        hudSyncAcc += dtMs;
        if (hudSyncAcc >= 48) {
          hudSyncAcc = 0;
          setHud(extractHudSnapshot(world));
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [matchConfig, onMatchComplete, settings.screenShake]);

  // Compute Next Stage ID if Campaign Victory
  const nextStageId = (() => {
    if (
      !summary?.victory ||
      matchConfig.mode !== 'campaign' ||
      !matchConfig.stageId
    ) {
      return null;
    }
    const stages = getAllImplementedStages();
    const idx = stages.findIndex((s) => s.id === matchConfig.stageId);
    if (idx >= 0 && idx + 1 < stages.length) {
      return stages[idx + 1].id;
    }
    return null;
  })();

  const p1ClassDef = getClassDef(matchConfig.p1Class);

  // Touch trigger helpers
  const triggerTouchAction = (
    slot: 'p1' | 'p2',
    key: keyof TouchInputState,
    pressed: boolean
  ) => {
    const ref = slot === 'p1' ? touchP1Ref : touchP2Ref;
    const justRef = slot === 'p1' ? touchP1JustRef : touchP2JustRef;
    if (typeof key === 'string' && key !== 'moveX' && key !== 'moveZ') {
      if (pressed && !ref.current[key]) {
        justRef.current.add(key);
      }
      ref.current[key] = pressed;
    }
  };

  const comboInfo = getComboRank(hud.p1?.combo ?? 0);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[100dvh] bg-[#0b0e14] overflow-hidden touch-none-select select-none"
    >
      {/* 2.5D Game Canvas */}
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
      />

      {/* TOP FIGHTING GAME HUD */}
      <div className="absolute top-0 inset-x-0 z-20 px-3 sm:px-6 pt-2.5 sm:pt-4 pointer-events-none">
        <div className="max-w-7xl mx-auto grid grid-cols-[1fr_auto_1fr] items-start gap-2 sm:gap-5">
          {/* LEFT: P1 METERS */}
          <div className="panel-obsidian rounded-xl p-2.5 sm:p-3.5 relative overflow-hidden">
            <div
              className="absolute top-0 inset-x-0 h-[2px]"
              style={{
                background: `linear-gradient(90deg, ${hud.p1?.accent ?? '#22d3ee'}, transparent)`,
              }}
            />
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0 shadow-[0_0_8px_currentColor]"
                  style={{
                    backgroundColor: hud.p1?.accent ?? '#22d3ee',
                    color: hud.p1?.accent ?? '#22d3ee',
                  }}
                />
                <span className="text-xs sm:text-sm font-bold text-slate-100 truncate tracking-wide">
                  {hud.p1?.name ?? p1ClassDef.name}
                </span>
              </div>
              <span className="font-mono-num text-xs text-slate-300 shrink-0">
                {Math.ceil(hud.p1?.hp ?? 0)}{' '}
                <span className="text-slate-500">/ {hud.p1?.maxHp ?? 0}</span>
              </span>
            </div>

            {/* P1 HP Bar with Delayed Trailing Damage Drain */}
            <div className="relative h-3 sm:h-3.5 bg-[#070a10] rounded-md overflow-hidden border border-white/10 shadow-inner">
              <div
                className="absolute inset-y-0 left-0 bg-amber-300/75 transition-[width] duration-700 ease-out delay-150"
                style={{
                  width: `${hud.p1 ? Math.max(0, (hud.p1.hp / hud.p1.maxHp) * 100) : 100}%`,
                }}
              />
              <div
                className="relative h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-400 transition-[width] duration-75"
                style={{
                  width: `${hud.p1 ? Math.max(0, (hud.p1.hp / hud.p1.maxHp) * 100) : 100}%`,
                }}
              />
              <div className="absolute inset-0 pointer-events-none bg-[repeating-linear-gradient(90deg,transparent,transparent_19.6%,rgba(7,10,16,0.45)_19.6%,rgba(7,10,16,0.45)_20%)]" />
            </div>

            {/* Stamina + Energy */}
            <div className="grid grid-cols-2 gap-2 mt-2">
              <div className="h-1.5 bg-[#070a10] rounded-sm overflow-hidden border border-white/5">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-amber-300 transition-[width] duration-75"
                  style={{
                    width: `${
                      hud.p1
                        ? (hud.p1.stamina / hud.p1.maxStamina) * 100
                        : 100
                    }%`,
                  }}
                />
              </div>
              <div
                className={`h-1.5 bg-[#070a10] rounded-sm overflow-hidden border transition-shadow ${
                  (hud.p1?.energy ?? 0) >= 100
                    ? 'border-rose-400/60 shadow-[0_0_10px_rgba(244,63,94,0.55)]'
                    : 'border-white/5'
                }`}
              >
                <div
                  className={`h-full transition-all duration-100 ${
                    (hud.p1?.energy ?? 0) >= 100
                      ? 'bg-gradient-to-r from-rose-500 to-amber-300'
                      : 'bg-gradient-to-r from-sky-500 to-cyan-300'
                  }`}
                  style={{ width: `${hud.p1?.energy ?? 0}%` }}
                />
              </div>
            </div>

            {/* Skill Cooldowns & Ultimate Ready */}
            <div className="hidden sm:flex items-center justify-between gap-2 mt-2 text-[11px] text-slate-400 font-mono-num">
              <span className={hud.p1 && hud.p1.s1Cd <= 0 ? 'text-cyan-300' : ''}>
                技1 {hud.p1?.s1Name} ·{' '}
                {hud.p1 && hud.p1.s1Cd > 0
                  ? `${(hud.p1.s1Cd / 1000).toFixed(1)}s`
                  : '就绪'}
              </span>
              <span className={hud.p1 && hud.p1.s2Cd <= 0 ? 'text-cyan-300' : ''}>
                技2 {hud.p1?.s2Name} ·{' '}
                {hud.p1 && hud.p1.s2Cd > 0
                  ? `${(hud.p1.s2Cd / 1000).toFixed(1)}s`
                  : '就绪'}
              </span>
              <span
                className={
                  (hud.p1?.energy ?? 0) >= 100
                    ? 'text-amber-300 font-bold'
                    : 'text-slate-500'
                }
              >
                {(hud.p1?.energy ?? 0) >= 100
                  ? '奥义就绪'
                  : `奥义 ${Math.floor(hud.p1?.energy ?? 0)}%`}
              </span>
            </div>
          </div>

          {/* CENTER: TIMER / WAVE / CONTROLS */}
          <div className="flex flex-col items-center gap-1.5 pointer-events-auto">
            <div className="panel-obsidian rounded-xl px-3.5 sm:px-5 py-1.5 text-center">
              <div className="text-[11px] text-amber-200/80 whitespace-nowrap font-medium tracking-wide">
                {matchConfig.mode === 'versus'
                  ? '本地双人对战'
                  : matchConfig.mode === 'endless'
                  ? `无限第 ${hud.waveIndex + 1} 波 · ${hud.endlessScore} 分`
                  : matchConfig.mode === 'training'
                  ? '自由练功房'
                  : matchConfig.mode === 'boss_trial'
                  ? '首领试炼'
                  : `第 ${hud.waveIndex + 1}/${hud.totalWaves} 波`}
              </div>
              <div className="font-mono-num text-base sm:text-xl font-bold text-slate-50 leading-tight tracking-wider">
                {formatMs(hud.elapsedMs)}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                title="暂停 (Esc)"
                className="p-2 rounded-lg panel-obsidian text-slate-200 hover:text-white hover:border-white/20 transition-colors cursor-pointer"
              >
                {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ muted: !settings.muted })}
                title={settings.muted ? '开启音效' : '静音'}
                className="p-2 rounded-lg panel-obsidian text-slate-200 hover:text-white hover:border-white/20 transition-colors cursor-pointer"
              >
                {settings.muted ? (
                  <VolumeX className="w-4 h-4 text-rose-400" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    controlScheme: showTouchControls ? 'keyboard' : 'touch',
                  })
                }
                title="切换虚拟触控按键"
                className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                  showTouchControls
                    ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200 shadow-[0_0_12px_rgba(34,211,238,0.25)]'
                    : 'panel-obsidian text-slate-200 hover:text-white hover:border-white/20'
                }`}
              >
                <Gamepad2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowMoveList((v) => !v)}
                title="查看出招表"
                className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                  showMoveList
                    ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                    : 'panel-obsidian text-slate-200 hover:text-white hover:border-white/20'
                }`}
              >
                <BookOpen className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* RIGHT: P2 OR BOSS / WAVE OPPONENT METERS */}
          <div className="panel-obsidian rounded-xl p-2.5 sm:p-3.5 relative overflow-hidden">
            {hud.p2OrBoss ? (
              <>
                <div
                  className="absolute top-0 inset-x-0 h-[2px]"
                  style={{
                    background: `linear-gradient(270deg, ${hud.p2OrBoss.accent}, transparent)`,
                  }}
                />
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-mono-num text-xs text-slate-300 shrink-0">
                    {Math.ceil(hud.p2OrBoss.hp)}{' '}
                    <span className="text-slate-500">/ {hud.p2OrBoss.maxHp}</span>
                  </span>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs sm:text-sm font-bold text-slate-100 truncate tracking-wide">
                      {hud.p2OrBoss.name}
                    </span>
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0 shadow-[0_0_8px_currentColor]"
                      style={{
                        backgroundColor: hud.p2OrBoss.accent,
                        color: hud.p2OrBoss.accent,
                      }}
                    />
                  </div>
                </div>
                {/* Right HP Bar with Delayed Trailing Damage Drain */}
                <div className="relative h-3 sm:h-3.5 bg-[#070a10] rounded-md overflow-hidden border border-white/10 shadow-inner">
                  <div
                    className="absolute inset-y-0 right-0 bg-amber-300/75 transition-[width] duration-700 ease-out delay-150"
                    style={{
                      width: `${Math.max(
                        0,
                        (hud.p2OrBoss.hp / hud.p2OrBoss.maxHp) * 100
                      )}%`,
                    }}
                  />
                  <div
                    className="relative h-full bg-gradient-to-l from-rose-500 via-red-500 to-orange-400 transition-[width] duration-75 ml-auto"
                    style={{
                      width: `${Math.max(
                        0,
                        (hud.p2OrBoss.hp / hud.p2OrBoss.maxHp) * 100
                      )}%`,
                    }}
                  />
                  <div className="absolute inset-0 pointer-events-none bg-[repeating-linear-gradient(90deg,transparent,transparent_19.6%,rgba(7,10,16,0.45)_19.6%,rgba(7,10,16,0.45)_20%)]" />
                </div>
                <div className="flex items-center justify-between gap-2 mt-2 text-[11px] text-slate-400">
                  <span
                    className={
                      hud.p2OrBoss.isBoss && hud.p2OrBoss.bossPhase === 2
                        ? 'text-rose-300 font-semibold'
                        : ''
                    }
                  >
                    {hud.p2OrBoss.isBoss
                      ? hud.p2OrBoss.bossPhase === 2
                        ? '二阶段 · 绯红觉醒'
                        : '一阶段 · 破防条'
                      : '纵深 · 护体架势'}
                  </span>
                  <div className="w-24 sm:w-32 h-1.5 bg-[#070a10] rounded-sm overflow-hidden border border-white/5">
                    <div
                      className="h-full bg-gradient-to-l from-amber-400 to-yellow-300 ml-auto transition-[width] duration-75"
                      style={{
                        width: `${
                          (hud.p2OrBoss.guardGauge /
                            hud.p2OrBoss.maxGuardGauge) *
                          100
                        }%`,
                      }}
                    />
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-end justify-center h-full py-1">
                <span className="text-xs text-slate-400">当前波次敌军</span>
                <span className="font-mono-num text-lg sm:text-xl font-bold text-rose-400 mt-0.5">
                  剩余 {hud.enemiesAlive} 名
                </span>
              </div>
            )}
          </div>
        </div>

        {/* COMBO COUNTER CALLOUT */}
        {hud.p1 && hud.p1.combo >= 2 && (
          <div className="max-w-7xl mx-auto mt-3 flex justify-start">
            <div
              className={`panel-obsidian rounded-xl px-4 py-2 inline-flex items-baseline gap-2.5 border ${comboInfo.glow}`}
            >
              <span
                className={`font-display text-2xl sm:text-3xl font-bold tracking-wider ${comboInfo.color}`}
              >
                {comboInfo.rank}
              </span>
              <span className="font-mono-num text-xl sm:text-2xl font-bold text-white">
                {hud.p1.combo}
              </span>
              <span className="text-xs text-slate-300 tracking-wide">连击</span>
            </div>
          </div>
        )}
      </div>

      {/* WAVE / BOSS PHASE BANNER */}
      {hud.bannerVisible && hud.bannerText && (
        <div className="absolute top-28 sm:top-32 inset-x-0 z-20 flex justify-center pointer-events-none px-4">
          <div className="panel-obsidian border-y border-amber-400/45 px-8 py-2.5 rounded-xl shadow-[0_18px_40px_rgba(0,0,0,0.75)]">
            <p className="font-display text-lg sm:text-2xl font-bold tracking-widest text-amber-200 text-center">
              {hud.bannerText}
            </p>
          </div>
        </div>
      )}

      {/* MOVE LIST QUICK DRAWER */}
      {showMoveList && (
        <div className="absolute top-28 right-4 z-30 w-80 sm:w-88 panel-obsidian rounded-2xl p-4 sm:p-5 shadow-2xl">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/10">
            <h3 className="text-sm font-bold text-slate-100">
              {p1ClassDef.name} · 连招与技能
            </h3>
            <button
              type="button"
              onClick={() => setShowMoveList(false)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer px-2 py-1 rounded hover:bg-white/5"
            >
              关闭
            </button>
          </div>
          <div className="space-y-2.5 text-xs">
            {p1ClassDef.comboTreeDisplay.map((m) => (
              <div key={m.name} className="border-b border-white/8 pb-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-cyan-300">{m.name}</span>
                  <span className="keycap text-[11px]">{m.input}</span>
                </div>
                <p className="text-slate-400 mt-1 leading-relaxed">{m.desc}</p>
              </div>
            ))}
            <div className="pt-1 space-y-1.5 text-slate-300">
              <div>
                <span className="text-amber-300 font-semibold">
                  技能1 · {p1ClassDef.skillsDisplay.skill1.name}
                </span>
                <p className="text-slate-400 mt-0.5 leading-relaxed">
                  {p1ClassDef.skillsDisplay.skill1.desc}
                </p>
              </div>
              <div>
                <span className="text-amber-300 font-semibold">
                  技能2 · {p1ClassDef.skillsDisplay.skill2.name}
                </span>
                <p className="text-slate-400 mt-0.5 leading-relaxed">
                  {p1ClassDef.skillsDisplay.skill2.desc}
                </p>
              </div>
              <div>
                <span className="text-rose-400 font-semibold">
                  奥义 · {p1ClassDef.skillsDisplay.ultimate.name}
                </span>
                <p className="text-slate-400 mt-0.5 leading-relaxed">
                  {p1ClassDef.skillsDisplay.ultimate.desc}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM KEYBOARD HINT BAR (Desktop when touch controls hidden) */}
      {!showTouchControls && settings.showMoveHints && (
        <div className="absolute bottom-3 inset-x-0 z-10 flex justify-center px-4 pointer-events-none">
          <div className="panel-obsidian rounded-xl px-4 py-2 text-xs text-slate-300 flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1.5">
            {matchConfig.mode === 'versus' ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <strong className="text-cyan-300">P1</strong>
                  <span className="keycap">WASD</span>移动 ·
                  <span className="keycap">Space/C</span>跳 ·
                  <span className="keycap">F/G</span>轻重 ·
                  <span className="keycap">H</span>闪防 ·
                  <span className="keycap">R/T/Y</span>技奥
                </span>
                <span className="text-slate-600">|</span>
                <span className="inline-flex items-center gap-1.5">
                  <strong className="text-rose-300">P2</strong>
                  <span className="keycap">方向键</span>移动 ·
                  <span className="keycap">M</span>跳 ·
                  <span className="keycap">J/K</span>轻重 ·
                  <span className="keycap">L</span>闪防 ·
                  <span className="keycap">U/I/O</span>技奥
                </span>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1">
                  <span className="keycap">WASD</span>纵深移动
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="keycap">Space</span>跃起
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="keycap">J/F</span>轻击
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="keycap">K/G</span>重击
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="keycap">L/H</span>闪避 / 长按弹反
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="keycap">U/I</span>技能
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="keycap">O</span>奥义
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {/* RESPONSIVE TOUCH CONTROLS OVERLAY */}
      {showTouchControls && !paused && !summary && (
        <TouchControlsOverlay
          isVersus={matchConfig.mode === 'versus'}
          p1Energy={hud.p1?.energy ?? 0}
          p1S1Ready={(hud.p1?.s1Cd ?? 0) <= 0}
          p1S2Ready={(hud.p1?.s2Cd ?? 0) <= 0}
          onMove={(slot, mx, mz) => {
            const ref = slot === 'p1' ? touchP1Ref : touchP2Ref;
            ref.current.moveX = mx;
            ref.current.moveZ = mz;
          }}
          onAction={triggerTouchAction}
        />
      )}

      {/* PAUSE MODAL */}
      {paused && !summary && (
        <div className="absolute inset-0 z-40 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="relative w-full max-w-md panel-obsidian rounded-2xl p-6 shadow-2xl overflow-hidden">
            <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-amber-400/70 via-cyan-400/60 to-transparent" />
            <h2 className="font-display text-2xl font-bold text-white mb-1 tracking-wide">
              战斗已暂停
            </h2>
            <p className="text-sm text-slate-400 mb-6">
              随时调整操作偏好或重新开始当前对局。
            </p>

            <div className="space-y-2.5 mb-6 text-sm">
              <div className="flex items-center justify-between py-2.5 border-b border-white/8">
                <span className="text-slate-200">音效开关</span>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ muted: !settings.muted })}
                  className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    !settings.muted
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                      : 'bg-white/5 border-white/10 text-slate-400'
                  }`}
                >
                  {settings.muted ? '已静音' : '已开启'}
                </button>
              </div>
              <div className="flex items-center justify-between py-2.5 border-b border-white/8">
                <span className="text-slate-200">打击震屏</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ screenShake: !settings.screenShake })
                  }
                  className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    settings.screenShake
                      ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-200'
                      : 'bg-white/5 border-white/10 text-slate-400'
                  }`}
                >
                  {settings.screenShake ? '开启' : '关闭'}
                </button>
              </div>
              <div className="flex items-center justify-between py-2.5 border-b border-white/8">
                <span className="text-slate-200">屏幕虚拟按键</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      controlScheme: showTouchControls ? 'keyboard' : 'touch',
                    })
                  }
                  className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    showTouchControls
                      ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-200'
                      : 'bg-white/5 border-white/10 text-slate-400'
                  }`}
                >
                  {showTouchControls ? '显示中' : '已隐藏'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setPaused(false)}
                className="px-4 py-2.5 rounded-lg bg-gradient-to-r from-cyan-500 to-teal-400 text-slate-950 font-semibold hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
              >
                继续战斗
              </button>
              <button
                type="button"
                onClick={initWorld}
                className="px-4 py-2.5 rounded-lg bg-white/8 border border-white/10 text-slate-100 font-medium hover:bg-white/12 transition-colors cursor-pointer whitespace-nowrap"
              >
                重新开始
              </button>
              <button
                type="button"
                onClick={onExitToMenu}
                className="px-4 py-2.5 rounded-lg bg-rose-600/20 border border-rose-500/40 text-rose-200 font-medium hover:bg-rose-600/30 transition-colors cursor-pointer whitespace-nowrap"
              >
                返回大厅
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY / DEFEAT SUMMARY MODAL */}
      {summary && (
        <div className="absolute inset-0 z-40 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="relative w-full max-w-lg panel-obsidian rounded-2xl p-6 sm:p-7 shadow-2xl overflow-hidden">
            <div
              className={`absolute top-0 inset-x-0 h-[3px] ${
                summary.mode === 'versus'
                  ? 'bg-gradient-to-r from-amber-400 via-rose-400 to-transparent'
                  : summary.victory
                  ? 'bg-gradient-to-r from-emerald-400 via-cyan-400 to-transparent'
                  : 'bg-gradient-to-r from-rose-500 via-orange-400 to-transparent'
              }`}
            />
            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <p className="text-xs text-slate-400 mb-1">
                  {summary.stageName ??
                    (summary.mode === 'versus'
                      ? '本地双人对战'
                      : summary.mode === 'endless'
                      ? '无限试炼结算'
                      : '战斗结算')}
                </p>
                <h2
                  className={`font-display text-3xl font-bold tracking-wide ${
                    summary.mode === 'versus'
                      ? 'text-amber-300'
                      : summary.victory
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                  }`}
                >
                  {summary.mode === 'versus'
                    ? summary.winnerTeam === 'p1'
                      ? 'P1 获胜'
                      : summary.winnerTeam === 'p2'
                      ? 'P2 获胜'
                      : '平局'
                    : summary.victory
                    ? '试炼通关'
                    : '力竭败北'}
                </h2>
              </div>

              {summary.mode === 'campaign' && summary.victory && (
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      className={`w-6 h-6 ${
                        s <= summary.starsEarned
                          ? 'text-amber-400 fill-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.45)]'
                          : 'text-slate-700'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-5">
              <div className="bg-[#090d14]/80 border border-white/8 rounded-xl p-3">
                <div className="text-xs text-slate-400">战斗用时</div>
                <div className="font-mono-num text-lg font-bold text-white mt-0.5">
                  {formatMs(summary.elapsedMs)}
                </div>
              </div>
              <div className="bg-[#090d14]/80 border border-white/8 rounded-xl p-3">
                <div className="text-xs text-slate-400">最高连击</div>
                <div className="font-mono-num text-lg font-bold text-cyan-300 mt-0.5">
                  {summary.p1MaxCombo} 连
                </div>
              </div>
              <div className="bg-[#090d14]/80 border border-white/8 rounded-xl p-3">
                <div className="text-xs text-slate-400">总计伤害</div>
                <div className="font-mono-num text-lg font-bold text-amber-300 mt-0.5">
                  {summary.p1DamageDealt}
                </div>
              </div>
              <div className="bg-[#090d14]/80 border border-white/8 rounded-xl p-3">
                <div className="text-xs text-slate-400">
                  {summary.mode === 'endless' ? '到达波数' : '击败敌数'}
                </div>
                <div className="font-mono-num text-lg font-bold text-rose-300 mt-0.5">
                  {summary.mode === 'endless'
                    ? `第 ${summary.endlessWaveReached ?? 1} 波`
                    : summary.enemiesDefeated}
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-400 mb-5">
              战绩与进度已自动写入当前本地存档。
            </p>

            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onExitToMenu}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-white/8 border border-white/10 text-slate-200 hover:bg-white/12 transition-colors text-sm font-medium cursor-pointer whitespace-nowrap"
              >
                <Home className="w-4 h-4" />
                返回主界面
              </button>
              <button
                type="button"
                onClick={initWorld}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-white/8 border border-white/10 text-slate-100 hover:bg-white/12 transition-colors text-sm font-medium cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                再战一次
              </button>
              {nextStageId && onNextStage && (
                <button
                  type="button"
                  onClick={() => onNextStage(nextStageId)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-gradient-to-r from-rose-600 to-rose-500 text-white hover:brightness-110 transition-all text-sm font-semibold shadow-lg shadow-rose-950/50 cursor-pointer whitespace-nowrap"
                >
                  下一关
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function extractHudSnapshot(world: CombatWorldState): HudSnapshot {
  const p1 = world.fighters.find((f) => f.controlSlot === 'p1');
  const p2 = world.fighters.find((f) => f.controlSlot === 'p2');
  const boss = world.fighters.find((f) => f.isBoss && f.team === 'enemy');
  const elite = !boss
    ? world.fighters.find((f) => f.isElite && f.team === 'enemy' && f.state !== 'dead')
    : undefined;
  const targetRight: FighterEntity | undefined = p2 ?? boss ?? elite;

  const p1Def = p1 ? getClassDef(p1.archetypeId) : null;
  const rightDef = targetRight ? getClassDef(targetRight.archetypeId) : null;

  return {
    p1: p1 && p1Def
      ? {
          name: p1.displayName,
          hp: p1.hp,
          maxHp: p1.maxHp,
          stamina: p1.stamina,
          maxStamina: p1.maxStamina,
          energy: p1.energy,
          combo: p1.comboCount,
          maxCombo: p1.maxComboAchieved,
          s1Cd: p1.skill1CooldownMs,
          s2Cd: p1.skill2CooldownMs,
          s1Name: p1Def.skillsDisplay.skill1.name,
          s2Name: p1Def.skillsDisplay.skill2.name,
          ultName: p1Def.skillsDisplay.ultimate.name,
          accent: p1Def.colors.accent,
        }
      : null,
    p2OrBoss: targetRight && rightDef
      ? {
          name: targetRight.displayName,
          hp: targetRight.hp,
          maxHp: targetRight.maxHp,
          stamina: targetRight.stamina,
          maxStamina: targetRight.maxStamina,
          energy: targetRight.energy,
          guardGauge: targetRight.guardGauge,
          maxGuardGauge: targetRight.maxGuardGauge,
          isBoss: targetRight.isBoss,
          bossPhase: targetRight.bossPhase,
          combo: targetRight.comboCount,
          accent: rightDef.colors.accent,
        }
      : null,
    waveIndex: world.waveIndex,
    totalWaves: world.totalWaves,
    enemiesAlive: world.fighters.filter(
      (f) => f.team === 'enemy' && f.state !== 'dead'
    ).length,
    elapsedMs: world.combatElapsedMs,
    endlessScore: world.endlessScore,
    bannerText: world.bannerText,
    bannerVisible: world.bannerTimerMs > 0,
  };
}

// ============================================================================
// RESPONSIVE TOUCH CONTROLS (Supports 1P ergonomic pad & 2P split touch)
// ============================================================================

interface TouchControlsOverlayProps {
  isVersus: boolean;
  p1Energy: number;
  p1S1Ready: boolean;
  p1S2Ready: boolean;
  onMove: (slot: 'p1' | 'p2', mx: number, mz: number) => void;
  onAction: (
    slot: 'p1' | 'p2',
    key: keyof TouchInputState,
    pressed: boolean
  ) => void;
}

function TouchControlsOverlay({
  isVersus,
  p1Energy,
  p1S1Ready,
  p1S2Ready,
  onMove,
  onAction,
}: TouchControlsOverlayProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const handlePadPointer = (e: React.PointerEvent<HTMLDivElement>, active: boolean) => {
    if (!active) {
      setKnob({ x: 0, y: 0 });
      onMove('p1', 0, 0);
      return;
    }
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(maxR, dist);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clampedDist;
    const ky = Math.sin(angle) * clampedDist;
    setKnob({ x: kx, y: ky });
    onMove('p1', kx / maxR, ky / maxR);
  };

  const TouchBtn = ({
    label,
    slot,
    action,
    className = '',
  }: {
    label: string;
    slot: 'p1' | 'p2';
    action: keyof TouchInputState;
    className?: string;
  }) => (
    <button
      type="button"
      onPointerDown={(e) => {
        e.preventDefault();
        onAction(slot, action, true);
      }}
      onPointerUp={(e) => {
        e.preventDefault();
        onAction(slot, action, false);
      }}
      onPointerCancel={() => onAction(slot, action, false)}
      onPointerLeave={() => onAction(slot, action, false)}
      className={`min-w-[48px] min-h-[48px] rounded-full border font-semibold text-xs active:scale-95 transition-transform flex items-center justify-center touch-none-select ${className}`}
    >
      {label}
    </button>
  );

  return (
    <div className="absolute inset-x-0 bottom-0 z-25 flex items-end justify-between px-4 sm:px-8 pb-5 pointer-events-none">
      {/* Left: 2.5D Virtual Analog Stick */}
      <div
        ref={padRef}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          handlePadPointer(e, true);
        }}
        onPointerMove={(e) => {
          if (e.buttons > 0 || e.pressure > 0) {
            handlePadPointer(e, true);
          }
        }}
        onPointerUp={(e) => handlePadPointer(e, false)}
        onPointerCancel={(e) => handlePadPointer(e, false)}
        className="pointer-events-auto relative w-32 h-32 sm:w-36 sm:h-36 rounded-full panel-obsidian flex items-center justify-center touch-none-select"
      >
        <div className="absolute inset-3 rounded-full border border-dashed border-white/10 pointer-events-none" />
        <div
          className="w-12 h-12 rounded-full bg-gradient-to-b from-slate-100 to-slate-300 border-2 border-cyan-400 shadow-[0_6px_16px_rgba(0,0,0,0.6)]"
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px)`,
          }}
        />
      </div>

      {/* Right: Combat Action Cluster */}
      <div className="pointer-events-auto flex flex-col items-end gap-2.5">
        <div className="flex items-center gap-2">
          <TouchBtn
            label="技1"
            slot={isVersus ? 'p1' : 'p1'}
            action="skill1"
            className={`w-12 h-12 shadow-lg ${
              p1S1Ready
                ? 'bg-cyan-500/25 border-cyan-400/70 text-cyan-100'
                : 'bg-[#0e131b]/75 border-white/10 text-slate-500'
            }`}
          />
          <TouchBtn
            label="技2"
            slot="p1"
            action="skill2"
            className={`w-12 h-12 shadow-lg ${
              p1S2Ready
                ? 'bg-cyan-500/25 border-cyan-400/70 text-cyan-100'
                : 'bg-[#0e131b]/75 border-white/10 text-slate-500'
            }`}
          />
          <TouchBtn
            label="奥义"
            slot="p1"
            action="ultimate"
            className={`w-14 h-14 shadow-lg ${
              p1Energy >= 100
                ? 'bg-gradient-to-b from-rose-500 to-rose-700 border-amber-300 text-white shadow-[0_0_18px_rgba(244,63,94,0.7)]'
                : 'bg-[#0e131b]/75 border-white/10 text-slate-500'
            }`}
          />
        </div>
        <div className="flex items-center gap-2.5">
          <TouchBtn
            label="闪/防"
            slot="p1"
            action="dashGuard"
            className="w-13 h-13 bg-[#141a26]/85 border-white/20 text-slate-100 shadow-lg"
          />
          <TouchBtn
            label="跳"
            slot="p1"
            action="jump"
            className="w-13 h-13 bg-[#141a26]/85 border-white/20 text-slate-100 shadow-lg"
          />
          <TouchBtn
            label="重击"
            slot="p1"
            action="heavy"
            className="w-15 h-15 bg-amber-500/30 border-amber-400/70 text-amber-100 shadow-lg"
          />
          <TouchBtn
            label="轻击"
            slot="p1"
            action="light"
            className="w-16 h-16 bg-rose-600/45 border-rose-400/80 text-white shadow-lg"
          />
        </div>
      </div>
    </div>
  );
}
