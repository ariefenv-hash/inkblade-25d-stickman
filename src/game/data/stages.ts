import {
  BossTrialEntry,
  ChapterDef,
  EnemyArchetypeId,
  StageDef,
  WaveDef,
} from '../types';

export const CHAPTER_REGISTRY: ChapterDef[] = [
  {
    id: 'chapter_1',
    order: 1,
    title: '第一章 · 墨影初现',
    subtitle: '五关主线试炼',
    description:
      '从竹林演武场启程，历经断桥、烽火与祭坛的层层试炼，最终登上天巅迎战剑魔无名。',
    isImplemented: true,
    stages: [
      {
        id: 'stage_1_1',
        chapterId: 'chapter_1',
        stageNumber: 1,
        name: '竹林演武场',
        subtitle: '第一关 · 初试锋芒',
        description:
          '青竹摇曳的墨门外院。迎战外门武徒与铁拳力士，熟悉2.5D纵深走位与基础连招。',
        arenaTheme: 'bamboo',
        recommendedPower: 1,
        difficultyLabel: '普通',
        waves: [
          {
            waveNumber: 1,
            bannerText: '第一波 · 外门武徒来袭',
            enemies: [{ archetypeId: 'ink_disciple', count: 2 }],
          },
          {
            waveNumber: 2,
            bannerText: '第二波 · 力士助阵',
            enemies: [
              { archetypeId: 'ink_disciple', count: 2 },
              { archetypeId: 'iron_brawler', count: 1 },
            ],
          },
        ],
      },
      {
        id: 'stage_1_2',
        chapterId: 'chapter_1',
        stageNumber: 2,
        name: '断桥残雪',
        subtitle: '第二关 · 长枪寒影',
        description:
          '寒雪纷飞的古石断桥。长枪禁卫封锁正面，玄影刺客会沿Z轴纵深绕后包抄。',
        arenaTheme: 'bridge',
        recommendedPower: 2,
        difficultyLabel: '进阶',
        unlockRequirement: { previousStageId: 'stage_1_1' },
        waves: [
          {
            waveNumber: 1,
            bannerText: '第一波 · 寒枪守桥',
            enemies: [
              { archetypeId: 'spear_guard', count: 1 },
              { archetypeId: 'ink_disciple', count: 2 },
            ],
          },
          {
            waveNumber: 2,
            bannerText: '第二波 · 暗影包抄',
            enemies: [
              { archetypeId: 'spear_guard', count: 1 },
              { archetypeId: 'shadow_assassin', count: 2 },
            ],
          },
          {
            waveNumber: 3,
            bannerText: '第三波 · 残雪合围',
            enemies: [
              { archetypeId: 'spear_guard', count: 2 },
              { archetypeId: 'iron_brawler', count: 1 },
            ],
          },
        ],
      },
      {
        id: 'stage_1_3',
        chapterId: 'chapter_1',
        stageNumber: 3,
        name: '烽火城垛',
        subtitle: '第三关 · 督军镇关',
        description:
          '战火未熄的边关城头。突破禁卫防线后，需击败拥有霸体重击的精英「炽焰督军」。',
        arenaTheme: 'ramparts',
        recommendedPower: 3,
        difficultyLabel: '困难',
        unlockRequirement: { previousStageId: 'stage_1_2' },
        waves: [
          {
            waveNumber: 1,
            bannerText: '第一波 · 城垛混战',
            enemies: [
              { archetypeId: 'iron_brawler', count: 2 },
              { archetypeId: 'spear_guard', count: 1 },
            ],
          },
          {
            waveNumber: 2,
            bannerText: '第二波 · 死士突袭',
            enemies: [
              { archetypeId: 'shadow_assassin', count: 2 },
              { archetypeId: 'spear_guard', count: 2 },
            ],
          },
          {
            waveNumber: 3,
            bannerText: '最终波 · 炽焰督军降临',
            enemies: [
              {
                archetypeId: 'flame_warden',
                count: 1,
                isElite: true,
                hpMultiplier: 1.05,
              },
              { archetypeId: 'ink_disciple', count: 1 },
            ],
          },
        ],
      },
      {
        id: 'stage_1_4',
        chapterId: 'chapter_1',
        stageNumber: 4,
        name: '幽冥祭坛',
        subtitle: '第四关 · 暗渊试炼',
        description:
          '弥漫紫色魂火的古祭坛。高机动刺客与长枪精锐交替压制，考验精准格挡与空中连击。',
        arenaTheme: 'altar',
        recommendedPower: 4,
        difficultyLabel: '精锐',
        unlockRequirement: { previousStageId: 'stage_1_3' },
        waves: [
          {
            waveNumber: 1,
            bannerText: '第一波 · 祭坛暗影',
            enemies: [
              { archetypeId: 'shadow_assassin', count: 3 },
              { archetypeId: 'iron_brawler', count: 1 },
            ],
          },
          {
            waveNumber: 2,
            bannerText: '第二波 · 枪阵锁魂',
            enemies: [
              { archetypeId: 'spear_guard', count: 2, isElite: true, hpMultiplier: 1.15 },
              { archetypeId: 'shadow_assassin', count: 2 },
            ],
          },
          {
            waveNumber: 3,
            bannerText: '最终波 · 双煞镇坛',
            enemies: [
              {
                archetypeId: 'flame_warden',
                count: 1,
                isElite: true,
                customName: '镇坛赤煞',
                hpMultiplier: 0.95,
              },
              {
                archetypeId: 'shadow_assassin',
                count: 2,
                isElite: true,
                hpMultiplier: 1.25,
              },
            ],
          },
        ],
      },
      {
        id: 'stage_1_5',
        chapterId: 'chapter_1',
        stageNumber: 5,
        name: '天巅决战',
        subtitle: '第五关 · 首领战：天巅剑魔',
        description:
          '云海雷鸣之巅，迎战第一章终极首领「天巅剑魔 · 无名」。击破护盾条可令其陷入硬直，半血后将触发二阶段觉醒！',
        arenaTheme: 'summit',
        recommendedPower: 5,
        difficultyLabel: '首领',
        unlockRequirement: { previousStageId: 'stage_1_4' },
        bossConfig: {
          archetypeId: 'sword_demon_boss',
          bossName: '天巅剑魔 · 无名',
          bossTitle: '第一章最终首领',
          phase2ThresholdRatio: 0.5,
          phase2Banner: '剑魔觉醒 · 绯红杀意沸腾！',
          guardBreakStaggerMs: 2200,
        },
        waves: [
          {
            waveNumber: 1,
            bannerText: '前哨战 · 剑魔亲卫',
            enemies: [
              { archetypeId: 'spear_guard', count: 1 },
              { archetypeId: 'shadow_assassin', count: 1 },
            ],
          },
          {
            waveNumber: 2,
            bannerText: '首领战 · 天巅剑魔无名',
            enemies: [
              {
                archetypeId: 'sword_demon_boss',
                count: 1,
                isBoss: true,
                hpMultiplier: 1.0,
              },
            ],
          },
        ],
      },
    ],
  },
  // =========================================================================
  // PRE-RESERVED EXTENSIBLE CHAPTERS (后续主线关卡扩展接口)
  // =========================================================================
  {
    id: 'chapter_2',
    order: 2,
    title: '第二章 · 沧海龙宫',
    subtitle: '后续主线扩展槽位',
    description:
      '已预留标准化关卡与多阶段水下首领接口。新增关卡只需向 CHAPTER_REGISTRY 注册 StageDef 对象即可无缝接入。',
    isImplemented: false,
    stages: [
      {
        id: 'stage_2_1',
        chapterId: 'chapter_2',
        stageNumber: 6,
        name: '珊瑚迷津',
        subtitle: '第六关 · 敬请期待',
        description: '第二章首关预留接口，支持潮汐地形与全新敌对势力配置。',
        arenaTheme: 'bridge',
        recommendedPower: 6,
        difficultyLabel: '待开放',
        waves: [],
        isExtensiblePlaceholder: true,
      },
      {
        id: 'stage_2_5',
        chapterId: 'chapter_2',
        stageNumber: 10,
        name: '深海龙殿',
        subtitle: '第十关 · 龙王首领战预留',
        description: '第二章终极Boss战扩展接口，复用 BossConfig 多阶段机制。',
        arenaTheme: 'altar',
        recommendedPower: 8,
        difficultyLabel: '首领预留',
        waves: [],
        isExtensiblePlaceholder: true,
      },
    ],
  },
  {
    id: 'chapter_3',
    order: 3,
    title: '第三章 · 九重天阙',
    subtitle: '终章扩展槽位',
    description:
      '天界武道终局篇章扩展位，预留高阶Boss连战与动态天气场域接口。',
    isImplemented: false,
    stages: [
      {
        id: 'stage_3_1',
        chapterId: 'chapter_3',
        stageNumber: 11,
        name: '南天门阙',
        subtitle: '第十一关 · 敬请期待',
        description: '第三章高阶主线关卡扩展槽位。',
        arenaTheme: 'summit',
        recommendedPower: 9,
        difficultyLabel: '待开放',
        waves: [],
        isExtensiblePlaceholder: true,
      },
    ],
  },
];

