export type FighterClassId = 'ronin' | 'brawler' | 'lancer' | 'phantom';

export type EnemyArchetypeId =
  | 'ink_disciple'
  | 'iron_brawler'
  | 'spear_guard'
  | 'shadow_assassin'
  | 'flame_warden'
  | 'sword_demon_boss';

export type CharacterArchetypeId = FighterClassId | EnemyArchetypeId;

export type GameMode =
  | 'campaign'
  | 'versus'
  | 'endless'
  | 'boss_trial'
  | 'training';

export type ArenaThemeId =
  | 'bamboo'
  | 'bridge'
  | 'ramparts'
  | 'altar'
  | 'summit';

export type WeaponVisualType =
  | 'katana'
  | 'gauntlets'
  | 'spear'
  | 'daggers_scythe'
  | 'greatsword'
  | 'none';

export type HeadgearType =
  | 'ronin_hat'
  | 'headband'
  | 'plume'
  | 'hood'
  | 'demon_horns'
  | 'none';

export type SoundEffectType =
  | 'slash_light'
  | 'slash_heavy'
  | 'punch_light'
  | 'punch_heavy'
  | 'spear_thrust'
  | 'dash'
  | 'jump'
  | 'hit_light'
  | 'hit_heavy'
  | 'hit_slash'
  | 'guard'
  | 'parry'
  | 'skill'
  | 'ultimate'
  | 'ko';

/**
 * Angles are in radians relative to facing right (+1).
 * Positive angles rotate clockwise in canvas screen space (downward from right).
 */
export interface PoseAngles {
  pelvisY: number; // Vertical offset from ground (negative = crouch)
  pelvisX: number; // Forward/back lean offset
  torso: number; // Spine angle from vertical (0 = upright, + = lean forward)
  head: number; // Head tilt relative to torso
  shoulderL: number; // Upper arm L angle from straight down
  elbowL: number; // Forearm L bend relative to upper arm (negative bends forward/up)
  shoulderR: number; // Upper arm R angle from straight down
  elbowR: number; // Forearm R bend
  hipL: number; // Thigh L angle from straight down (+ = forward, - = backward)
  kneeL: number; // Shin L bend (positive bends backward)
  hipR: number; // Thigh R angle
  kneeR: number; // Shin R bend
  weaponAngle: number; // Offset from forearm R
  squashX?: number;
  squashY?: number;
}

export interface AttackPosePhase {
  windup: PoseAngles;
  active: PoseAngles;
  follow: PoseAngles;
}

export interface ProjectileSpawnSpec {
  type: 'crescent_wave' | 'shuriken_fan' | 'shockwave_pillar' | 'boss_slash_wave';
  speed: number;
  damage: number;
  radius: number;
  zSpread?: number;
  count?: number;
  color: string;
  lifeMs: number;
  piercing?: boolean;
}

export interface AttackMoveDef {
  id: string;
  name: string;
  category: 'light' | 'heavy' | 'air' | 'dash' | 'skill1' | 'skill2' | 'ultimate';
  windupMs: number;
  activeMs: number;
  recoveryMs: number;
  /** Number of hit pulses during activeMs (default 1) */
  hitCount?: number;
  damage: number;
  guardDamage: number;
  hitstopMs: number;
  hitstunMs: number;
  knockbackX: number;
  knockbackY: number;
  knockbackZ: number;
  reachX: number;
  reachY: number;
  reachZ: number;
  hitboxOffsetX: number;
  /** Movement burst on active start */
  lungeX?: number;
  lungeY?: number;
  isLauncher?: boolean;
  isSlam?: boolean;
  superArmor?: boolean;
  invulnerable?: boolean;
  teleportBehindTarget?: boolean;
  pullRadius?: number;
  energyGain: number;
  energyCost?: number;
  staminaCost?: number;
  cooldownMs?: number;
  trailColor: string;
  trailWidth: number;
  soundWindup: SoundEffectType;
  soundHit: SoundEffectType;
  poses: AttackPosePhase;
  nextLightId?: string;
  nextHeavyId?: string;
  cancelAfterActive?: boolean;
  projectile?: ProjectileSpawnSpec;
  weaponOverride?: WeaponVisualType;
  screenFlash?: boolean;
}

export interface MoveDisplayInfo {
  input: string;
  name: string;
  desc: string;
}

