import { getClassDef } from '../data/classes';
import { BASE_IDLE_POSE } from '../data/poses';
import { generateEndlessWave, getStageById } from '../data/stages';
import {
  ArenaCamera,
  ArenaThemeId,
  AttackMoveDef,
  BossTrialEntry,
  CharacterArchetypeId,
  FighterClassId,
  FighterEntity,
  FloatingTextEntity,
  GameMode,
  InputSnapshot,
  MatchSummaryResult,
  ParticleEntity,
  ProjectileEntity,
  StageDef,
  WaveDef,
} from '../types';
import { audioEngine } from './audio';
import {
  ARENA_MAX_X,
  ARENA_MAX_Z,
  ARENA_MIN_X,
  ARENA_MIN_Z,
  project25D,
} from './renderer';
import {
  clamp,
  computeTargetPose,
  createScarfNodes,
  lerp,
  lerpPose,
  solveSkeletonPoints,
  updateScarfPhysics,
} from './skeleton';

const GRAVITY = 1650;

export interface MatchStartConfig {
  mode: GameMode;
  p1Class: FighterClassId;
  p2Class?: FighterClassId;
  stageId?: string;
  bossTrial?: BossTrialEntry;
}

export interface CombatWorldState {
  config: MatchStartConfig;
  theme: ArenaThemeId;
  stage: StageDef | null;
  timeMs: number;
  combatElapsedMs: number;
  hitstopMs: number;
  screenShakeEnabled: boolean;
  camera: ArenaCamera;
  fighters: FighterEntity[];
  projectiles: ProjectileEntity[];
  particles: ParticleEntity[];
  floatingTexts: FloatingTextEntity[];
  waveIndex: number;
  totalWaves: number;
  currentWave: WaveDef | null;
  waveClearDelayMs: number;
  bannerText: string;
  bannerTimerMs: number;
  enemiesDefeated: number;
  endlessScore: number;
  bossPhase2Triggered: boolean;
  matchEnded: boolean;
  summary: MatchSummaryResult | null;
  ambientTimerMs: number;
  uidCounter: number;
}

export function createCombatWorld(
  config: MatchStartConfig,
  screenShakeEnabled = true
): CombatWorldState {
  const stage = config.stageId ? getStageById(config.stageId) ?? null : null;
  let theme: ArenaThemeId = 'bamboo';

  if (config.mode === 'campaign' && stage) {
    theme = stage.arenaTheme;
  } else if (config.mode === 'boss_trial' && config.bossTrial) {
    theme = config.bossTrial.arenaTheme;
  } else if (config.mode === 'versus') {
    theme = 'summit';
  } else if (config.mode === 'endless') {
    theme = 'altar';
  } else if (config.mode === 'training') {
    theme = 'bamboo';
  }

  const world: CombatWorldState = {
    config,
    theme,
    stage,
    timeMs: 0,
    combatElapsedMs: 0,
    hitstopMs: 0,
    screenShakeEnabled,
    camera: {
      x: 0,
      y: 0,
      zoom: 1,
      shakeMag: 0,
      shakeX: 0,
      shakeY: 0,
      flashAlpha: 0,
      flashColor: '#ffffff',
    },
    fighters: [],
    projectiles: [],
    particles: [],
    floatingTexts: [],
    waveIndex: 0,
    totalWaves: stage ? stage.waves.length : 1,
    currentWave: null,
    waveClearDelayMs: 0,
    bannerText: '',
    bannerTimerMs: 0,
    enemiesDefeated: 0,
    endlessScore: 0,
    bossPhase2Triggered: false,
    matchEnded: false,
    summary: null,
    ambientTimerMs: 0,
    uidCounter: 1,
  };

  // Spawn P1
  const p1StartX = config.mode === 'versus' ? -240 : -260;
  const p1 = createFighter(world, {
    archetypeId: config.p1Class,
    team: 'p1',
    isPlayer: true,
    controlSlot: 'p1',
    x: p1StartX,
    z: 10,
    facing: 1,
  });
  world.fighters.push(p1);

  if (config.mode === 'versus') {
    const p2 = createFighter(world, {
      archetypeId: config.p2Class ?? 'brawler',
      team: 'p2',
      isPlayer: true,
      controlSlot: 'p2',
      x: 240,
      z: 10,
      facing: -1,
    });
    world.fighters.push(p2);
    setBanner(world, '双人对决 · 胜负分晓!', 2000);
  } else if (config.mode === 'training') {
    const dummy = createFighter(world, {
      archetypeId: 'iron_brawler',
      team: 'enemy',
      isPlayer: false,
      x: 180,
      z: 10,
      facing: -1,
      hpMultiplier: 3,
      customName: '练功木人桩',
    });
    world.fighters.push(dummy);
    setBanner(world, '练功房 · 自由测试连招与技能', 2200);
  } else if (config.mode === 'boss_trial' && config.bossTrial) {
    const boss = createFighter(world, {
      archetypeId: config.bossTrial.archetypeId,
      team: 'enemy',
      isPlayer: false,
      isBoss: true,
      isElite: true,
      x: 260,
      z: 10,
      facing: -1,
      hpMultiplier: config.bossTrial.hpMultiplier,
      customName: config.bossTrial.bossName,
    });
    world.fighters.push(boss);
    setBanner(world, `首领挑战 · ${config.bossTrial.bossName}`, 2400);
  } else if (config.mode === 'endless') {
    spawnWave(world, generateEndlessWave(1));
  } else if (config.mode === 'campaign' && stage) {
    if (stage.waves.length > 0) {
      spawnWave(world, stage.waves[0]);
    }
  }

  return world;
}

function nextUid(world: CombatWorldState, prefix: string): string {
  world.uidCounter += 1;
  return `${prefix}_${world.uidCounter}`;
}

function setBanner(world: CombatWorldState, text: string, durationMs = 2000) {
  world.bannerText = text;
  world.bannerTimerMs = durationMs;
}

function createFighter(
  world: CombatWorldState,
  opts: {
    archetypeId: CharacterArchetypeId;
    team: 'p1' | 'p2' | 'enemy';
    isPlayer: boolean;
    controlSlot?: 'p1' | 'p2';
    isBoss?: boolean;
    isElite?: boolean;
    x: number;
    z: number;
    facing: 1 | -1;
    hpMultiplier?: number;
    customName?: string;
  }
): FighterEntity {
  const def = getClassDef(opts.archetypeId);
  const maxHp = Math.round(def.stats.maxHp * (opts.hpMultiplier ?? 1));
  const maxGuard = opts.isBoss ? 120 : opts.isElite ? 85 : 60;

  return {
    uid: nextUid(world, opts.team),
    team: opts.team,
    isPlayer: opts.isPlayer,
    isBoss: Boolean(opts.isBoss),
    isElite: Boolean(opts.isElite),
    controlSlot: opts.controlSlot,
    archetypeId: opts.archetypeId,
    displayName: opts.customName ?? def.name,
    x: opts.x,
    y: 0,
    z: opts.z,
    vx: 0,
    vy: 0,
    vz: 0,
    facing: opts.facing,
    hp: maxHp,
    maxHp,
    stamina: def.stats.maxStamina,
    maxStamina: def.stats.maxStamina,
    energy: opts.isPlayer ? 25 : 0,
    maxEnergy: 100,
    guardGauge: maxGuard,
    maxGuardGauge: maxGuard,
    state: 'idle',
    stateElapsedMs: 0,
    stateDurationMs: 0,
    invulnMs: 0,
    parryWindowMs: 0,
    hitFlashMs: 0,
    bossPhase: 1,
    currentMove: null,
    movePhase: 'windup',
    hitsDeliveredInMove: 0,
    hitTargetIdsInPulse: new Set(),
    comboCount: 0,
    comboResetTimerMs: 0,
    maxComboAchieved: 0,
    totalDamageDealt: 0,
    skill1CooldownMs: 0,
    skill2CooldownMs: 0,
    bufferedAction: null,
    animTimeMs: Math.random() * 1000,
    currentPose: { ...BASE_IDLE_POSE },
    scarfNodes: createScarfNodes(0, 0, 5),
    weaponTrail: [],
    afterimages: [],
    aiThinkTimerMs: 120 + Math.random() * 200,
    aiDesiredRangeX: def.stats.reachRating >= 4 ? 115 : 82,
    aiActionCooldownMs: 300 + Math.random() * 400,
    aiStrafeDir: Math.random() < 0.5 ? 1 : -1,
  };
}