export const BOSS_TRIAL_REGISTRY: BossTrialEntry[] = [
  {
    id: 'boss_flame_warden',
    bossName: '炽焰督军 · 厉岩',
    bossTitle: '边关重装督军',
    archetypeId: 'flame_warden',
    arenaTheme: 'ramparts',
    difficultyLabel: '挑战 · 精锐',
    hpMultiplier: 1.45,
    damageMultiplier: 1.1,
    isImplemented: true,
  },
  {
    id: 'boss_sword_demon',
    bossName: '天巅剑魔 · 无名',
    bossTitle: '双阶段觉醒剑魔',
    archetypeId: 'sword_demon_boss',
    arenaTheme: 'summit',
    difficultyLabel: '挑战 · 宗师',
    hpMultiplier: 1.25,
    damageMultiplier: 1.1,
    isImplemented: true,
  },
  {
    id: 'boss_abyss_dragon_reserved',
    bossName: '沧海龙君（扩展预留）',
    bossTitle: '第二章Boss试炼接口',
    archetypeId: 'sword_demon_boss',
    arenaTheme: 'altar',
    difficultyLabel: '扩展接口',
    hpMultiplier: 1.5,
    damageMultiplier: 1.2,
    isImplemented: false,
  },
];

export function getAllImplementedStages(): StageDef[] {
  return CHAPTER_REGISTRY.filter((c) => c.isImplemented).flatMap((c) => c.stages);
}

