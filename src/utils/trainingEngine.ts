import {
  AttributeKey,
  AttributeRecord,
  TrainingCategory,
  TrainingDifficulty,
  TrainingSessionRecord,
} from '../types/career';
import { clampAttributeRating } from './attributeEngine';

export const TRAINING_LIMITS = {
  maxSessionsPerDay: 2,
  sameDrillCooldownHours: 12,
} as const;

export const TRAINING_CATEGORY_ORDER: TrainingCategory[] = [
  'Shooting',
  'Finishing',
  'Ball Handling',
  'Playmaking',
  'Perimeter Defense',
  'Interior Defense',
  'Rebounding',
  'Physical Conditioning',
];

export interface TrainingDrillDefinition {
  drillKey: string;
  sessionName: string;
  category: TrainingCategory;
  targetAttributeKey: AttributeKey;
  targetAttributeLabel: string;
  difficulty: TrainingDifficulty;
  durationMinutes: number;
  baseXpReward: number;
  baseAttributeGain: number;
  basePointsGain: number;
  description: string;
}

export const TRAINING_DRILLS: TrainingDrillDefinition[] = [
  // Shooting
  {
    drillKey: 'drill_corner_three_volume',
    sessionName: 'Corner & Wing Spot-Up Series',
    category: 'Shooting',
    targetAttributeKey: 'three_point',
    targetAttributeLabel: 'Three-Point Shot',
    difficulty: 'Pro',
    durationMinutes: 35,
    baseXpReward: 165,
    baseAttributeGain: 1,
    basePointsGain: 0,
    description: 'High-rep perimeter catch-and-shoot balance work off relocating flares.',
  },
  {
    drillKey: 'drill_pullup_midrange',
    sessionName: 'Elbow Pull-Up Footwork',
    category: 'Shooting',
    targetAttributeKey: 'mid_range',
    targetAttributeLabel: 'Mid-Range Shot',
    difficulty: 'Standard',
    durationMinutes: 25,
    baseXpReward: 130,
    baseAttributeGain: 1,
    basePointsGain: 0,
    description: 'One-dribble stop-and-pop jumpers from both elbows and short corners.',
  },
  {
    drillKey: 'drill_clutch_free_throws',
    sessionName: 'Fatigue Free-Throw Pressure',
    category: 'Shooting',
    targetAttributeKey: 'free_throw',
    targetAttributeLabel: 'Free Throw',
    difficulty: 'Standard',
    durationMinutes: 20,
    baseXpReward: 115,
    baseAttributeGain: 1,
    basePointsGain: 0,
    description: 'Consecutive free-throw makes between full-court baseline sprints.',
  },

  // Finishing
  {
    drillKey: 'drill_contact_layups',
    sessionName: 'Pad-Contact Layup Finishes',
    category: 'Finishing',
    targetAttributeKey: 'driving_layup',
    targetAttributeLabel: 'Driving Layup',
    difficulty: 'Pro',
    durationMinutes: 35,
    baseXpReward: 160,
    baseAttributeGain: 1,
    basePointsGain: 0,
    description: 'Acrobatic off-hand and euro-step finishes through blocking-pad contact.',
  },
  {
    drillKey: 'drill_floater_touch',
    sessionName: 'Floater & Short Hook Touch',
    category: 'Finishing',
    targetAttributeKey: 'close_shot',
    targetAttributeLabel: 'Close Shot',
    difficulty: 'Standard',
    durationMinutes: 25,
    baseXpReward: 135,
    baseAttributeGain: 1,
    basePointsGain: 0,
    description: 'Soft-touch paint runners and jump hooks over length.',
  },
  {
    drillKey: 'drill_explosive_dunk_lab',
    sessionName: 'Two-Foot & One-Foot Takeoff Lab',
    category: 'Finishing',
    targetAttributeKey: 'driving_dunk',
    targetAttributeLabel: 'Driving Dunk',
    difficulty: 'Elite',
    durationMinutes: 45,
    baseXpReward: 210,
    baseAttributeGain: 1,
    basePointsGain: 1,
    description: 'Explosive lane-attack gather mechanics and rim-finish elevation.',
  },
  {
    drillKey: 'drill_post_seal_dunk',
    sessionName: 'Deep Seal & Post Footwork',
    category: 'Finishing',
    targetAttributeKey: 'post_control',
    targetAttributeLabel: 'Post Control',
    difficulty: 'Pro',
    durationMinutes: 30,
    baseXpReward: 155,
    baseAttributeGain: 1,
    basePointsGain: 0,
    description: 'Drop-step, up-and-under, and low-post seal leverage progression.',
  },

  // Ball Handling
  {
    drillKey: 'drill_tight_combo_handles',
    sessionName: 'Two-Ball Tight Handle Gauntlet',
    category: 'Ball Handling',
    targetAttributeKey: 'ball_handle',
    targetAttributeLabel: 'Ball Handle',
    difficulty: 'Pro',
    durationMinutes: 35,
    baseXpReward: 165,
    baseAttributeGain: 1,
    basePointsGain: 0,
    description: 'Low-dribble change-of-pace counters under active double-team pressure.',
  },
  {
    drillKey: 'drill_first_step_burst',
    sessionName: 'Live-Dribble Burst Acceleration',
    category: 'Ball Handling',
    targetAttributeKey: 'speed_with_ball',
    targetAttributeLabel: 'Speed With Ball',
    difficulty: 'Elite',
    durationMinutes: 40,
    baseXpReward: 195,
    baseAttributeGain: 1,
    basePointsGain: 1,
    description: 'Triple-threat attack angles and north-south transition handle velocity.',
  },

  // Playmaking
  {
    drillKey: 'drill_pnr_pocket_reads',
    sessionName: 'Pick-and-Roll Read Progression',
    category: 'Playmaking',
    targetAttributeKey: 'pass_accuracy',
    targetAttributeLabel: 'Pass Accuracy',
    difficulty: 'Pro',
    durationMinutes: 35,
    baseXpReward: 170,
    baseAttributeGain: 1,
    basePointsGain: 0,
    description: 'Live read pocket feeds, skip passes to weak-side corners, and lob timing.',
  },

  // Perimeter Defense
  {
    drillKey: 'drill_closeout_containment',
    sessionName: 'Mirror Slide & Closeout Containment',
    category: 'Perimeter Defense',
    targetAttributeKey: 'perimeter_defense',
    targetAttributeLabel: 'Perimeter Defense',
    difficulty: 'Pro',
    durationMinutes: 35,
    baseXpReward: 160,
    baseAttributeGain: 1,
    basePointsGain: 0,
    description: 'Screen-navigation footwork, hip-turn speed, and high-hand shot contests.',
  },
  {
    drillKey: 'drill_passing_lane_reads',
    sessionName: 'Passing Lane Anticipation Drill',
    category: 'Perimeter Defense',
    targetAttributeKey: 'steal',
    targetAttributeLabel: 'Steal',
    difficulty: 'Standard',
    durationMinutes: 25,
    baseXpReward: 135,
    baseAttributeGain: 1,
    basePointsGain: 0,
    description: 'Weak-side help positioning and clean dig-strip timing without reaching.',
  },

  // Interior Defense
  {
    drillKey: 'drill_verticality_anchoring',
    sessionName: 'Rim Verticality & Paint Anchor',
    category: 'Interior Defense',
    targetAttributeKey: 'interior_defense',
    targetAttributeLabel: 'Interior Defense',
    difficulty: 'Pro',
    durationMinutes: 35,
    baseXpReward: 165,
    baseAttributeGain: 1,
    basePointsGain: 0,
    description: 'Absorbing paint drives legally while holding verticality inside the arc.',
  },
  {
    drillKey: 'drill_weakside_shot_blocking',
    sessionName: 'Weak-Side Rotation & Block Timing',
    category: 'Interior Defense',
    targetAttributeKey: 'block',
    targetAttributeLabel: 'Block',
    difficulty: 'Elite',
    durationMinutes: 40,
    baseXpReward: 195,
    baseAttributeGain: 1,
    basePointsGain: 1,
    description: 'Two-step rim protection rotations and chase-down contest elevation.',
  },

  // Rebounding
  {
    drillKey: 'drill_defensive_boxout_glass',
    sessionName: 'Contact Box-Out & Outlet Securing',
    category: 'Rebounding',
    targetAttributeKey: 'defensive_rebound',
    targetAttributeLabel: 'Defensive Rebound',
    difficulty: 'Standard',
    durationMinutes: 30,
    baseXpReward: 140,
    baseAttributeGain: 1,
    basePointsGain: 0,
    description: 'Holding inside seal leverage and high-pointing defensive caroms.',
  },
  {
    drillKey: 'drill_offensive_crash_timing',
    sessionName: 'Offensive Crash & Tip-In Timing',
    category: 'Rebounding',
    targetAttributeKey: 'offensive_rebound',
    targetAttributeLabel: 'Offensive Rebound',
    difficulty: 'Pro',
    durationMinutes: 30,
    baseXpReward: 155,
    baseAttributeGain: 1,
    basePointsGain: 0,
    description: 'Wedge-crash angles and second-jump tip positioning on weak-side misses.',
  },

  // Physical Conditioning
  {
    drillKey: 'drill_sprint_agility_combine',
    sessionName: 'Lane Agility & Lateral Sprint Lab',
    category: 'Physical Conditioning',
    targetAttributeKey: 'agility',
    targetAttributeLabel: 'Agility',
    difficulty: 'Pro',
    durationMinutes: 35,
    baseXpReward: 160,
    baseAttributeGain: 1,
    basePointsGain: 0,
    description: 'Change-of-direction shuttle bursts and deceleration footwork.',
  },
  {
    drillKey: 'drill_transition_speed_track',
    sessionName: 'Full-Court Transition Track',
    category: 'Physical Conditioning',
    targetAttributeKey: 'speed',
    targetAttributeLabel: 'Speed',
    difficulty: 'Pro',
    durationMinutes: 30,
    baseXpReward: 155,
    baseAttributeGain: 1,
    basePointsGain: 0,
    description: 'Repeated 94-foot sprint mechanics and stride efficiency.',
  },
  {
    drillKey: 'drill_strength_core_power',
    sessionName: 'Core & Contact Strength Session',
    category: 'Physical Conditioning',
    targetAttributeKey: 'strength',
    targetAttributeLabel: 'Strength',
    difficulty: 'Standard',
    durationMinutes: 35,
    baseXpReward: 145,
    baseAttributeGain: 1,
    basePointsGain: 0,
    description: 'Functional basketball core strength for screens, seals, and bump finishes.',
  },
  {
    drillKey: 'drill_plyo_vertical_jump',
    sessionName: 'Plyometric Vertical Power',
    category: 'Physical Conditioning',
    targetAttributeKey: 'vertical',
    targetAttributeLabel: 'Vertical',
    difficulty: 'Elite',
    durationMinutes: 40,
    baseXpReward: 195,
    baseAttributeGain: 1,
    basePointsGain: 1,
    description: 'Reactive approach jump mechanics and peak explosion conditioning.',
  },
  {
    drillKey: 'drill_fourth_quarter_conditioning',
    sessionName: 'Fourth-Quarter Stamina Conditioning',
    category: 'Physical Conditioning',
    targetAttributeKey: 'stamina',
    targetAttributeLabel: 'Stamina',
    difficulty: 'Standard',
    durationMinutes: 40,
    baseXpReward: 150,
    baseAttributeGain: 1,
    basePointsGain: 0,
    description: 'Aerobic recovery intervals designed to sustain fourth-quarter execution.',
  },
];