export interface FighterClassDef {
  id: CharacterArchetypeId;
  name: string;
  title: string;
  roleTag: string;
  description: string;
  isPlayable: boolean;
  weapon: WeaponVisualType;
  headgear: HeadgearType;
  colors: {
    body: string;
    rim: string;
    scarf: string;
    accent: string;
    glow: string;
  };
  stats: {
    maxHp: number;
    maxStamina: number;
    speedX: number;
    speedZ: number;
    jumpForce: number;
    scale: number;
    powerRating: number;
    speedRating: number;
    reachRating: number;
    difficultyRating: number;
  };
  moves: Record<string, AttackMoveDef>;
  comboTreeDisplay: MoveDisplayInfo[];
  skillsDisplay: {
    skill1: { name: string; cooldownSec: number; desc: string };
    skill2: { name: string; cooldownSec: number; desc: string };
    ultimate: { name: string; energyCost: number; desc: string };
  };
}

export type FighterStateKind =
  | 'idle'
  | 'move'
  | 'jump'
  | 'dash'
  | 'guard'
  | 'parry'
  | 'attack'
  | 'hitstun'
  | 'launched'
  | 'knockdown'
  | 'getup'
  | 'staggered'
  | 'victory'
  | 'dead';

export interface ScarfNode {
  x: number;
  y: number;
  oldX: number;
  oldY: number;
}

export interface WeaponTrailPoint {
  tipX: number;
  tipY: number;
  baseX: number;
  baseY: number;
  alpha: number;
  color: string;
  width: number;
}

export interface AfterimageGhost {
  x: number;
  y: number;
  z: number;
  facing: 1 | -1;
  pose: PoseAngles;
  color: string;
  alpha: number;
  weapon: WeaponVisualType;
  headgear: HeadgearType;
  scale: number;
}

export interface InputSnapshot {
  moveX: number; // -1..1
  moveZ: number; // -1..1
  jumpPressed: boolean;
  lightPressed: boolean;
  heavyPressed: boolean;
  dashGuardPressed: boolean;
  dashGuardHeld: boolean;
  skill1Pressed: boolean;
  skill2Pressed: boolean;
  ultimatePressed: boolean;
}

export interface BufferedAction {
  type: 'light' | 'heavy' | 'dash' | 'jump' | 'skill1' | 'skill2' | 'ultimate';
  expiresAt: number;
}

export interface FighterEntity {
  uid: string;
  team: 'p1' | 'p2' | 'enemy';
  isPlayer: boolean;
  isBoss: boolean;
  isElite: boolean;
  controlSlot?: 'p1' | 'p2';
  archetypeId: CharacterArchetypeId;
  displayName: string;

  // 2.5D spatial position
  x: number;
  y: number; // 0 = ground, >0 = airborne
  z: number; // depth lane
  vx: number;
  vy: number;
  vz: number;
  facing: 1 | -1;

  // Vitals
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  energy: number;
  maxEnergy: number;
  guardGauge: number;
  maxGuardGauge: number;

  // State machine
  state: FighterStateKind;
  stateElapsedMs: number;
  stateDurationMs: number;
  invulnMs: number;
  parryWindowMs: number;
  hitFlashMs: number;
  bossPhase: 1 | 2;

  // Attack / Combo state
  currentMove: AttackMoveDef | null;
  movePhase: 'windup' | 'active' | 'recovery';
  hitsDeliveredInMove: number;
  hitTargetIdsInPulse: Set<string>;
  comboCount: number;
  comboResetTimerMs: number;
  maxComboAchieved: number;
  totalDamageDealt: number;
  skill1CooldownMs: number;
  skill2CooldownMs: number;
  bufferedAction: BufferedAction | null;

  // Animation & Physics Rig
  animTimeMs: number;
  currentPose: PoseAngles;
  scarfNodes: ScarfNode[];
  weaponTrail: WeaponTrailPoint[];
  afterimages: AfterimageGhost[];

  // AI Brain state
  aiThinkTimerMs: number;
  aiDesiredRangeX: number;
  aiActionCooldownMs: number;
  aiStrafeDir: number;
}

export interface ProjectileEntity {
  id: string;
  ownerId: string;
  team: 'p1' | 'p2' | 'enemy';
  type: ProjectileSpawnSpec['type'];
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  damage: number;
  color: string;
  lifeMs: number;
  maxLifeMs: number;
  piercing: boolean;
  hitIds: Set<string>;
}