function spawnWave(world: CombatWorldState, wave: WaveDef) {
  world.currentWave = wave;
  setBanner(world, wave.bannerText, 2200);

  const p1 = world.fighters.find((f) => f.controlSlot === 'p1');
  const p1X = p1 ? p1.x : -200;

  let spawnIdx = 0;
  for (const spec of wave.enemies) {
    for (let i = 0; i < spec.count; i++) {
      const side = spawnIdx % 2 === 0 ? 1 : -1;
      const offsetX = side * (280 + (spawnIdx % 3) * 85);
      const spawnX = clamp(
        p1X + offsetX,
        ARENA_MIN_X + 60,
        ARENA_MAX_X - 60
      );
      const spawnZ = clamp(-80 + ((spawnIdx * 67) % 180), ARENA_MIN_Z + 20, ARENA_MAX_Z - 20);
      const enemy = createFighter(world, {
        archetypeId: spec.archetypeId,
        team: 'enemy',
        isPlayer: false,
        isBoss: spec.isBoss,
        isElite: spec.isElite,
        x: spawnX,
        z: spawnZ,
        facing: spawnX > p1X ? -1 : 1,
        hpMultiplier: spec.hpMultiplier,
        customName: spec.customName,
      });
      world.fighters.push(enemy);
      spawnIdx++;
    }
  }
}

export function stepCombatWorld(
  world: CombatWorldState,
  dtMs: number,
  p1Input: InputSnapshot,
  p2Input: InputSnapshot | null,
  viewW: number,
  viewH: number
) {
  const clampedDtMs = Math.min(34, Math.max(1, dtMs));
  world.timeMs += clampedDtMs;

  if (!world.matchEnded) {
    world.combatElapsedMs += clampedDtMs;
  }

  if (world.bannerTimerMs > 0) {
    world.bannerTimerMs = Math.max(0, world.bannerTimerMs - clampedDtMs);
  }

  // Camera Shake & Flash decay even during Hitstop
  updateCameraEffects(world, clampedDtMs);

  // Ambient arena particles (leaves, snow, embers, wisps)
  spawnAmbientParticles(world, clampedDtMs);
  updateParticlesAndTexts(world, clampedDtMs);

  // Hitstop freezes fighter simulation briefly for visceral impact feel
  if (world.hitstopMs > 0) {
    world.hitstopMs = Math.max(0, world.hitstopMs - clampedDtMs);
    return;
  }

  const dtSec = clampedDtMs / 1000;

  // Update each fighter
  for (const f of world.fighters) {
    if (f.state === 'dead') {
      f.stateElapsedMs += clampedDtMs;
      f.vy -= GRAVITY * dtSec;
      f.x = clamp(f.x + f.vx * dtSec, ARENA_MIN_X, ARENA_MAX_X);
      f.y = Math.max(0, f.y + f.vy * dtSec);
      if (f.y === 0) {
        f.vx *= 0.85;
      }
      f.currentPose = lerpPose(f.currentPose, computeTargetPose(f), Math.min(1, dtSec * 14));
      updateFighterVisualRig(world, f, dtSec, viewW, viewH);
      continue;
    }

    // Cooldowns & timers
    f.animTimeMs += clampedDtMs;
    f.invulnMs = Math.max(0, f.invulnMs - clampedDtMs);
    f.parryWindowMs = Math.max(0, f.parryWindowMs - clampedDtMs);
    f.hitFlashMs = Math.max(0, f.hitFlashMs - clampedDtMs);
    f.skill1CooldownMs = Math.max(0, f.skill1CooldownMs - clampedDtMs);
    f.skill2CooldownMs = Math.max(0, f.skill2CooldownMs - clampedDtMs);

    if (f.comboResetTimerMs > 0) {
      f.comboResetTimerMs -= clampedDtMs;
      if (f.comboResetTimerMs <= 0) {
        f.comboCount = 0;
      }
    }

    // Regenerate stamina & guard gauge gradually when not guarding/attacking
    if (f.state !== 'guard' && f.state !== 'dash') {
      f.stamina = Math.min(f.maxStamina, f.stamina + 22 * dtSec);
    }
    if (f.state !== 'guard' && f.state !== 'staggered') {
      f.guardGauge = Math.min(f.maxGuardGauge, f.guardGauge + 9 * dtSec);
    }

    // Training dummy auto-heal
    if (world.config.mode === 'training' && !f.isPlayer && f.state === 'idle' && f.stateElapsedMs > 1800) {
      f.hp = Math.min(f.maxHp, f.hp + 90 * dtSec);
    }

    // Gather Input (Player or AI)
    let input: InputSnapshot;
    if (f.isPlayer) {
      input =
        f.controlSlot === 'p2' && p2Input ? p2Input : p1Input;
    } else {
      input = computeAIInput(world, f, clampedDtMs);
    }

    processFighterState(world, f, input, clampedDtMs, dtSec);
    updateFighterPhysics(world, f, dtSec);
    updateFighterVisualRig(world, f, dtSec, viewW, viewH);
  }

  // Update Projectiles & Check Projectile Hits
  updateProjectiles(world, dtSec);

  // Clean up dead non-player mobs after fadeout
  if (world.config.mode !== 'versus') {
    world.fighters = world.fighters.filter(
      (f) => f.isPlayer || !(f.state === 'dead' && f.stateElapsedMs > 1400)
    );
  }

  // Wave & Match Victory / Defeat Progression
  checkProgression(world, clampedDtMs);

  // Smooth Camera Tracking
  updateCameraPosition(world, dtSec);
}

