import {
  AttributeKey,
  AttributeRecord,
  CareerStage,
  DevelopmentObjectiveRecord,
  DevelopmentProfile,
  DevelopmentStage,
  GameRecord,
  Position,
  TrainingSessionRecord,
} from '../types/career';
import { resolveArchetypeDefinition } from './archetypeEngine';
import { ATTRIBUTE_CATALOG, clampAttributeRating } from './attributeEngine';
import { computeAggregateStats } from './statisticsEngine';

export interface DevelopmentProfileConfig {
  id: DevelopmentProfile;
  label: string;
  description: string;
  potentialDelta: number;
  growthRateMultiplier: number;
  earlyBoost: number;
  lateBoost: number;
}

export const DEVELOPMENT_PROFILES: Record<DevelopmentProfile, DevelopmentProfileConfig> = {
  early_developer: {
    id: 'early_developer',
    label: 'Early Developer',
    description: 'Rapid prep and young-pro growth with earlier physical maturity and moderate ceiling.',
    potentialDelta: -1,
    growthRateMultiplier: 1.12,
    earlyBoost: 0.2,
    lateBoost: -0.15,
  },
  normal_developer: {
    id: 'normal_developer',
    label: 'Normal Developer',
    description: 'Balanced long-term basketball progression peaking cleanly in mid-20s prime years.',
    potentialDelta: 0,
    growthRateMultiplier: 1.0,
    earlyBoost: 0,
    lateBoost: 0,
  },
  late_developer: {
    id: 'late_developer',
    label: 'Late Developer',
    description: 'Gradual early foundation followed by explosive prime-window skill breakthroughs.',
    potentialDelta: 2,
    growthRateMultiplier: 0.92,
    earlyBoost: -0.15,
    lateBoost: 0.25,
  },
  high_potential: {
    id: 'high_potential',
    label: 'High Potential',
    description: 'Blue-chip franchise prospect ceiling with raised attribute caps and efficient upgrades.',
    potentialDelta: 5,
    growthRateMultiplier: 1.18,
    earlyBoost: 0.1,
    lateBoost: 0.15,
  },
  low_potential: {
    id: 'low_potential',
    label: 'Low Potential',
    description: 'Role-player projection requiring disciplined training to squeeze value below tighter caps.',
    potentialDelta: -5,
    growthRateMultiplier: 0.82,
    earlyBoost: -0.1,
    lateBoost: -0.2,
  },
  custom: {
    id: 'custom',
    label: 'Custom Profile',
    description: 'User-tuned development pace scaling training yield and progression point efficiency.',
    potentialDelta: 1,
    growthRateMultiplier: 1.0,
    earlyBoost: 0,
    lateBoost: 0,
  },
};

export const DEVELOPMENT_PROFILE_LIST: DevelopmentProfileConfig[] = Object.values(DEVELOPMENT_PROFILES);

const STAGE_BASE_OFFSET: Record<CareerStage, number> = {
  'High School': 0,
  AAU: 4,
  College: 9,
  NBA: 13,
};

const POSITION_ATTRIBUTE_BIAS: Record<Position, Partial<Record<AttributeKey, number>>> = {
  PG: {
    pass_accuracy: 9,
    ball_handle: 10,
    speed_with_ball: 9,
    speed: 6,
    agility: 6,
    three_point: 5,
    mid_range: 4,
    perimeter_defense: 3,
    steal: 4,
    standing_dunk: -14,
    post_control: -10,
    interior_defense: -12,
    block: -12,
    offensive_rebound: -12,
    defensive_rebound: -8,
    strength: -7,
  },
  SG: {
    three_point: 8,
    mid_range: 7,
    driving_layup: 5,
    ball_handle: 4,
    speed_with_ball: 4,
    perimeter_defense: 6,
    steal: 4,
    speed: 5,
    agility: 5,
    standing_dunk: -10,
    post_control: -7,
    interior_defense: -8,
    block: -9,
    offensive_rebound: -8,
    defensive_rebound: -4,
  },
  SF: {
    driving_layup: 5,
    driving_dunk: 5,
    mid_range: 4,
    three_point: 4,
    perimeter_defense: 5,
    interior_defense: 2,
    defensive_rebound: 3,
    speed: 3,
    agility: 3,
    strength: 3,
    vertical: 4,
    standing_dunk: -3,
  },
  PF: {
    close_shot: 7,
    standing_dunk: 7,
    driving_dunk: 4,
    post_control: 7,
    interior_defense: 8,
    block: 6,
    offensive_rebound: 7,
    defensive_rebound: 9,
    strength: 8,
    ball_handle: -9,
    speed_with_ball: -10,
    speed: -5,
    agility: -5,
  },
  C: {
    close_shot: 10,
    standing_dunk: 12,
    post_control: 10,
    interior_defense: 13,
    block: 11,
    offensive_rebound: 11,
    defensive_rebound: 13,
    strength: 12,
    ball_handle: -14,
    speed_with_ball: -15,
    speed: -10,
    agility: -10,
    perimeter_defense: -10,
    three_point: -6,
  },
};