export interface ParticleEntity {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: string;
  alpha: number;
  lifeMs: number;
  maxLifeMs: number;
  gravity: number;
  kind: 'spark' | 'ring' | 'slash' | 'ink' | 'ember' | 'petal';
  angle?: number;
  length?: number;
}

export interface FloatingTextEntity {
  id: string;
  x: number;
  y: number;
  z: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  lifeMs: number;
  maxLifeMs: number;
}

export interface ArenaCamera {
  x: number;
  y: number;
  zoom: number;
  shakeMag: number;
  shakeX: number;
  shakeY: number;
  flashAlpha: number;
  flashColor: string;
}

// ============================================================================
// EXTENSIBLE CAMPAIGN, BOSS & ENDLESS INTERFACES
// ============================================================================

export interface EnemySpawnDef {
  archetypeId: EnemyArchetypeId;
  count: number;
  isElite?: boolean;
  isBoss?: boolean;
  hpMultiplier?: number;
  damageMultiplier?: number;
  spawnDelayMs?: number;
  customName?: string;
}

export interface WaveDef {
  waveNumber: number;
  bannerText: string;
  enemies: EnemySpawnDef[];
}

export interface BossConfig {
  archetypeId: EnemyArchetypeId;
  bossName: string;
  bossTitle: string;
  phase2ThresholdRatio: number; // e.g. 0.5
  phase2Banner: string;
  guardBreakStaggerMs: number;
}

export interface StageUnlockRequirement {
  previousStageId?: string;
  minStarsTotal?: number;
}

export interface StageDef {
  id: string;
  chapterId: string;
  stageNumber: number;
  name: string;
  subtitle: string;
  description: string;
  arenaTheme: ArenaThemeId;
  recommendedPower: number;
  difficultyLabel: string;
  waves: WaveDef[];
  bossConfig?: BossConfig;
  unlockRequirement?: StageUnlockRequirement;
  isExtensiblePlaceholder?: boolean;
}

export interface ChapterDef {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  description: string;
  isImplemented: boolean;
  stages: StageDef[];
}

export interface BossTrialEntry {
  id: string;
  bossName: string;
  bossTitle: string;
  archetypeId: EnemyArchetypeId;
  arenaTheme: ArenaThemeId;
  difficultyLabel: string;
  hpMultiplier: number;
  damageMultiplier: number;
  unlockedByStageId?: string;
  isImplemented: boolean;
}

export interface EndlessRunConfig {
  arenaTheme: ArenaThemeId;
  startingWave: number;
  bossIntervalWaves: number;
}

// ============================================================================
// SAVE SYSTEM INTERFACES
// ============================================================================

export interface StageProgressRecord {
  stageId: string;
  cleared: boolean;
  stars: 0 | 1 | 2 | 3;
  bestTimeMs: number | null;
  bestCombo: number;
  lastPlayedAt: string;
}

export interface ClassMasteryRecord {
  wins: number;
  matchesPlayed: number;
  highestCombo: number;
  totalKOs: number;
}

export interface GameSettings {
  masterVolume: number; // 0..1
  muted: boolean;
  screenShake: boolean;
  controlScheme: 'auto' | 'keyboard' | 'touch';
  showMoveHints: boolean;
}

export interface SaveSlotData {
  slotId: 1 | 2 | 3;
  profileName: string;
  createdAt: string;
  updatedAt: string;
  totalPlayTimeSec: number;
  selectedClass: FighterClassId;
  unlockedStages: string[];
  stageProgress: Record<string, StageProgressRecord>;
  endlessBestWave: number;
  endlessBestScore: number;
  bossTrialsCleared: string[];
  classMastery: Record<FighterClassId, ClassMasteryRecord>;
  settings: GameSettings;
}

export interface MatchSummaryResult {
  mode: GameMode;
  victory: boolean;
  winnerTeam: 'p1' | 'p2' | 'enemy' | 'draw';
  stageId?: string;
  stageName?: string;
  elapsedMs: number;
  starsEarned: 0 | 1 | 2 | 3;
  p1MaxCombo: number;
  p1DamageDealt: number;
  p2MaxCombo?: number;
  p2DamageDealt?: number;
  enemiesDefeated: number;
  endlessWaveReached?: number;
  endlessScore?: number;
  hpRemainingRatio: number;
}
