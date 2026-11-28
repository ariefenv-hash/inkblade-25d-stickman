import { getAllImplementedStages } from '../data/stages';
import {
  FighterClassId,
  GameSettings,
  MatchSummaryResult,
  SaveSlotData,
} from '../types';

const SLOTS_KEY = 'inkblade_25d_save_slots_v1';
const ACTIVE_SLOT_KEY = 'inkblade_25d_active_slot_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.65,
  muted: false,
  screenShake: true,
  controlScheme: 'auto',
  showMoveHints: true,
};

export function createEmptySlot(slotId: 1 | 2 | 3, profileName?: string): SaveSlotData {
  const now = new Date().toISOString();
  return {
    slotId,
    profileName: profileName ?? `武者存档 ${slotId}`,
    createdAt: now,
    updatedAt: now,
    totalPlayTimeSec: 0,
    selectedClass: 'ronin',
    unlockedStages: ['stage_1_1'],
    stageProgress: {},
    endlessBestWave: 0,
    endlessBestScore: 0,
    bossTrialsCleared: [],
    classMastery: {
      ronin: { wins: 0, matchesPlayed: 0, highestCombo: 0, totalKOs: 0 },
      brawler: { wins: 0, matchesPlayed: 0, highestCombo: 0, totalKOs: 0 },
      lancer: { wins: 0, matchesPlayed: 0, highestCombo: 0, totalKOs: 0 },
      phantom: { wins: 0, matchesPlayed: 0, highestCombo: 0, totalKOs: 0 },
    },
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadAllSaveSlots(): Record<1 | 2 | 3, SaveSlotData> {
  try {
    const raw = localStorage.getItem(SLOTS_KEY);
    if (!raw) {
      const initial = {
        1: createEmptySlot(1, '主线武者'),
        2: createEmptySlot(2, '备用存档 2'),
        3: createEmptySlot(3, '备用存档 3'),
      };
      localStorage.setItem(SLOTS_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<Record<1 | 2 | 3, SaveSlotData>>;
    return {
      1: normalizeSlot(parsed[1], 1),
      2: normalizeSlot(parsed[2], 2),
      3: normalizeSlot(parsed[3], 3),
    };
  } catch {
    return {
      1: createEmptySlot(1, '主线武者'),
      2: createEmptySlot(2, '备用存档 2'),
      3: createEmptySlot(3, '备用存档 3'),
    };
  }
}

function normalizeSlot(
  data: Partial<SaveSlotData> | undefined,
  slotId: 1 | 2 | 3
): SaveSlotData {
  const base = createEmptySlot(slotId);
  if (!data) return base;
  return {
    ...base,
    ...data,
    slotId,
    unlockedStages:
      Array.isArray(data.unlockedStages) && data.unlockedStages.length > 0
        ? Array.from(new Set(['stage_1_1', ...data.unlockedStages]))
        : ['stage_1_1'],
    stageProgress: data.stageProgress ?? {},
    bossTrialsCleared: Array.isArray(data.bossTrialsCleared)
      ? data.bossTrialsCleared
      : [],
    classMastery: {
      ...base.classMastery,
      ...(data.classMastery ?? {}),
    },
    settings: {
      ...DEFAULT_SETTINGS,
      ...(data.settings ?? {}),
    },
  };
}

export function saveAllSlots(slots: Record<1 | 2 | 3, SaveSlotData>) {
  try {
    localStorage.setItem(SLOTS_KEY, JSON.stringify(slots));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function getActiveSlotId(): 1 | 2 | 3 {
  try {
    const raw = localStorage.getItem(ACTIVE_SLOT_KEY);
    if (raw === '2') return 2;
    if (raw === '3') return 3;
    return 1;
  } catch {
    return 1;
  }
}

export function setActiveSlotId(slotId: 1 | 2 | 3) {
  try {
    localStorage.setItem(ACTIVE_SLOT_KEY, String(slotId));
  } catch {
    // ignore
  }
}

export function applyMatchResultToSlot(
  slot: SaveSlotData,
  p1Class: FighterClassId,
  result: MatchSummaryResult,
  bossTrialId?: string
): SaveSlotData {
  const now = new Date().toISOString();
  const next: SaveSlotData = {
    ...slot,
    updatedAt: now,
    totalPlayTimeSec:
      slot.totalPlayTimeSec + Math.max(1, Math.round(result.elapsedMs / 1000)),
    selectedClass: p1Class,
    unlockedStages: [...slot.unlockedStages],
    stageProgress: { ...slot.stageProgress },
    bossTrialsCleared: [...slot.bossTrialsCleared],
    classMastery: {
      ...slot.classMastery,
      [p1Class]: { ...slot.classMastery[p1Class] },
    },
  };

  // Class Mastery update
  const mastery = next.classMastery[p1Class];
  mastery.matchesPlayed += 1;
  if (result.victory && result.winnerTeam === 'p1') {
    mastery.wins += 1;
  }
  mastery.highestCombo = Math.max(mastery.highestCombo, result.p1MaxCombo);
  mastery.totalKOs += result.enemiesDefeated;

  // Campaign Stage Progress & Next Stage Unlock
  if (result.mode === 'campaign' && result.stageId) {
    const prev = next.stageProgress[result.stageId];
    const cleared = Boolean(prev?.cleared) || result.victory;
    const stars = Math.max(prev?.stars ?? 0, result.starsEarned) as 0 | 1 | 2 | 3;
    const bestTimeMs =
      result.victory
        ? prev?.bestTimeMs != null
          ? Math.min(prev.bestTimeMs, result.elapsedMs)
          : result.elapsedMs
        : prev?.bestTimeMs ?? null;

    next.stageProgress[result.stageId] = {
      stageId: result.stageId,
      cleared,
      stars,
      bestTimeMs,
      bestCombo: Math.max(prev?.bestCombo ?? 0, result.p1MaxCombo),
      lastPlayedAt: now,
    };

    if (result.victory) {
      const stages = getAllImplementedStages();
      const idx = stages.findIndex((s) => s.id === result.stageId);
      if (idx >= 0 && idx + 1 < stages.length) {
        const nextStageId = stages[idx + 1].id;
        if (!next.unlockedStages.includes(nextStageId)) {
          next.unlockedStages.push(nextStageId);
        }
      }
    }
  }

  // Endless Mode High Score
  if (result.mode === 'endless') {
    if (result.endlessWaveReached) {
      next.endlessBestWave = Math.max(
        next.endlessBestWave,
        result.endlessWaveReached
      );
    }
    if (result.endlessScore) {
      next.endlessBestScore = Math.max(
        next.endlessBestScore,
        result.endlessScore
      );
    }
  }

  // Boss Trial Record
  if (result.mode === 'boss_trial' && result.victory && bossTrialId) {
    if (!next.bossTrialsCleared.includes(bossTrialId)) {
      next.bossTrialsCleared.push(bossTrialId);
    }
  }

  return next;
}

export function exportSlotAsJson(slot: SaveSlotData): string {
  return JSON.stringify(
    {
      format: 'inkblade_25d_save_v1',
      exportedAt: new Date().toISOString(),
      slot,
    },
    null,
    2
  );
}

export function parseImportedSlotJson(
  rawJson: string,
  targetSlotId: 1 | 2 | 3
): SaveSlotData | null {
  try {
    const parsed = JSON.parse(rawJson) as {
      format?: string;
      slot?: Partial<SaveSlotData>;
    };
    if (!parsed || parsed.format !== 'inkblade_25d_save_v1' || !parsed.slot) {
      return null;
    }
    return normalizeSlot(parsed.slot, targetSlotId);
  } catch {
    return null;
  }
}