export function computeAgeFromDob(dateOfBirth: string | undefined): number {
  if (!dateOfBirth || !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) {
    return 18;
  }
  const birthYear = Number(dateOfBirth.slice(0, 4));
  const simReferenceYear = 2026;
  const rawAge = simReferenceYear - birthYear;
  return Math.max(14, Math.min(44, rawAge));
}

export function deriveDevelopmentStage(age: number, stage: CareerStage): DevelopmentStage {
  if (stage === 'High School' || stage === 'AAU' || age <= 19) {
    return 'Prospect';
  }
  if (stage === 'College' || age <= 23) {
    return 'Rising';
  }
  if (age <= 30) {
    return 'Prime';
  }
  return 'Veteran';
}

export function getEffectiveDevelopmentMultiplier(params: {
  profile: DevelopmentProfile;
  customDevRate?: number;
  age: number;
  developmentStage: DevelopmentStage;
}): number {
  const cfg = DEVELOPMENT_PROFILES[params.profile] || DEVELOPMENT_PROFILES.normal_developer;
  let baseMult =
    params.profile === 'custom'
      ? Math.max(0.5, Math.min(1.5, params.customDevRate ?? 1.0))
      : cfg.growthRateMultiplier;

  if (params.developmentStage === 'Prospect') {
    baseMult += cfg.earlyBoost;
  } else if (params.developmentStage === 'Prime') {
    baseMult += cfg.lateBoost;
  } else if (params.developmentStage === 'Veteran') {
    baseMult *= 0.85;
  }

  return Math.max(0.6, Math.min(1.5, Math.round(baseMult * 100) / 100));
}

export function getAttributeUpgradeCost(params: {
  attributeKey: AttributeKey;
  currentValue: number;
  potentialValue: number;
  maxCap: number;
  position: Position;
  archetypeName: string;
  developmentProfile: DevelopmentProfile;
  developmentStage: DevelopmentStage;
}): number {
  const { currentValue, potentialValue, maxCap, position, archetypeName, developmentProfile, developmentStage } =
    params;

  let baseCost = 1;
  if (currentValue >= 94) baseCost = 5;
  else if (currentValue >= 88) baseCost = 4;
  else if (currentValue >= 80) baseCost = 3;
  else if (currentValue >= 70) baseCost = 2;
  else baseCost = 1;

  // Diminishing returns as attribute approaches ceiling
  const effectiveCeiling = Math.min(potentialValue, maxCap, 99);
  const headroom = effectiveCeiling - currentValue;
  if (headroom <= 2 && currentValue >= 78) {
    baseCost += 1;
  }

  // Archetype primary focus attributes get 1 point discount on high tiers (floor 1)
  const arch = resolveArchetypeDefinition(archetypeName, position);
  if (arch.recommendedAttributes.includes(params.attributeKey) && baseCost > 1) {
    baseCost -= 1;
  }

  // Low potential adds friction above 80
  if (developmentProfile === 'low_potential' && currentValue >= 80) {
    baseCost += 1;
  }
  if (developmentProfile === 'high_potential' && currentValue >= 85 && baseCost > 2) {
    baseCost -= 1;
  }
  if (developmentStage === 'Veteran' && currentValue >= 82) {
    baseCost += 1;
  }

  return Math.max(1, Math.min(8, baseCost));
}

export interface GeneratedAttributeSeed {
  key: AttributeKey;
  label: string;
  category: string;
  startingValue: number;
  currentValue: number;
  potentialValue: number;
  maxCap: number;
}

export function buildAttributeSeedMap(params: {
  position: Position;
  archetypeName: string;
  startingStage: CareerStage;
  developmentProfile: DevelopmentProfile;
  existingValues?: Record<string, number>;
}): GeneratedAttributeSeed[] {
  const posBias = POSITION_ATTRIBUTE_BIAS[params.position] || {};
  const arch = resolveArchetypeDefinition(params.archetypeName, params.position);
  const stageOffset = STAGE_BASE_OFFSET[params.startingStage] ?? 0;
  const profileCfg =
    DEVELOPMENT_PROFILES[params.developmentProfile] || DEVELOPMENT_PROFILES.normal_developer;

  return ATTRIBUTE_CATALOG.map((def) => {
    const pBias = posBias[def.key] ?? 0;
    const aStart = arch.attributeOffsets[def.key] ?? 0;
    const aPot = arch.potentialOffsets[def.key] ?? aStart;

    const computedStart = clampAttributeRating(def.defaultBase + pBias + aStart + stageOffset);
    const preservedCurrent =
      params.existingValues && typeof params.existingValues[def.key] === 'number'
        ? clampAttributeRating(params.existingValues[def.key])
        : computedStart;

    const rawPot =
      Math.max(computedStart + 12, def.defaultBase + pBias + aPot + 24) + profileCfg.potentialDelta;
    const maxCap = Math.min(99, Math.max(preservedCurrent + 4, clampAttributeRating(rawPot + 4)));
    const potentialValue = Math.min(maxCap, Math.max(preservedCurrent, clampAttributeRating(rawPot)));

    return {
      key: def.key,
      label: def.label,
      category: def.category,
      startingValue: computedStart,
      currentValue: preservedCurrent,
      potentialValue,
      maxCap,
    };
  });
}