export function getStageById(stageId: string): StageDef | undefined {
  for (const chapter of CHAPTER_REGISTRY) {
    const found = chapter.stages.find((s) => s.id === stageId);
    if (found) return found;
  }
  return undefined;
}

/**
 * Extensible Endless Mode Wave Generator:
 * Scales enemy count, HP, damage, and spawns Elite / Boss waves every 5 waves.
 */
export function generateEndlessWave(waveNumber: number): WaveDef {
  const hpMult = 1 + (waveNumber - 1) * 0.12;
  const dmgMult = 1 + Math.floor((waveNumber - 1) / 3) * 0.08;

  if (waveNumber % 5 === 0) {
    const isMajorBoss = waveNumber % 10 === 0;
    return {
      waveNumber,
      bannerText: `无限试炼第 ${waveNumber} 波 · 首领降临`,
      enemies: [
        {
          archetypeId: isMajorBoss ? 'sword_demon_boss' : 'flame_warden',
          count: 1,
          isBoss: true,
          isElite: true,
          hpMultiplier: hpMult * 0.95,
          damageMultiplier: dmgMult,
        },
        ...(waveNumber >= 10
          ? [
              {
                archetypeId: 'shadow_assassin' as EnemyArchetypeId,
                count: 1,
                hpMultiplier: hpMult * 0.8,
                damageMultiplier: dmgMult,
              },
            ]
          : []),
      ],
    };
  }

  const pool: EnemyArchetypeId[] = [
    'ink_disciple',
    'iron_brawler',
    'spear_guard',
    'shadow_assassin',
  ];

  const totalCount = Math.min(5, 2 + Math.floor(waveNumber / 2));
  const counts: Partial<Record<EnemyArchetypeId, number>> = {};

  for (let i = 0; i < totalCount; i++) {
    const maxIdx = waveNumber === 1 ? 2 : pool.length;
    const pick = pool[(waveNumber + i * 3) % maxIdx];
    counts[pick] = (counts[pick] || 0) + 1;
  }

  const enemies = Object.entries(counts).map(([arch, count]) => ({
    archetypeId: arch as EnemyArchetypeId,
    count: count || 1,
    isElite: waveNumber >= 4 && Math.random() < 0.25,
    hpMultiplier: hpMult,
    damageMultiplier: dmgMult,
  }));

  return {
    waveNumber,
    bannerText: `无限试炼第 ${waveNumber} 波`,
    enemies,
  };
}