function processFighterState(
  world: CombatWorldState,
  f: FighterEntity,
  input: InputSnapshot,
  dtMs: number,
  _dtSec: number
) {
  const def = getClassDef(f.archetypeId);
  f.stateElapsedMs += dtMs;

  // Buffer incoming action presses
  const now = world.timeMs;
  if (input.ultimatePressed) {
    f.bufferedAction = { type: 'ultimate', expiresAt: now + 200 };
  } else if (input.skill1Pressed) {
    f.bufferedAction = { type: 'skill1', expiresAt: now + 180 };
  } else if (input.skill2Pressed) {
    f.bufferedAction = { type: 'skill2', expiresAt: now + 180 };
  } else if (input.heavyPressed) {
    f.bufferedAction = { type: 'heavy', expiresAt: now + 180 };
  } else if (input.lightPressed) {
    f.bufferedAction = { type: 'light', expiresAt: now + 180 };
  } else if (input.dashGuardPressed) {
    f.bufferedAction = { type: 'dash', expiresAt: now + 150 };
  } else if (input.jumpPressed) {
    f.bufferedAction = { type: 'jump', expiresAt: now + 150 };
  }

  if (f.bufferedAction && f.bufferedAction.expiresAt < now) {
    f.bufferedAction = null;
  }

  // 1. Locked states (hitstun / launched / knockdown / getup / staggered / parry / victory)
  if (f.state === 'victory') {
    f.vx *= 0.85;
    f.vz *= 0.85;
    return;
  }

  if (f.state === 'hitstun' || f.state === 'staggered') {
    if (f.stateElapsedMs >= f.stateDurationMs) {
      f.state = 'idle';
      f.stateElapsedMs = 0;
    }
    return;
  }

  if (f.state === 'launched') {
    if (f.y === 0 && f.vy <= 0 && f.stateElapsedMs > 120) {
      f.state = 'knockdown';
      f.stateElapsedMs = 0;
      f.stateDurationMs = 560;
      spawnRing(world, f.x, 2, f.z, '#94a3b8', 42);
      audioEngine.play('hit_light');
    }
    return;
  }

  if (f.state === 'knockdown') {
    if (f.stateElapsedMs >= f.stateDurationMs) {
      f.state = 'getup';
      f.stateElapsedMs = 0;
      f.stateDurationMs = 260;
      f.invulnMs = 420;
    }
    return;
  }

  if (f.state === 'getup') {
    if (f.stateElapsedMs >= f.stateDurationMs) {
      f.state = 'idle';
      f.stateElapsedMs = 0;
    }
    return;
  }

  if (f.state === 'parry') {
    if (f.stateElapsedMs >= f.stateDurationMs) {
      f.state = 'idle';
      f.stateElapsedMs = 0;
    }
    return;
  }

  // 2. Dash state
  if (f.state === 'dash') {
    if (Math.floor(f.stateElapsedMs / 38) > Math.floor((f.stateElapsedMs - dtMs) / 38)) {
      spawnAfterimage(f, def.colors.accent);
    }
    if (f.bufferedAction?.type === 'light' && def.moves.DASH_L) {
      f.bufferedAction = null;
      startMove(world, f, def.moves.DASH_L, input);
      return;
    }
    if (f.stateElapsedMs >= f.stateDurationMs) {
      f.state = 'idle';
      f.stateElapsedMs = 0;
    }
    return;
  }

  // 3. Attack state & Combo Linking
  if (f.state === 'attack' && f.currentMove) {
    const move = f.currentMove;
    const windupEnd = move.windupMs;
    const activeEnd = windupEnd + move.activeMs;
    const totalEnd = activeEnd + move.recoveryMs;

    if (f.stateElapsedMs < windupEnd) {
      f.movePhase = 'windup';
    } else if (f.stateElapsedMs < activeEnd) {
      const wasWindup = f.movePhase === 'windup';
      f.movePhase = 'active';
      if (wasWindup) {
        onMoveActiveStart(world, f, move);
      }
      // Multi-hit pulse evaluation
      const totalHits = move.hitCount ?? 1;
      const activeProgress = (f.stateElapsedMs - windupEnd) / Math.max(1, move.activeMs);
      const targetPulse = Math.min(totalHits, Math.floor(activeProgress * totalHits) + 1);
      if (targetPulse > f.hitsDeliveredInMove) {
        f.hitsDeliveredInMove = targetPulse;
        f.hitTargetIdsInPulse.clear();
        if (totalHits > 1 && targetPulse > 1) {
          audioEngine.play(move.soundWindup);
        }
      }
      evaluateMeleeHitbox(world, f, move);

      if (move.category === 'ultimate' && Math.random() < 0.45) {
        spawnAfterimage(f, move.trailColor);
      }
    } else {
      f.movePhase = 'recovery';

      // Combo Chain / Cancel Window!
      if (f.bufferedAction) {
        const act = f.bufferedAction;
        if (act.type === 'ultimate' && canUseUltimate(f)) {
          f.bufferedAction = null;
          startMove(world, f, def.moves.ULTIMATE, input);
          return;
        }
        if (act.type === 'skill1' && canUseSkill1(f)) {
          f.bufferedAction = null;
          startMove(world, f, def.moves.SKILL1, input);
          return;
        }
        if (act.type === 'skill2' && canUseSkill2(f) && def.moves.SKILL2) {
          f.bufferedAction = null;
          startMove(world, f, def.moves.SKILL2, input);
          return;
        }
        if (act.type === 'dash' && f.stamina >= 18) {
          f.bufferedAction = null;
          startDash(world, f, input);
          return;
        }
        if (move.cancelAfterActive) {
          if (act.type === 'light' && move.nextLightId && def.moves[move.nextLightId]) {
            f.bufferedAction = null;
            startMove(world, f, def.moves[move.nextLightId], input);
            return;
          }
          if (act.type === 'heavy' && move.nextHeavyId && def.moves[move.nextHeavyId]) {
            f.bufferedAction = null;
            startMove(world, f, def.moves[move.nextHeavyId], input);
            return;
          }
          if (act.type === 'jump' && f.y < 10) {
            f.bufferedAction = null;
            startJump(f, input);
            return;
          }
        }
      }
    }

    if (f.stateElapsedMs >= totalEnd) {
      f.state = f.y > 4 ? 'jump' : 'idle';
      f.currentMove = null;
      f.stateElapsedMs = 0;
    }
    return;
  }

  // 4. Neutral / Move / Jump / Guard Actions
  if (f.bufferedAction) {
    const act = f.bufferedAction;
    if (act.type === 'ultimate' && canUseUltimate(f)) {
      f.bufferedAction = null;
      startMove(world, f, def.moves.ULTIMATE, input);
      return;
    }
    if (act.type === 'skill1' && canUseSkill1(f)) {
      f.bufferedAction = null;
      startMove(world, f, def.moves.SKILL1, input);
      return;
    }
    if (act.type === 'skill2' && canUseSkill2(f) && def.moves.SKILL2) {
      f.bufferedAction = null;
      startMove(world, f, def.moves.SKILL2, input);
      return;
    }
    if (act.type === 'light') {
      f.bufferedAction = null;
      const move = f.y > 18 && def.moves.AIR_L ? def.moves.AIR_L : def.moves.L1;
      if (move) {
        startMove(world, f, move, input);
        return;
      }
    }
    if (act.type === 'heavy') {
      f.bufferedAction = null;
      const move =
        f.y > 18 && def.moves.AIR_H
          ? def.moves.AIR_H
          : def.moves.H1 ?? def.moves.L1;
      if (move) {
        startMove(world, f, move, input);
        return;
      }
    }
    if (act.type === 'dash' && f.stamina >= 18) {
      f.bufferedAction = null;
      // If standing still and holding guard, enter Guard immediately; if moving or tapped, Dash!
      if (Math.abs(input.moveX) > 0.2 || Math.abs(input.moveZ) > 0.2 || f.y > 10) {
        startDash(world, f, input);
        return;
      }
    }
    if (act.type === 'jump' && f.y < 8) {
      f.bufferedAction = null;
      startJump(f, input);
      return;
    }
  }

  // Guard (hold dash/guard while grounded and not moving)
  if (input.dashGuardHeld && f.y < 6 && Math.abs(input.moveX) < 0.2 && Math.abs(input.moveZ) < 0.2 && f.guardGauge > 8) {
    if (f.state !== 'guard') {
      f.state = 'guard';
      f.stateElapsedMs = 0;
      f.parryWindowMs = 210; // 210ms Perfect Parry window on guard startup!
    }
    f.vx *= 0.7;
    f.vz *= 0.7;
    return;
  }

  // Movement (2.5D X and Z)
  const speedX = def.stats.speedX;
  const speedZ = def.stats.speedZ;
  if (Math.abs(input.moveX) > 0.1 || Math.abs(input.moveZ) > 0.1) {
    f.vx = input.moveX * speedX;
    f.vz = input.moveZ * speedZ;
    if (Math.abs(input.moveX) > 0.15) {
      f.facing = input.moveX > 0 ? 1 : -1;
    }
    f.state = f.y > 4 ? 'jump' : 'move';
  } else {
    f.vx *= 0.72;
    f.vz *= 0.72;
    f.state = f.y > 4 ? 'jump' : 'idle';
  }
}

