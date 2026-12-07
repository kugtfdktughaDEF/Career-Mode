import { XpBreakdown } from '../types/career';

export const XP_CONFIG = {
  initialCareerBonus: 250,
  baseGamePlayed: 45,
  dnpBase: 10,
  perPoint: 4,
  maxScoringXp: 240,
  perRebound: 5,
  maxReboundingXp: 100,
  perAssist: 7,
  maxPlaymakingXp: 105,
  perSteal: 14,
  perBlock: 14,
  maxDefenseXp: 140,
  winBonus: 50,
  doubleDoubleBonus: 65,
  tripleDoubleBonus: 140,
  thirtyPointMilestone: 55,
  fortyPointMilestone: 95,
  firstGameMilestone: 50,
  careerHighBonus: 45,
  maxRecordsXp: 90,
  perTurnoverPenalty: 5,
  maxGameXp: 950,
  minActiveGameXp: 35,
  levelBaseXp: 1000,
  levelStepIncrement: 250,
  starterProgressionPoints: 2,
  progressionPointsPerLevel: 3,
} as const;

export interface GameXpInput {
  minutes: number;
  points: number;
  rebounds: number;
  assists: number;
  steals: number;
  blocks: number;
  turnovers: number;
  result: 'W' | 'L';
  doubleDouble: boolean;
  tripleDouble: boolean;
}

export interface GameXpRecordContext {
  isFirstGame?: boolean;
  brokenRecordCount?: number;
}

export function calculateGameXp(
  input: GameXpInput,
  context: GameXpRecordContext = {},
): XpBreakdown {
  const active = input.minutes > 0 || input.points > 0 || input.rebounds > 0 || input.assists > 0;
  const base = active ? XP_CONFIG.baseGamePlayed : XP_CONFIG.dnpBase;

  const turnoverDrag = Math.max(0, input.turnovers) * XP_CONFIG.perTurnoverPenalty;
  const rawScoring = Math.min(XP_CONFIG.maxScoringXp, Math.max(0, input.points) * XP_CONFIG.perPoint);
  const scoring = Math.max(0, rawScoring - turnoverDrag);

  const rebounding = Math.min(
    XP_CONFIG.maxReboundingXp,
    Math.max(0, input.rebounds) * XP_CONFIG.perRebound,
  );
  const playmaking = Math.min(
    XP_CONFIG.maxPlaymakingXp,
    Math.max(0, input.assists) * XP_CONFIG.perAssist,
  );
  const defense = Math.min(
    XP_CONFIG.maxDefenseXp,
    Math.max(0, input.steals) * XP_CONFIG.perSteal +
      Math.max(0, input.blocks) * XP_CONFIG.perBlock,
  );
  const winBonus = active && input.result === 'W' ? XP_CONFIG.winBonus : 0;

  let milestones = 0;
  if (input.tripleDouble) {
    milestones += XP_CONFIG.tripleDoubleBonus;
  } else if (input.doubleDouble) {
    milestones += XP_CONFIG.doubleDoubleBonus;
  }
  if (input.points >= 40) {
    milestones += XP_CONFIG.fortyPointMilestone;
  } else if (input.points >= 30) {
    milestones += XP_CONFIG.thirtyPointMilestone;
  }
  if (context.isFirstGame && active) {
    milestones += XP_CONFIG.firstGameMilestone;
  }

  const recordHits = Math.max(0, context.brokenRecordCount ?? 0);
  const records = Math.min(XP_CONFIG.maxRecordsXp, recordHits * XP_CONFIG.careerHighBonus);

  const rawTotal =
    base + scoring + rebounding + playmaking + defense + winBonus + milestones + records;

  const minFloor = active ? XP_CONFIG.minActiveGameXp : XP_CONFIG.dnpBase;
  const total = Math.min(XP_CONFIG.maxGameXp, Math.max(minFloor, Math.round(rawTotal)));

  return {
    base,
    scoring,
    rebounding,
    playmaking,
    defense,
    winBonus,
    milestones,
    records,
    total,
  };
}

export interface ProgressionState {
  xpBalance: number;
  progressionLevel: number;
  progressionXpIntoLevel: number;
  progressionXpForNextLevel: number;
}

export function calculateProgressionFromXp(totalXp: number): ProgressionState {
  const safeXp = Math.max(0, Math.round(totalXp));
  let level = 1;
  let remaining = safeXp;
  let needed = XP_CONFIG.levelBaseXp;

  while (level < 99 && remaining >= needed) {
    remaining -= needed;
    level += 1;
    needed = XP_CONFIG.levelBaseXp + (level - 1) * XP_CONFIG.levelStepIncrement;
  }

  return {
    xpBalance: safeXp,
    progressionLevel: level,
    progressionXpIntoLevel: Math.max(0, remaining),
    progressionXpForNextLevel: needed,
  };
}

export interface ProgressionPointsSummary extends ProgressionState {
  totalPointsEarned: number;
  progressionPointsSpent: number;
  availableProgressionPoints: number;
}

export function calculateLevelAndPoints(
  totalXp: number,
  bonusPointsEarned = 0,
  spentPoints = 0,
): ProgressionPointsSummary {
  const state = calculateProgressionFromXp(totalXp);
  const levelPoints =
    XP_CONFIG.starterProgressionPoints +
    Math.max(0, state.progressionLevel - 1) * XP_CONFIG.progressionPointsPerLevel;
  const totalPointsEarned = levelPoints + Math.max(0, Math.round(bonusPointsEarned));
  const safeSpent = Math.max(0, Math.round(spentPoints));
  // Clamp available points >= 0 so game edit/delete XP reversals cannot create negative pools
  const availableProgressionPoints = Math.max(0, totalPointsEarned - safeSpent);

  return {
    ...state,
    totalPointsEarned,
    progressionPointsSpent: safeSpent,
    availableProgressionPoints,
  };
}