export function getTrainingDrillByKey(drillKey: string): TrainingDrillDefinition | undefined {
  return TRAINING_DRILLS.find((d) => d.drillKey === drillKey);
}

export interface TrainingEligibilityResult {
  allowed: boolean;
  reason?: string;
  sessionsToday: number;
  remainingToday: number;
  cooldownRemainingMinutes: number;
  atAttributeCap: boolean;
}

export function canRunTrainingSession(params: {
  drillKey: string;
  recentSessions: TrainingSessionRecord[];
  targetAttribute?: AttributeRecord;
  nowMs?: number;
}): TrainingEligibilityResult {
  const nowMs = params.nowMs ?? Date.now();
  const todayDate = new Date(nowMs).toISOString().slice(0, 10);
  const sessionsToday = params.recentSessions.filter((s) => s.completedDate === todayDate).length;
  const remainingToday = Math.max(0, TRAINING_LIMITS.maxSessionsPerDay - sessionsToday);

  const cooldownMs = TRAINING_LIMITS.sameDrillCooldownHours * 60 * 60 * 1000;
  const latestSameDrill = params.recentSessions
    .filter((s) => s.drillKey === params.drillKey)
    .sort((a, b) => b.completedAtMs - a.completedAtMs)[0];

  let cooldownRemainingMinutes = 0;
  if (latestSameDrill) {
    const elapsed = nowMs - latestSameDrill.completedAtMs;
    if (elapsed < cooldownMs) {
      cooldownRemainingMinutes = Math.ceil((cooldownMs - elapsed) / 60000);
    }
  }

  const ceiling = params.targetAttribute
    ? Math.min(
        params.targetAttribute.potentialValue ?? params.targetAttribute.maxCap,
        params.targetAttribute.maxCap,
        99,
      )
    : 99;
  const atAttributeCap = Boolean(
    params.targetAttribute && params.targetAttribute.currentValue >= ceiling,
  );

  if (sessionsToday >= TRAINING_LIMITS.maxSessionsPerDay) {
    return {
      allowed: false,
      reason: `Daily facility limit reached (${TRAINING_LIMITS.maxSessionsPerDay} sessions per day).`,
      sessionsToday,
      remainingToday: 0,
      cooldownRemainingMinutes,
      atAttributeCap,
    };
  }

  if (cooldownRemainingMinutes > 0) {
    const hours = Math.floor(cooldownRemainingMinutes / 60);
    const mins = cooldownRemainingMinutes % 60;
    const waitLabel = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
    return {
      allowed: false,
      reason: `Drill on recovery cooldown (${waitLabel} remaining).`,
      sessionsToday,
      remainingToday,
      cooldownRemainingMinutes,
      atAttributeCap,
    };
  }

  return {
    allowed: true,
    sessionsToday,
    remainingToday,
    cooldownRemainingMinutes: 0,
    atAttributeCap,
  };
}

export function computeTrainingOutcome(params: {
  drill: TrainingDrillDefinition;
  targetAttribute: AttributeRecord | undefined;
  devMultiplier: number;
}): {
  xpReward: number;
  attributeGain: number;
  pointsGain: number;
  newAttributeValue: number;
} {
  const current = params.targetAttribute?.currentValue ?? 60;
  const ceiling = Math.min(
    params.targetAttribute?.potentialValue ?? params.targetAttribute?.maxCap ?? 99,
    params.targetAttribute?.maxCap ?? 99,
    99,
  );

  // Respect potential & max cap strictly; realistic diminishing gain above 88
  const rawGain =
    current >= 90 && params.drill.difficulty !== 'Elite'
      ? 0
      : Math.min(params.drill.baseAttributeGain, Math.max(0, ceiling - current));
  const attributeGain = Math.max(0, rawGain);
  const newAttributeValue = clampAttributeRating(current + attributeGain);

  const xpReward = Math.max(
    50,
    Math.min(500, Math.round(params.drill.baseXpReward * Math.max(0.75, Math.min(1.4, params.devMultiplier)))),
  );

  return {
    xpReward,
    attributeGain,
    pointsGain: params.drill.basePointsGain,
    newAttributeValue,
  };
}