function canUseSkill1(f: FighterEntity): boolean {
  const def = getClassDef(f.archetypeId);
  const move = def.moves.SKILL1;
  if (!move) return false;
  return (
    f.skill1CooldownMs <= 0 &&
    f.stamina >= (move.staminaCost ?? 0)
  );
}

function canUseSkill2(f: FighterEntity): boolean {
  const def = getClassDef(f.archetypeId);
  const move = def.moves.SKILL2;
  if (!move) return false;
  return (
    f.skill2CooldownMs <= 0 &&
    f.stamina >= (move.staminaCost ?? 0)
  );
}

function canUseUltimate(f: FighterEntity): boolean {
  const def = getClassDef(f.archetypeId);
  const move = def.moves.ULTIMATE;
  if (!move) return false;
  return f.energy >= (move.energyCost ?? 100);
}

function startJump(f: FighterEntity, input: InputSnapshot) {
  const def = getClassDef(f.archetypeId);
  f.vy = def.stats.jumpForce;
  f.y = Math.max(2, f.y);
  if (Math.abs(input.moveX) > 0.1) {
    f.vx = input.moveX * def.stats.speedX * 1.05;
  }
  f.state = 'jump';
  f.stateElapsedMs = 0;
  audioEngine.play('jump');
}

function startDash(world: CombatWorldState, f: FighterEntity, input: InputSnapshot) {
  const def = getClassDef(f.archetypeId);
  f.stamina = Math.max(0, f.stamina - 18);
  f.state = 'dash';
  f.stateElapsedMs = 0;
  f.stateDurationMs = 190;
  f.invulnMs = 175;

  const dirX = Math.abs(input.moveX) > 0.1 ? Math.sign(input.moveX) : f.facing;
  const dirZ = Math.abs(input.moveZ) > 0.1 ? Math.sign(input.moveZ) : 0;
  if (dirX !== 0) f.facing = dirX > 0 ? 1 : -1;

  f.vx = dirX * 720;
  f.vz = dirZ * 360;
  spawnAfterimage(f, def.colors.accent);
  audioEngine.play('dash');
  void world;
}

function startMove(
  world: CombatWorldState,
  f: FighterEntity,
  move: AttackMoveDef,
  input: InputSnapshot
) {
  if (Math.abs(input.moveX) > 0.15) {
    f.facing = input.moveX > 0 ? 1 : -1;
  } else if (f.isPlayer) {
    // Smart auto-face nearest enemy if no directional input held
    const nearest = findNearestOpponent(world, f);
    if (nearest && Math.abs(nearest.x - f.x) < 260) {
      f.facing = nearest.x >= f.x ? 1 : -1;
    }
  }

  if (move.staminaCost) {
    f.stamina = Math.max(0, f.stamina - move.staminaCost);
  }
  if (move.energyCost) {
    f.energy = Math.max(0, f.energy - move.energyCost);
  }
  if (move.category === 'skill1' && move.cooldownMs) {
    f.skill1CooldownMs = move.cooldownMs;
  }
  if (move.category === 'skill2' && move.cooldownMs) {
    f.skill2CooldownMs = move.cooldownMs;
  }

  f.state = 'attack';
  f.currentMove = move;
  f.movePhase = 'windup';
  f.stateElapsedMs = 0;
  f.stateDurationMs = move.windupMs + move.activeMs + move.recoveryMs;
  f.hitsDeliveredInMove = 0;
  f.hitTargetIdsInPulse.clear();

  if (move.invulnerable) {
    f.invulnMs = Math.max(f.invulnMs, move.windupMs + move.activeMs);
  }

  // Soft Z-alignment assist for players during melee initiation
  if (f.isPlayer && move.category !== 'ultimate') {
    const target = findNearestOpponent(world, f);
    if (
      target &&
      Math.abs(target.x - f.x) < move.reachX + 70 &&
      Math.abs(target.z - f.z) < 42
    ) {
      f.z = lerp(f.z, target.z, 0.45);
    }
  }

  if (move.category === 'ultimate') {
    triggerScreenFlash(world, move.trailColor, 0.42);
    spawnFloatingText(world, f.x, f.y + 115, f.z, move.name, '#fbbf24', 1.25);
  }

  audioEngine.play(move.soundWindup);
}

function onMoveActiveStart(
  world: CombatWorldState,
  f: FighterEntity,
  move: AttackMoveDef
) {
  if (move.teleportBehindTarget) {
    const target = findNearestOpponent(world, f);
    if (target) {
      spawnAfterimage(f, move.trailColor);
      const behindOffset = target.facing * -68;
      f.x = clamp(target.x + behindOffset, ARENA_MIN_X + 20, ARENA_MAX_X - 20);
      f.z = target.z;
      f.y = target.y;
      f.facing = target.x >= f.x ? 1 : -1;
      spawnRing(world, f.x, 4, f.z, move.trailColor, 34);
    }
  }

  if (move.lungeX) {
    f.vx = f.facing * move.lungeX;
  }
  if (move.lungeY) {
    f.vy = move.lungeY;
  }
  if (move.pullRadius) {
    for (const other of world.fighters) {
      if (other.team === f.team || other.state === 'dead') continue;
      const dist = Math.hypot(other.x - f.x, (other.z - f.z) * 1.4);
      if (dist <= move.pullRadius) {
        other.x = lerp(other.x, f.x + f.facing * 54, 0.72);
        other.z = lerp(other.z, f.z, 0.72);
      }
    }
    spawnRing(world, f.x, 6, f.z, move.trailColor, move.pullRadius * 0.65);
  }

  if (move.isSlam || move.id === 'SKILL2' || move.id === 'LH') {
    if (move.category === 'skill2' && !move.projectile) {
      addCameraShake(world, 12);
      spawnRing(world, f.x + f.facing * 20, 4, f.z, move.trailColor, 110);
    }
  }

  if (move.screenFlash) {
    triggerScreenFlash(world, move.trailColor, 0.25);
  }

  // Spawn projectile if applicable
  if (move.projectile) {
    const spec = move.projectile;
    const count = spec.count ?? 1;
    for (let i = 0; i < count; i++) {
      const zOffset =
        count > 1 ? ((i - (count - 1) / 2) * (spec.zSpread ?? 55)) : 0;
      world.projectiles.push({
        id: nextUid(world, 'proj'),
        ownerId: f.uid,
        team: f.team,
        type: spec.type,
        x: f.x + f.facing * 48,
        y: f.y + 48,
        z: clamp(f.z + zOffset * 0.2, ARENA_MIN_Z, ARENA_MAX_Z),
        vx: f.facing * spec.speed,
        vz: zOffset * 1.6,
        radius: spec.radius,
        damage: spec.damage,
        color: spec.color,
        lifeMs: spec.lifeMs,
        maxLifeMs: spec.lifeMs,
        piercing: Boolean(spec.piercing),
        hitIds: new Set(),
      });
    }
  }
}