export interface DevelopmentObjectiveTemplate {
  key: string;
  title: string;
  description: string;
  category: string;
  targetValue: number;
  xpReward: number;
  pointsReward: number;
  computeCurrent: (ctx: {
    games: GameRecord[];
    attributes: AttributeRecord[];
    trainingSessions: TrainingSessionRecord[];
    overallRating: number;
  }) => number;
}

export const DEVELOPMENT_OBJECTIVE_TEMPLATES: DevelopmentObjectiveTemplate[] = [
  {
    key: 'obj_log_3_games',
    title: 'Establish Tape',
    description: 'Log 3 Player Lock games in Game Center to build your scouting sample.',
    category: 'Gameplay',
    targetValue: 3,
    xpReward: 200,
    pointsReward: 2,
    computeCurrent: ({ games }) => games.length,
  },
  {
    key: 'obj_score_100_pts',
    title: 'Century Scorer',
    description: 'Score 100 cumulative career points across logged matchups.',
    category: 'Scoring',
    targetValue: 100,
    xpReward: 250,
    pointsReward: 2,
    computeCurrent: ({ games }) => computeAggregateStats(games).totals.points,
  },
  {
    key: 'obj_complete_3_drills',
    title: 'Gym Rat Routine',
    description: 'Complete 3 structured training facility drills.',
    category: 'Training',
    targetValue: 3,
    xpReward: 180,
    pointsReward: 2,
    computeCurrent: ({ trainingSessions }) => trainingSessions.length,
  },
  {
    key: 'obj_25_assists',
    title: 'Playmaking Vision',
    description: 'Record 25 total career assists.',
    category: 'Playmaking',
    targetValue: 25,
    xpReward: 220,
    pointsReward: 2,
    computeCurrent: ({ games }) => computeAggregateStats(games).totals.assists,
  },
  {
    key: 'obj_25_stocks',
    title: 'Two-Way Disruption',
    description: 'Accumulate 15 combined steals and blocks across games.',
    category: 'Defense',
    targetValue: 15,
    xpReward: 240,
    pointsReward: 2,
    computeCurrent: ({ games }) => {
      const totals = computeAggregateStats(games).totals;
      return totals.steals + totals.blocks;
    },
  },
  {
    key: 'obj_reach_75_ovr',
    title: 'Breakout Prospect',
    description: 'Develop your attributes until your Overall Rating reaches 75 OVR.',
    category: 'Rating',
    targetValue: 75,
    xpReward: 350,
    pointsReward: 3,
    computeCurrent: ({ overallRating }) => overallRating,
  },
];

export function evaluateObjectivesProgress(params: {
  existingObjectives: DevelopmentObjectiveRecord[];
  games: GameRecord[];
  attributes: AttributeRecord[];
  trainingSessions: TrainingSessionRecord[];
  overallRating: number;
}): Array<{
  key: string;
  currentValue: number;
  newlyCompleted: boolean;
  xpReward: number;
  pointsReward: number;
  title: string;
}> {
  const existingMap = new Map(params.existingObjectives.map((o) => [o.key, o]));

  return DEVELOPMENT_OBJECTIVE_TEMPLATES.map((tpl) => {
    const existing = existingMap.get(tpl.key);
    const rawVal = Math.max(
      0,
      Math.round(
        tpl.computeCurrent({
          games: params.games,
          attributes: params.attributes,
          trainingSessions: params.trainingSessions,
          overallRating: params.overallRating,
        }),
      ),
    );
    const clampedVal = Math.min(tpl.targetValue, rawVal);
    const alreadyDone = Boolean(existing?.completed);
    const nowDone = alreadyDone || rawVal >= tpl.targetValue;

    return {
      key: tpl.key,
      currentValue: alreadyDone ? tpl.targetValue : clampedVal,
      newlyCompleted: !alreadyDone && nowDone,
      xpReward: tpl.xpReward,
      pointsReward: tpl.pointsReward,
      title: tpl.title,
    };
  });
}