function evaluateMeleeHitbox(
  world: CombatWorldState,
  attacker: FighterEntity,
  move: AttackMoveDef
) {
  const centerX = attacker.x + attacker.facing * move.hitboxOffsetX;
  const centerY = attacker.y + 44;

  for (const target of world.fighters) {
    if (target.team === attacker.team || target.state === 'dead') continue;
    if (target.invulnMs > 0) continue;
    if (target.state === 'knockdown' && !move.isSlam && move.category !== 'ultimate') continue;
    if (attacker.hitTargetIdsInPulse.has(target.uid)) continue;

    const dx = Math.abs(target.x - centerX);
    const dy = Math.abs(target.y + 42 - centerY);
    const dz = Math.abs(target.z - attacker.z);

    if (dx <= move.reachX && dy <= move.reachY && dz <= move.reachZ) {
      attacker.hitTargetIdsInPulse.add(target.uid);
      applyHitImpact(world, attacker, target, move);
    }
  }
}

function applyHitImpact(
  world: CombatWorldState,
  attacker: FighterEntity,
  target: FighterEntity,
  move: AttackMoveDef,
  overrideDamage?: number
) {
  const dmgBase = overrideDamage ?? move.damage;
  const isStaggeredBonus = target.state === 'staggered' ? 1.25 : 1.0;
  const phase2Bonus = attacker.isBoss && attacker.bossPhase === 2 ? 1.15 : 1.0;
  const rawDamage = Math.round(dmgBase * isStaggeredBonus * phase2Bonus);

  // Check Guard & Perfect Parry (target facing attacker or omnidirectional guard)
  const attackerInFront =
    (target.facing === 1 && attacker.x >= target.x - 24) ||
    (target.facing === -1 && attacker.x <= target.x + 24);

  if (target.state === 'guard' && attackerInFront) {
    if (target.parryWindowMs > 0) {
      // PERFECT PARRY!
      target.state = 'parry';
      target.stateElapsedMs = 0;
      target.stateDurationMs = 220;
      target.invulnMs = 340;
      target.stamina = Math.min(target.maxStamina, target.stamina + 28);
      target.energy = Math.min(target.maxEnergy, target.energy + 18);

      world.hitstopMs = Math.max(world.hitstopMs, 85);
      addCameraShake(world, 10);
      triggerScreenFlash(world, '#fbbf24', 0.25);
      spawnHitSparks(world, target.x + target.facing * 24, target.y + 52, target.z, '#fbbf24', 18);
      spawnRing(world, target.x, target.y + 42, target.z, '#fbbf24', 75);
      spawnFloatingText(world, target.x, target.y + 105, target.z, '精准弹反!', '#fbbf24', 1.2);
      audioEngine.play('parry');

      // Stagger or push back attacker
      if (!attacker.isBoss) {
        attacker.state = 'hitstun';
        attacker.stateElapsedMs = 0;
        attacker.stateDurationMs = 460;
        attacker.currentMove = null;
        attacker.vx = -attacker.facing * 180;
      } else {
        attacker.guardGauge = Math.max(0, attacker.guardGauge - 34);
        if (attacker.guardGauge <= 0) {
          triggerGuardBreak(world, attacker);
        }
      }
      return;
    }

    // Normal Block
    target.guardGauge -= move.guardDamage;
    const chipDamage = Math.max(1, Math.round(rawDamage * 0.18));
    target.hp = Math.max(0, target.hp - chipDamage);
    target.vx = attacker.facing * move.knockbackX * 0.45;
    spawnHitSparks(world, target.x + target.facing * 20, target.y + 50, target.z, '#38bdf8', 7);
    spawnFloatingText(world, target.x, target.y + 92, target.z, `格挡 -${chipDamage}`, '#94a3b8', 0.85);
    audioEngine.play('guard');
    world.hitstopMs = Math.max(world.hitstopMs, 26);

    if (target.guardGauge <= 0) {
      triggerGuardBreak(world, target);
    }
    if (target.hp <= 0) {
      handleFighterKO(world, attacker, target);
    }
    return;
  }

  // Direct Hit!
  target.hp = Math.max(0, target.hp - rawDamage);
  target.hitFlashMs = 110;
  attacker.energy = Math.min(attacker.maxEnergy, attacker.energy + move.energyGain);
  target.energy = Math.min(target.maxEnergy, target.energy + 4);

  attacker.comboCount += 1;
  attacker.comboResetTimerMs = 2100;
  attacker.maxComboAchieved = Math.max(attacker.maxComboAchieved, attacker.comboCount);
  attacker.totalDamageDealt += rawDamage;

  // Boss Guard Gauge chip even on direct hits, allowing Break!
  if (target.isBoss && target.state !== 'staggered') {
    target.guardGauge = Math.max(0, target.guardGauge - move.guardDamage * 0.6);
    if (target.guardGauge <= 0) {
      triggerGuardBreak(world, target);
    }
  }

  // Boss Phase 2 Transition Check
  if (
    target.isBoss &&
    target.bossPhase === 1 &&
    target.hp > 0 &&
    target.hp <= target.maxHp * 0.5
  ) {
    target.bossPhase = 2;
    world.bossPhase2Triggered = true;
    target.invulnMs = 900;
    triggerScreenFlash(world, '#f43f5e', 0.4);
    addCameraShake(world, 16);
    spawnRing(world, target.x, 8, target.z, '#f43f5e', 160);
    setBanner(world, '剑魔觉醒 · 二阶段绯红杀意解放!', 2600);
    audioEngine.play('ultimate');
  }

  // Hitstop, Shake, Sparks & Slash Lines
  world.hitstopMs = Math.max(world.hitstopMs, move.hitstopMs);
  addCameraShake(world, move.hitstopMs > 60 ? 11 : 5);
  spawnHitSparks(world, target.x, target.y + 48, target.z, move.trailColor, move.hitstopMs > 60 ? 16 : 9);
  spawnSlashLine(world, target.x, target.y + 48, target.z, move.trailColor);
  audioEngine.play(move.soundHit);

  const dmgColor =
    isStaggeredBonus > 1
      ? '#fbbf24'
      : move.category === 'ultimate' || move.category === 'heavy'
      ? '#fb7185'
      : '#f4f1ea';
  spawnFloatingText(
    world,
    target.x + (Math.random() - 0.5) * 20,
    target.y + 84,
    target.z,
    `${rawDamage}`,
    dmgColor,
    move.category === 'heavy' || move.category === 'ultimate' ? 1.15 : 0.95
  );

  if (target.hp <= 0) {
    handleFighterKO(world, attacker, target);
    return;
  }

  // Super Armor resists hitstun (still takes damage!)
  const hasArmor =
    target.state === 'attack' &&
    target.currentMove?.superArmor &&
    move.category !== 'ultimate';

  if (!hasArmor) {
    const pushDir = target.x >= attacker.x ? 1 : -1;
    target.vx = pushDir * move.knockbackX;
    target.vz = move.knockbackZ;
    target.currentMove = null;

    if (move.isLauncher || move.knockbackY >= 240 || target.y > 16) {
      target.vy = move.knockbackY !== 0 ? move.knockbackY : 220;
      target.y = Math.max(target.y, 6);
      target.state = 'launched';
      target.stateElapsedMs = 0;
    } else {
      target.state = 'hitstun';
      target.stateElapsedMs = 0;
      target.stateDurationMs = move.hitstunMs;
    }
  }
}

function triggerGuardBreak(world: CombatWorldState, target: FighterEntity) {
  target.state = 'staggered';
  target.stateElapsedMs = 0;
  target.stateDurationMs = target.isBoss ? 2200 : 1400;
  target.guardGauge = target.maxGuardGauge;
  target.currentMove = null;
  world.hitstopMs = Math.max(world.hitstopMs, 95);
  addCameraShake(world, 13);
  spawnRing(world, target.x, 40, target.z, '#fbbf24', 95);
  spawnFloatingText(world, target.x, target.y + 115, target.z, '破防硬直!', '#fbbf24', 1.3);
  audioEngine.play('hit_heavy');
}

function handleFighterKO(
  world: CombatWorldState,
  attacker: FighterEntity,
  target: FighterEntity
) {
  target.hp = 0;
  target.state = 'dead';
  target.stateElapsedMs = 0;
  target.currentMove = null;
  target.vx = (target.x >= attacker.x ? 1 : -1) * 320;
  target.vy = 290;
  target.y = Math.max(target.y, 8);

  world.hitstopMs = Math.max(world.hitstopMs, 110);
  addCameraShake(world, 15);
  triggerScreenFlash(world, '#f43f5e', 0.28);
  audioEngine.play('ko');

  if (!target.isPlayer) {
    world.enemiesDefeated += 1;
    if (world.config.mode === 'endless') {
      world.endlessScore += target.isBoss ? 1200 : target.isElite ? 450 : 150;
    }
  }
}

function updateFighterPhysics(
  world: CombatWorldState,
  f: FighterEntity,
  dtSec: number
) {
  // Gravity
  if (f.y > 0 || f.vy > 0) {
    f.vy -= GRAVITY * dtSec;
    f.y += f.vy * dtSec;
    if (f.y <= 0) {
      f.y = 0;
      const impactVy = Math.abs(f.vy);
      f.vy = 0;
      if (impactVy > 460 && f.state === 'attack' && f.currentMove?.isSlam) {
        addCameraShake(world, 9);
        spawnRing(world, f.x, 2, f.z, f.currentMove.trailColor, 85);
      }
    }
  }

  f.x = clamp(f.x + f.vx * dtSec, ARENA_MIN_X, ARENA_MAX_X);
  f.z = clamp(f.z + f.vz * dtSec, ARENA_MIN_Z, ARENA_MAX_Z);

  // Friction during attack / hitstun / guard
  if (f.state === 'hitstun' || f.state === 'staggered' || f.state === 'knockdown') {
    f.vx *= Math.pow(0.06, dtSec);
    f.vz *= Math.pow(0.06, dtSec);
  } else if (f.state === 'attack' && f.y === 0) {
    f.vx *= Math.pow(0.04, dtSec);
  }

  void world;
}

function updateFighterVisualRig(
  world: CombatWorldState,
  f: FighterEntity,
  dtSec: number,
  viewW: number,
  viewH: number
) {
  const targetPose = computeTargetPose(f);
  const blendSpeed =
    f.state === 'attack' ? 24 : f.state === 'hitstun' ? 26 : 15;
  f.currentPose = lerpPose(
    f.currentPose,
    targetPose,
    Math.min(1, dtSec * blendSpeed)
  );

  // Solve scarf neck anchor in screen space for crisp Verlet trailing
  const def = getClassDef(f.archetypeId);
  const proj = project25D(f.x, f.y, f.z, world.camera, viewW, viewH);
  const skel = solveSkeletonPoints(
    proj.sx,
    proj.sy,
    f.facing,
    proj.scale * def.stats.scale,
    f.currentPose,
    def.weapon
  );
  updateScarfPhysics(
    f.scarfNodes,
    skel.neck.x,
    skel.neck.y,
    f.facing,
    -f.vx * 0.45,
    dtSec
  );

  // Fade weapon trail & afterimages
  for (const tp of f.weaponTrail) {
    tp.alpha -= dtSec * 6.5;
  }
  f.weaponTrail = f.weaponTrail.filter((tp) => tp.alpha > 0.04);

  for (const g of f.afterimages) {
    g.alpha -= dtSec * 4.2;
  }
  f.afterimages = f.afterimages.filter((g) => g.alpha > 0.04);
}

function updateProjectiles(world: CombatWorldState, dtSec: number) {
  for (const p of world.projectiles) {
    p.lifeMs -= dtSec * 1000;
    p.x += p.vx * dtSec;
    p.z = clamp(p.z + p.vz * dtSec, ARENA_MIN_Z, ARENA_MAX_Z);

    for (const target of world.fighters) {
      if (target.team === p.team || target.state === 'dead') continue;
      if (target.invulnMs > 0 || p.hitIds.has(target.uid)) continue;

      const dx = Math.abs(target.x - p.x);
      const dy = Math.abs(target.y + 45 - p.y);
      const dz = Math.abs(target.z - p.z);

      if (dx <= p.radius + 26 && dy <= p.radius + 46 && dz <= 52) {
        p.hitIds.add(target.uid);
        const owner = world.fighters.find((f) => f.uid === p.ownerId);
        if (owner) {
          const ownerDef = getClassDef(owner.archetypeId);
          const refMove = ownerDef.moves.SKILL2 ?? ownerDef.moves.SKILL1 ?? ownerDef.moves.L1;
          applyHitImpact(world, owner, target, refMove, p.damage);
        }
        if (!p.piercing) {
          p.lifeMs = 0;
          break;
        }
      }
    }
  }

  world.projectiles = world.projectiles.filter(
    (p) => p.lifeMs > 0 && p.x > ARENA_MIN_X - 200 && p.x < ARENA_MAX_X + 200
  );
}

function computeAIInput(
  world: CombatWorldState,
  ai: FighterEntity,
  dtMs: number
): InputSnapshot {
  const empty: InputSnapshot = {
    moveX: 0,
    moveZ: 0,
    jumpPressed: false,
    lightPressed: false,
    heavyPressed: false,
    dashGuardPressed: false,
    dashGuardHeld: false,
    skill1Pressed: false,
    skill2Pressed: false,
    ultimatePressed: false,
  };

  if (world.config.mode === 'training') {
    return empty;
  }

  const target = findNearestOpponent(world, ai);
  if (!target) return empty;

  ai.aiThinkTimerMs -= dtMs;
  ai.aiActionCooldownMs = Math.max(0, ai.aiActionCooldownMs - dtMs);

  const dx = target.x - ai.x;
  const dz = target.z - ai.z;
  const absDx = Math.abs(dx);
  const absDz = Math.abs(dz);
  const def = getClassDef(ai.archetypeId);

  // Follow-up combo chain if currently mid-attack
  if (ai.state === 'attack' && ai.movePhase === 'recovery' && ai.currentMove?.nextLightId) {
    const comboChance = ai.isBoss ? (ai.bossPhase === 2 ? 0.78 : 0.58) : 0.35;
    if (absDx < 150 && Math.random() < comboChance * (dtMs / 16)) {
      empty.lightPressed = true;
      return empty;
    }
  }

  // React to player attacking closely (guard/dash chance)
  if (
    target.state === 'attack' &&
    absDx < 130 &&
    absDz < 50 &&
    ai.aiActionCooldownMs <= 0
  ) {
    const blockChance = ai.isBoss ? 0.35 : ai.isElite ? 0.22 : 0.1;
    if (Math.random() < blockChance) {
      empty.dashGuardHeld = true;
      ai.aiActionCooldownMs = 450;
      return empty;
    }
  }

  // Movement toward target's lane and preferred X range
  if (absDx > ai.aiDesiredRangeX) {
    empty.moveX = Math.sign(dx);
  } else if (absDx < 45) {
    empty.moveX = -Math.sign(dx) * 0.6;
  }

  if (absDz > 26) {
    empty.moveZ = Math.sign(dz) * 0.85;
  } else if (ai.aiThinkTimerMs <= 0) {
    ai.aiStrafeDir = Math.random() < 0.5 ? 1 : -1;
    ai.aiThinkTimerMs = 450 + Math.random() * 550;
  }

  // Trigger Attacks & Skills
  if (ai.aiActionCooldownMs <= 0) {
    const cooldownBase = ai.isBoss ? (ai.bossPhase === 2 ? 420 : 620) : ai.isElite ? 760 : 1050;

    if (ai.isBoss && ai.energy >= 100 && absDx < 220 && def.moves.ULTIMATE) {
      empty.ultimatePressed = true;
      ai.aiActionCooldownMs = 1500;
      return empty;
    }

    if (absDx > 160 && absDx < 420 && absDz < 55 && def.moves.SKILL2 && ai.skill2CooldownMs <= 0) {
      empty.skill2Pressed = true;
      ai.aiActionCooldownMs = cooldownBase + 350;
      return empty;
    }

    if (absDx <= ai.aiDesiredRangeX + 55 && absDz < 48) {
      const r = Math.random();
      if (r < 0.25 && def.moves.SKILL1 && ai.skill1CooldownMs <= 0) {
        empty.skill1Pressed = true;
      } else if (r < 0.52 && def.moves.H1) {
        empty.heavyPressed = true;
      } else {
        empty.lightPressed = true;
      }
      ai.aiActionCooldownMs = cooldownBase + Math.random() * 350;
    }
  }

  return empty;
}

function checkProgression(world: CombatWorldState, dtMs: number) {
  if (world.matchEnded) return;

  const p1 = world.fighters.find((f) => f.controlSlot === 'p1');
  if (!p1) return;

  if (world.config.mode === 'versus') {
    const p2 = world.fighters.find((f) => f.controlSlot === 'p2');
    if (p1.state === 'dead' || (p2 && p2.state === 'dead')) {
      world.matchEnded = true;
      const p1Won = p2 ? p2.state === 'dead' && p1.state !== 'dead' : false;
      const winnerTeam = p1.state === 'dead' && p2?.state === 'dead' ? 'draw' : p1Won ? 'p1' : 'p2';
      if (p1Won) p1.state = 'victory';
      else if (p2 && p2.state !== 'dead') p2.state = 'victory';

      audioEngine.playVictoryFanfare();
      world.summary = {
        mode: 'versus',
        victory: true,
        winnerTeam,
        elapsedMs: world.combatElapsedMs,
        starsEarned: 3,
        p1MaxCombo: p1.maxComboAchieved,
        p1DamageDealt: p1.totalDamageDealt,
        p2MaxCombo: p2?.maxComboAchieved ?? 0,
        p2DamageDealt: p2?.totalDamageDealt ?? 0,
        enemiesDefeated: 1,
        hpRemainingRatio: p1.hp / p1.maxHp,
      };
    }
    return;
  }

  if (world.config.mode === 'training') {
    return;
  }

  // Player Defeat
  if (p1.state === 'dead') {
    world.matchEnded = true;
    world.summary = {
      mode: world.config.mode,
      victory: false,
      winnerTeam: 'enemy',
      stageId: world.stage?.id,
      stageName: world.stage?.name,
      elapsedMs: world.combatElapsedMs,
      starsEarned: 0,
      p1MaxCombo: p1.maxComboAchieved,
      p1DamageDealt: p1.totalDamageDealt,
      enemiesDefeated: world.enemiesDefeated,
      endlessWaveReached: world.config.mode === 'endless' ? world.waveIndex + 1 : undefined,
      endlessScore: world.config.mode === 'endless' ? world.endlessScore : undefined,
      hpRemainingRatio: 0,
    };
    return;
  }

  // Check if all enemies in current wave are defeated
  const activeEnemies = world.fighters.filter(
    (f) => f.team === 'enemy' && f.state !== 'dead'
  );
  if (activeEnemies.length > 0) return;

  world.waveClearDelayMs += dtMs;
  if (world.waveClearDelayMs < 950) return;
  world.waveClearDelayMs = 0;

  if (world.config.mode === 'endless') {
    world.waveIndex += 1;
    world.endlessScore += 300;
    // Slight heal between Endless waves
    p1.hp = Math.min(p1.maxHp, p1.hp + Math.round(p1.maxHp * 0.2));
    spawnWave(world, generateEndlessWave(world.waveIndex + 1));
    return;
  }

  if (world.config.mode === 'campaign' && world.stage) {
    if (world.waveIndex + 1 < world.stage.waves.length) {
      world.waveIndex += 1;
      p1.hp = Math.min(p1.maxHp, p1.hp + Math.round(p1.maxHp * 0.15));
      spawnWave(world, world.stage.waves[world.waveIndex]);
      return;
    }
  }

  // Victory!
  world.matchEnded = true;
  p1.state = 'victory';
  audioEngine.playVictoryFanfare();

  const hpRatio = p1.hp / p1.maxHp;
  let stars: 1 | 2 | 3 = 1;
  if (hpRatio >= 0.65 && p1.maxComboAchieved >= 6) {
    stars = 3;
  } else if (hpRatio >= 0.35 || p1.maxComboAchieved >= 4) {
    stars = 2;
  }

  world.summary = {
    mode: world.config.mode,
    victory: true,
    winnerTeam: 'p1',
    stageId: world.stage?.id,
    stageName: world.stage?.name ?? world.config.bossTrial?.bossName,
    elapsedMs: world.combatElapsedMs,
    starsEarned: stars,
    p1MaxCombo: p1.maxComboAchieved,
    p1DamageDealt: p1.totalDamageDealt,
    enemiesDefeated: world.enemiesDefeated,
    hpRemainingRatio: hpRatio,
  };
}

function findNearestOpponent(
  world: CombatWorldState,
  self: FighterEntity
): FighterEntity | null {
  let best: FighterEntity | null = null;
  let bestDist = Infinity;
  for (const other of world.fighters) {
    if (other.team === self.team || other.state === 'dead') continue;
    const d = Math.hypot(other.x - self.x, (other.z - self.z) * 1.4);
    if (d < bestDist) {
      bestDist = d;
      best = other;
    }
  }
  return best;
}

function updateCameraPosition(world: CombatWorldState, dtSec: number) {
  const alive = world.fighters.filter((f) => f.state !== 'dead');
  if (alive.length === 0) return;

  let minX = Infinity;
  let maxX = -Infinity;
  for (const f of alive) {
    minX = Math.min(minX, f.x);
    maxX = Math.max(maxX, f.x);
  }

  const targetX = clamp((minX + maxX) * 0.5, -240, 240);
  const span = maxX - minX;
  const targetZoom = clamp(1.06 - Math.max(0, span - 420) * 0.00035, 0.84, 1.06);

  world.camera.x = lerp(world.camera.x, targetX, Math.min(1, dtSec * 6));
  world.camera.zoom = lerp(world.camera.zoom, targetZoom, Math.min(1, dtSec * 4));
}

function updateCameraEffects(world: CombatWorldState, dtMs: number) {
  if (world.camera.shakeMag > 0.2) {
    world.camera.shakeX = (Math.random() - 0.5) * 2 * world.camera.shakeMag;
    world.camera.shakeY = (Math.random() - 0.5) * 2 * world.camera.shakeMag;
    world.camera.shakeMag *= Math.pow(0.015, dtMs / 1000);
  } else {
    world.camera.shakeMag = 0;
    world.camera.shakeX = 0;
    world.camera.shakeY = 0;
  }

  if (world.camera.flashAlpha > 0) {
    world.camera.flashAlpha = Math.max(0, world.camera.flashAlpha - dtMs * 0.0018);
  }
}

function addCameraShake(world: CombatWorldState, amount: number) {
  if (!world.screenShakeEnabled) return;
  world.camera.shakeMag = Math.min(22, Math.max(world.camera.shakeMag, amount));
}

function triggerScreenFlash(world: CombatWorldState, color: string, alpha: number) {
  world.camera.flashColor = color;
  world.camera.flashAlpha = Math.max(world.camera.flashAlpha, alpha);
}

function spawnAfterimage(f: FighterEntity, color: string) {
  const def = getClassDef(f.archetypeId);
  f.afterimages.push({
    x: f.x,
    y: f.y,
    z: f.z,
    facing: f.facing,
    pose: { ...f.currentPose },
    color,
    alpha: 0.75,
    weapon: def.weapon,
    headgear: def.headgear,
    scale: def.stats.scale,
  });
  if (f.afterimages.length > 6) {
    f.afterimages.shift();
  }
}

function spawnHitSparks(
  world: CombatWorldState,
  x: number,
  y: number,
  z: number,
  color: string,
  count: number
) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 120 + Math.random() * 340;
    world.particles.push({
      x,
      y,
      z,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed + 80,
      vz: (Math.random() - 0.5) * 140,
      size: 2.2 + Math.random() * 3.2,
      color: i % 3 === 0 ? '#ffffff' : color,
      alpha: 1,
      lifeMs: 220 + Math.random() * 200,
      maxLifeMs: 420,
      gravity: 680,
      kind: 'spark',
    });
  }
}

function spawnSlashLine(
  world: CombatWorldState,
  x: number,
  y: number,
  z: number,
  color: string
) {
  world.particles.push({
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    size: 4.5,
    color,
    alpha: 1,
    lifeMs: 170,
    maxLifeMs: 170,
    gravity: 0,
    kind: 'slash',
    angle: (Math.random() - 0.5) * 1.4,
    length: 95 + Math.random() * 45,
  });
}

function spawnRing(
  world: CombatWorldState,
  x: number,
  y: number,
  z: number,
  color: string,
  size: number
) {
  world.particles.push({
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    size,
    color,
    alpha: 0.9,
    lifeMs: 320,
    maxLifeMs: 320,
    gravity: 0,
    kind: 'ring',
  });
}

function spawnFloatingText(
  world: CombatWorldState,
  x: number,
  y: number,
  z: number,
  text: string,
  color: string,
  scale: number
) {
  world.floatingTexts.push({
    id: nextUid(world, 'txt'),
    x,
    y,
    z,
    vy: 56,
    text,
    color,
    scale,
    lifeMs: 750,
    maxLifeMs: 750,
  });
}

function spawnAmbientParticles(world: CombatWorldState, dtMs: number) {
  world.ambientTimerMs += dtMs;
  if (world.ambientTimerMs < 140 || world.particles.length > 140) return;
  world.ambientTimerMs = 0;

  const x = world.camera.x + (Math.random() - 0.5) * 1100;
  const z = ARENA_MIN_Z + Math.random() * (ARENA_MAX_Z - ARENA_MIN_Z);

  if (world.theme === 'bamboo') {
    world.particles.push({
      x,
      y: 340,
      z,
      vx: -38 - Math.random() * 30,
      vy: -36 - Math.random() * 20,
      vz: 0,
      size: 5,
      color: '#34d399',
      alpha: 0.45,
      lifeMs: 5500,
      maxLifeMs: 5500,
      gravity: 0,
      kind: 'petal',
      angle: Math.random() * Math.PI,
    });
  } else if (world.theme === 'bridge') {
    world.particles.push({
      x,
      y: 350,
      z,
      vx: -25,
      vy: -55,
      vz: 0,
      size: 2.5,
      color: '#e2e8f0',
      alpha: 0.55,
      lifeMs: 5200,
      maxLifeMs: 5200,
      gravity: 0,
      kind: 'spark',
    });
  } else if (world.theme === 'ramparts' || world.theme === 'summit') {
    world.particles.push({
      x,
      y: 8,
      z,
      vx: (Math.random() - 0.5) * 35,
      vy: 65 + Math.random() * 55,
      vz: 0,
      size: 2.6,
      color: world.theme === 'summit' ? '#fb7185' : '#fb923c',
      alpha: 0.65,
      lifeMs: 3200,
      maxLifeMs: 3200,
      gravity: -15,
      kind: 'ember',
    });
  } else if (world.theme === 'altar') {
    world.particles.push({
      x,
      y: 12,
      z,
      vx: (Math.random() - 0.5) * 20,
      vy: 42 + Math.random() * 35,
      vz: 0,
      size: 3.2,
      color: '#c084fc',
      alpha: 0.5,
      lifeMs: 3600,
      maxLifeMs: 3600,
      gravity: 0,
      kind: 'spark',
    });
  }
}

function updateParticlesAndTexts(world: CombatWorldState, dtMs: number) {
  const dtSec = dtMs / 1000;
  for (const pt of world.particles) {
    pt.lifeMs -= dtMs;
    pt.vy -= pt.gravity * dtSec;
    pt.x += pt.vx * dtSec;
    pt.y = Math.max(0, pt.y + pt.vy * dtSec);
    pt.z += pt.vz * dtSec;
    if (pt.kind === 'petal') {
      pt.angle = (pt.angle ?? 0) + dtSec * 2.5;
    }
  }
  world.particles = world.particles.filter((p) => p.lifeMs > 0);

  for (const ft of world.floatingTexts) {
    ft.lifeMs -= dtMs;
    ft.y += ft.vy * dtSec;
    ft.vy *= 0.94;
  }
  world.floatingTexts = world.floatingTexts.filter((t) => t.lifeMs > 0);
}
