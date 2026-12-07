import {
  AttributeKey,
  AttributeRecord,
  BadgeCategory,
  BadgeRecord,
  BadgeTier,
  GameRecord,
  Position,
} from '../types/career';
import { resolveArchetypeDefinition } from './archetypeEngine';
import { toAttributeValueMap } from './attributeEngine';
import { computeAggregateStats } from './statisticsEngine';

export const BADGE_TIER_ORDER: BadgeTier[] = [
  'Locked',
  'Bronze',
  'Silver',
  'Gold',
  'Hall of Fame',
  'Legend',
];

export const BADGE_CATEGORY_ORDER: BadgeCategory[] = [
  'Finishing',
  'Shooting',
  'Playmaking',
  'Defense',
  'Rebounding',
];

export type StatCheckMetric =
  | 'gamesPlayed'
  | 'points'
  | 'ppg'
  | 'fgm'
  | 'tpm'
  | 'threePct'
  | 'assists'
  | 'apg'
  | 'steals'
  | 'blocks'
  | 'rebounds'
  | 'offRebounds'
  | 'defRebounds'
  | 'rpg'
  | 'doubleDoubles';

export interface BadgeRequirementTier {
  tier: Exclude<BadgeTier, 'Locked'>;
  attributes: Array<{ key: AttributeKey; min: number }>;
  stats: Array<{ metric: StatCheckMetric; min: number; label: string }>;
}

export interface BadgeDefinition {
  key: string;
  name: string;
  category: BadgeCategory;
  description: string;
  relatedAttributes: AttributeKey[];
  defaultMaxTier: Exclude<BadgeTier, 'Locked'>;
  tiers: BadgeRequirementTier[];
}

function buildLinearTiers(params: {
  attr1: AttributeKey;
  attr2?: AttributeKey;
  attrBase: [number, number, number, number, number];
  attr2Base?: [number, number, number, number, number];
  statMetric: StatCheckMetric;
  statLabel: string;
  statBase: [number, number, number, number, number];
  minGames?: [number, number, number, number, number];
}): BadgeRequirementTier[] {
  const tierNames: Array<Exclude<BadgeTier, 'Locked'>> = [
    'Bronze',
    'Silver',
    'Gold',
    'Hall of Fame',
    'Legend',
  ];

  return tierNames.map((tier, idx) => {
    const attributes: Array<{ key: AttributeKey; min: number }> = [
      { key: params.attr1, min: params.attrBase[idx] },
    ];
    if (params.attr2 && params.attr2Base) {
      attributes.push({ key: params.attr2, min: params.attr2Base[idx] });
    }
    const stats: Array<{ metric: StatCheckMetric; min: number; label: string }> = [
      { metric: params.statMetric, min: params.statBase[idx], label: params.statLabel },
    ];
    if (params.minGames) {
      stats.push({
        metric: 'gamesPlayed',
        min: params.minGames[idx],
        label: 'Games Played',
      });
    }
    return { tier, attributes, stats };
  });
}

export const BADGE_CATALOG: BadgeDefinition[] = [
  // FINISHING (6)
  {
    key: 'aerial_wizard',
    name: 'Aerial Wizard',
    category: 'Finishing',
    description: 'Elevates alley-oop finish timing, tip-slam coordination, and mid-air catch-and-finish conversion.',
    relatedAttributes: ['driving_dunk', 'standing_dunk', 'vertical'],
    defaultMaxTier: 'Hall of Fame',
    tiers: buildLinearTiers({
      attr1: 'driving_dunk',
      attr2: 'vertical',
      attrBase: [66, 74, 82, 88, 94],
      attr2Base: [64, 72, 78, 84, 90],
      statMetric: 'points',
      statLabel: 'Career Points',
      statBase: [25, 90, 220, 420, 750],
      minGames: [1, 3, 7, 12, 20],
    }),
  },
  {
    key: 'acrobat',
    name: 'Acrobat',
    category: 'Finishing',
    description: 'Sharpens body control and touch on reverse layups, euro-steps, and mid-air finish adjustments.',
    relatedAttributes: ['driving_layup', 'agility'],
    defaultMaxTier: 'Hall of Fame',
    tiers: buildLinearTiers({
      attr1: 'driving_layup',
      attr2: 'agility',
      attrBase: [68, 76, 84, 90, 95],
      attr2Base: [64, 70, 76, 82, 88],
      statMetric: 'fgm',
      statLabel: 'Career FGM',
      statBase: [10, 35, 85, 160, 280],
      minGames: [1, 3, 6, 12, 18],
    }),
  },
  {
    key: 'fearless_finisher',
    name: 'Fearless Finisher',
    category: 'Finishing',
    description: 'Reinforces contact absorption in the paint to sustain finishing accuracy through heavy defense.',
    relatedAttributes: ['close_shot', 'driving_layup', 'strength'],
    defaultMaxTier: 'Hall of Fame',
    tiers: buildLinearTiers({
      attr1: 'close_shot',
      attr2: 'strength',
      attrBase: [68, 75, 83, 89, 95],
      attr2Base: [56, 63, 70, 78, 85],
      statMetric: 'points',
      statLabel: 'Career Points',
      statBase: [30, 100, 240, 450, 800],
      minGames: [1, 3, 7, 14, 22],
    }),
  },
  {
    key: 'posterizer',
    name: 'Posterizer',
    category: 'Finishing',
    description: 'Increases dunk finish reliability when challenging rim protectors directly in traffic.',
    relatedAttributes: ['driving_dunk', 'standing_dunk', 'vertical'],
    defaultMaxTier: 'Gold',
    tiers: buildLinearTiers({
      attr1: 'driving_dunk',
      attr2: 'vertical',
      attrBase: [70, 78, 86, 92, 96],
      attr2Base: [66, 74, 80, 86, 92],
      statMetric: 'ppg',
      statLabel: 'Career PPG',
      statBase: [10, 15, 20, 25, 30],
      minGames: [2, 4, 8, 12, 18],
    }),
  },
  {
    key: 'float_game',
    name: 'Float Game',
    category: 'Finishing',
    description: 'Expands soft-touch accuracy on running floaters and short pull-ups before help defenders arrive.',
    relatedAttributes: ['close_shot', 'driving_layup'],
    defaultMaxTier: 'Hall of Fame',
    tiers: buildLinearTiers({
      attr1: 'close_shot',
      attr2: 'driving_layup',
      attrBase: [67, 74, 82, 88, 94],
      attr2Base: [65, 72, 79, 85, 91],
      statMetric: 'fgm',
      statLabel: 'Career FGM',
      statBase: [12, 40, 90, 175, 300],
      minGames: [1, 3, 7, 12, 20],
    }),
  },
  {
    key: 'layup_mixmaster',
    name: 'Layup Mixmaster',
    category: 'Finishing',
    description: 'Boosts conversion across scoop layups, hop-steps, and crafty paint finishes off either foot.',
    relatedAttributes: ['driving_layup', 'ball_handle'],
    defaultMaxTier: 'Hall of Fame',
    tiers: buildLinearTiers({
      attr1: 'driving_layup',
      attr2: 'ball_handle',
      attrBase: [69, 77, 85, 91, 96],
      attr2Base: [60, 68, 75, 82, 88],
      statMetric: 'points',
      statLabel: 'Career Points',
      statBase: [25, 85, 210, 400, 700],
      minGames: [1, 3, 6, 12, 18],
    }),
  },

  // SHOOTING (7)
  {
    key: 'agent_3',
    name: 'Agent 3',
    category: 'Shooting',
    description: 'Improves pull-up and step-back three-point efficiency created off live-dribble separation.',
    relatedAttributes: ['three_point', 'ball_handle'],
    defaultMaxTier: 'Gold',
    tiers: buildLinearTiers({
      attr1: 'three_point',
      attr2: 'ball_handle',
      attrBase: [70, 78, 86, 92, 96],
      attr2Base: [64, 72, 78, 84, 90],
      statMetric: 'tpm',
      statLabel: 'Career 3PM',
      statBase: [5, 18, 45, 90, 160],
      minGames: [1, 3, 7, 12, 20],
    }),
  },
  {
    key: 'catch_and_shoot',
    name: 'Catch and Shoot',
    category: 'Shooting',
    description: 'Accelerates footwork and raises jumper consistency on perimeter passes off the catch.',
    relatedAttributes: ['three_point', 'mid_range'],
    defaultMaxTier: 'Hall of Fame',
    tiers: buildLinearTiers({
      attr1: 'three_point',
      attr2: 'mid_range',
      attrBase: [66, 74, 82, 89, 94],
      attr2Base: [64, 70, 76, 82, 88],
      statMetric: 'tpm',
      statLabel: 'Career 3PM',
      statBase: [4, 15, 35, 75, 130],
      minGames: [1, 3, 6, 10, 16],
    }),
  },
  {
    key: 'deadeye',
    name: 'Deadeye',
    category: 'Shooting',
    description: 'Preserves shot stability when defenders close out late into the shooter’s visual window.',
    relatedAttributes: ['mid_range', 'three_point'],
    defaultMaxTier: 'Hall of Fame',
    tiers: buildLinearTiers({
      attr1: 'three_point',
      attr2: 'mid_range',
      attrBase: [68, 76, 84, 90, 95],
      attr2Base: [68, 75, 82, 88, 93],
      statMetric: 'ppg',
      statLabel: 'Career PPG',
      statBase: [10, 15, 20, 25, 30],
      minGames: [2, 4, 8, 14, 20],
    }),
  },
  {
    key: 'limitless_range',
    name: 'Limitless Range',
    category: 'Shooting',
    description: 'Extends comfortable jump-shot range well beyond the NBA three-point arc.',
    relatedAttributes: ['three_point'],
    defaultMaxTier: 'Gold',
    tiers: buildLinearTiers({
      attr1: 'three_point',
      attrBase: [72, 80, 88, 93, 97],
      statMetric: 'tpm',
      statLabel: 'Career 3PM',
      statBase: [8, 25, 60, 115, 200],
      minGames: [2, 5, 10, 15, 24],
    }),
  },
  {
    key: 'mini_marksman',
    name: 'Mini Marksman',
    category: 'Shooting',
    description: 'Helps compact perimeter shooters elevate cleanly and knock down shots over taller contests.',
    relatedAttributes: ['three_point', 'mid_range', 'agility'],
    defaultMaxTier: 'Gold',
    tiers: buildLinearTiers({
      attr1: 'three_point',
      attr2: 'agility',
      attrBase: [68, 76, 83, 89, 94],
      attr2Base: [68, 75, 81, 86, 91],
      statMetric: 'threePct',
      statLabel: '3P%',
      statBase: [30, 34, 37, 40, 43],
      minGames: [2, 4, 7, 12, 18],
    }),
  },
  {
    key: 'shifty_shooter',
    name: 'Shifty Shooter',
    category: 'Shooting',
    description: 'Elevates balance and release accuracy on moving mid-range fades and side-step jumpers.',
    relatedAttributes: ['mid_range', 'three_point', 'agility'],
    defaultMaxTier: 'Hall of Fame',
    tiers: buildLinearTiers({
      attr1: 'mid_range',
      attr2: 'three_point',
      attrBase: [68, 76, 84, 90, 95],
      attr2Base: [65, 73, 80, 86, 92],
      statMetric: 'points',
      statLabel: 'Career Points',
      statBase: [25, 95, 230, 440, 760],
      minGames: [1, 3, 7, 12, 18],
    }),
  },
  {
    key: 'set_shot_specialist',
    name: 'Set Shot Specialist',
    category: 'Shooting',
    description: 'Maximizes spot-up efficiency when feet are set on kick-outs and corner spacing reads.',
    relatedAttributes: ['three_point', 'mid_range', 'free_throw'],
    defaultMaxTier: 'Hall of Fame',
    tiers: buildLinearTiers({
      attr1: 'three_point',
      attr2: 'free_throw',
      attrBase: [66, 73, 81, 88, 94],
      attr2Base: [70, 76, 82, 88, 92],
      statMetric: 'tpm',
      statLabel: 'Career 3PM',
      statBase: [4, 14, 35, 70, 125],
      minGames: [1, 3, 6, 10, 16],
    }),
  },

  // PLAYMAKING (7)
  {
    key: 'ankle_assassin',
    name: 'Ankle Assassin',
    category: 'Playmaking',
    description: 'Creates sharper separation windows on size-ups, crossovers, and snatch-backs against tight coverage.',
    relatedAttributes: ['ball_handle', 'speed_with_ball', 'agility'],
    defaultMaxTier: 'Gold',
    tiers: buildLinearTiers({
      attr1: 'ball_handle',
      attr2: 'agility',
      attrBase: [68, 76, 84, 90, 95],
      attr2Base: [66, 73, 80, 86, 91],
      statMetric: 'assists',
      statLabel: 'Career Assists',
      statBase: [8, 25, 60, 120, 220],
      minGames: [1, 3, 6, 12, 18],
    }),
  },
  {
    key: 'bail_out',
    name: 'Bail Out',
    category: 'Playmaking',
    description: 'Stabilizes mid-air kick-out passes when the defense collapses late on a drive or jumper.',
    relatedAttributes: ['pass_accuracy', 'ball_handle'],
    defaultMaxTier: 'Gold',
    tiers: buildLinearTiers({
      attr1: 'pass_accuracy',
      attr2: 'ball_handle',
      attrBase: [66, 74, 82, 88, 94],
      attr2Base: [62, 69, 75, 82, 88],
      statMetric: 'assists',
      statLabel: 'Career Assists',
      statBase: [10, 30, 75, 145, 250],
      minGames: [1, 3, 7, 12, 20],
    }),
  },
  {
    key: 'handles_for_days',
    name: 'Handles for Days',
    category: 'Playmaking',
    description: 'Conserves dribble stamina during extended isolation sequences and late-clock possessions.',
    relatedAttributes: ['ball_handle', 'stamina'],
    defaultMaxTier: 'Hall of Fame',
    tiers: buildLinearTiers({
      attr1: 'ball_handle',
      attr2: 'stamina',
      attrBase: [68, 76, 84, 90, 95],
      attr2Base: [72, 78, 84, 88, 93],
      statMetric: 'gamesPlayed',
      statLabel: 'Games Played',
      statBase: [2, 5, 10, 16, 25],
    }),
  },
  {
    key: 'dimer',
    name: 'Dimer',
    category: 'Playmaking',
    description: 'Delivers crisp, on-target feeds that boost open teammates’ catch-and-shoot rhythm.',
    relatedAttributes: ['pass_accuracy'],
    defaultMaxTier: 'Hall of Fame',
    tiers: buildLinearTiers({
      attr1: 'pass_accuracy',
      attrBase: [66, 74, 82, 89, 95],
      statMetric: 'assists',
      statLabel: 'Career Assists',
      statBase: [8, 25, 65, 140, 260],
      minGames: [1, 3, 6, 12, 20],
    }),
  },
  {
    key: 'lightning_launch',
    name: 'Lightning Launch',
    category: 'Playmaking',
    description: 'Generates explosive perimeter burst out of triple-threat and live-dribble hesitation moves.',
    relatedAttributes: ['speed_with_ball', 'speed', 'agility'],
    defaultMaxTier: 'Hall of Fame',
    tiers: buildLinearTiers({
      attr1: 'speed_with_ball',
      attr2: 'speed',
      attrBase: [67, 75, 83, 89, 95],
      attr2Base: [68, 74, 80, 86, 91],
      statMetric: 'points',
      statLabel: 'Career Points',
      statBase: [20, 75, 180, 360, 620],
      minGames: [1, 3, 6, 11, 18],
    }),
  },
  {
    key: 'unpluckable',
    name: 'Unpluckable',
    category: 'Playmaking',
    description: 'Protects the dribble against aggressive reach-in attempts and full-court traps.',
    relatedAttributes: ['ball_handle', 'post_control'],
    defaultMaxTier: 'Hall of Fame',
    tiers: buildLinearTiers({
      attr1: 'ball_handle',
      attr2: 'pass_accuracy',
      attrBase: [67, 75, 83, 89, 95],
      attr2Base: [62, 68, 75, 82, 88],
      statMetric: 'apg',
      statLabel: 'Career APG',
      statBase: [2.5, 4.0, 5.5, 7.0, 8.5],
      minGames: [2, 4, 8, 12, 18],
    }),
  },
  {
    key: 'versatile_visionary',
    name: 'Versatile Visionary',
    category: 'Playmaking',
    description: 'Unlocks tighter window accuracy on lob feeds, cross-court skips, and tight bounce passes.',
    relatedAttributes: ['pass_accuracy', 'ball_handle'],
    defaultMaxTier: 'Hall of Fame',
    tiers: buildLinearTiers({
      attr1: 'pass_accuracy',
      attr2: 'ball_handle',
      attrBase: [69, 77, 85, 91, 96],
      attr2Base: [63, 70, 76, 82, 88],
      statMetric: 'assists',
      statLabel: 'Career Assists',
      statBase: [12, 35, 85, 165, 290],
      minGames: [1, 4, 8, 14, 22],
    }),
  },

  // DEFENSE (8)
  {
    key: 'challenger',
    name: 'Challenger',
    category: 'Defense',
    description: 'Amplifies perimeter shot contest disruption and disciplined closeout recovery.',
    relatedAttributes: ['perimeter_defense', 'agility'],
    defaultMaxTier: 'Hall of Fame',
    tiers: buildLinearTiers({
      attr1: 'perimeter_defense',
      attr2: 'agility',
      attrBase: [66, 74, 82, 89, 95],
      attr2Base: [64, 71, 78, 84, 90],
      statMetric: 'gamesPlayed',
      statLabel: 'Games Played',
      statBase: [2, 5, 10, 16, 24],
    }),
  },
  {
    key: 'glove',
    name: 'Glove',
    category: 'Defense',
    description: 'Improves clean on-ball strip timing while minimizing reach-in foul risk.',
    relatedAttributes: ['steal', 'perimeter_defense'],
    defaultMaxTier: 'Gold',
    tiers: buildLinearTiers({
      attr1: 'steal',
      attr2: 'perimeter_defense',
      attrBase: [66, 75, 84, 90, 96],
      attr2Base: [64, 71, 78, 84, 90],
      statMetric: 'steals',
      statLabel: 'Career Steals',
      statBase: [3, 10, 24, 48, 80],
      minGames: [1, 3, 7, 12, 18],
    }),
  },
  {
    key: 'interceptor',
    name: 'Interceptor',
    category: 'Defense',
    description: 'Sharpens passing-lane reaction speed and steal catch radius away from the ball.',
    relatedAttributes: ['steal', 'agility'],
    defaultMaxTier: 'Hall of Fame',
    tiers: buildLinearTiers({
      attr1: 'steal',
      attr2: 'agility',
      attrBase: [65, 73, 81, 88, 94],
      attr2Base: [64, 70, 77, 83, 89],
      statMetric: 'steals',
      statLabel: 'Career Steals',
      statBase: [2, 8, 20, 42, 75],
      minGames: [1, 3, 6, 11, 18],
    }),
  },
  {
    key: 'pick_dodger',
    name: 'Pick Dodger',
    category: 'Defense',
    description: 'Allows defenders to slip cleanly over or under ball screens without losing ball-handler leverage.',
    relatedAttributes: ['perimeter_defense', 'agility', 'strength'],
    defaultMaxTier: 'Hall of Fame',
    tiers: buildLinearTiers({
      attr1: 'perimeter_defense',
      attr2: 'agility',
      attrBase: [66, 74, 82, 88, 94],
      attr2Base: [65, 72, 79, 85, 90],
      statMetric: 'gamesPlayed',
      statLabel: 'Games Played',
      statBase: [2, 5, 9, 15, 22],
    }),
  },
  {
    key: 'off_ball_pest',
    name: 'Off-Ball Pest',
    category: 'Defense',
    description: 'Disrupts off-ball cutters and baseline screen actions with physical hip-riding coverage.',
    relatedAttributes: ['perimeter_defense', 'strength', 'stamina'],
    defaultMaxTier: 'Hall of Fame',
    tiers: buildLinearTiers({
      attr1: 'perimeter_defense',
      attr2: 'stamina',
      attrBase: [64, 72, 80, 87, 93],
      attr2Base: [72, 78, 84, 89, 94],
      statMetric: 'steals',
      statLabel: 'Career Steals',
      statBase: [2, 7, 16, 32, 60],
      minGames: [1, 3, 6, 12, 18],
    }),
  },
  {
    key: 'paint_patroller',
    name: 'Paint Patroller',
    category: 'Defense',
    description: 'Anchors interior rim deterrence, cutting down opponent layup and dunk percentages around the cylinder.',
    relatedAttributes: ['interior_defense', 'block'],
    defaultMaxTier: 'Hall of Fame',
    tiers: buildLinearTiers({
      attr1: 'interior_defense',
      attr2: 'block',
      attrBase: [66, 74, 82, 89, 95],
      attr2Base: [64, 72, 80, 87, 93],
      statMetric: 'blocks',
      statLabel: 'Career Blocks',
      statBase: [2, 8, 20, 42, 75],
      minGames: [1, 3, 7, 12, 18],
    }),
  },
  {
    key: 'post_lockdown',
    name: 'Post Lockdown',
    category: 'Defense',
    description: 'Holds deep paint ground against drop-steps, backdowns, and post spins near the block.',
    relatedAttributes: ['interior_defense', 'strength'],
    defaultMaxTier: 'Hall of Fame',
    tiers: buildLinearTiers({
      attr1: 'interior_defense',
      attr2: 'strength',
      attrBase: [66, 74, 82, 88, 94],
      attr2Base: [64, 72, 80, 86, 92],
      statMetric: 'blocks',
      statLabel: 'Career Blocks',
      statBase: [2, 6, 15, 32, 60],
      minGames: [1, 3, 7, 12, 20],
    }),
  },
  {
    key: 'high_flying_denier',
    name: 'High-Flying Denier',
    category: 'Defense',
    description: 'Boosts recovery speed and vertical reach on chase-down blocks and weak-side rotations.',
    relatedAttributes: ['block', 'vertical', 'speed'],
    defaultMaxTier: 'Gold',
    tiers: buildLinearTiers({
      attr1: 'block',
      attr2: 'vertical',
      attrBase: [66, 74, 82, 89, 95],
      attr2Base: [65, 72, 79, 85, 91],
      statMetric: 'blocks',
      statLabel: 'Career Blocks',
      statBase: [3, 10, 25, 50, 85],
      minGames: [1, 4, 8, 14, 20],
    }),
  },

  // REBOUNDING (2)
  {
    key: 'boxout_beast',
    name: 'Boxout Beast',
    category: 'Rebounding',
    description: 'Secures inside leverage on shot release and wards off crashing rebounders.',
    relatedAttributes: ['defensive_rebound', 'offensive_rebound', 'strength'],
    defaultMaxTier: 'Hall of Fame',
    tiers: buildLinearTiers({
      attr1: 'defensive_rebound',
      attr2: 'strength',
      attrBase: [66, 74, 82, 89, 95],
      attr2Base: [60, 68, 76, 83, 90],
      statMetric: 'rebounds',
      statLabel: 'Career Rebounds',
      statBase: [12, 40, 95, 200, 360],
      minGames: [1, 3, 7, 12, 20],
    }),
  },
  {
    key: 'rebound_chaser',
    name: 'Rebound Chaser',
    category: 'Rebounding',
    description: 'Tracks long caroms off the iron and extends pursuit radius for contested defensive and offensive boards.',
    relatedAttributes: ['defensive_rebound', 'offensive_rebound', 'vertical'],
    defaultMaxTier: 'Hall of Fame',
    tiers: buildLinearTiers({
      attr1: 'defensive_rebound',
      attr2: 'offensive_rebound',
      attrBase: [66, 75, 83, 90, 96],
      attr2Base: [58, 66, 74, 82, 89],
      statMetric: 'rpg',
      statLabel: 'Career RPG',
      statBase: [4.0, 6.0, 8.0, 10.0, 12.0],
      minGames: [2, 4, 8, 12, 18],
    }),
  },
];

export const BADGE_DEFINITION_MAP: Record<string, BadgeDefinition> = Object.fromEntries(
  BADGE_CATALOG.map((b) => [b.key, b]),
);

const LEGACY_BADGE_NAME_MAP: Record<string, string> = {
  'Catch & Shoot': 'catch_and_shoot',
  Clamps: 'challenger',
  Dimer: 'dimer',
  Acrobat: 'acrobat',
};

export function resolveBadgeDefinition(badge: Pick<BadgeRecord, 'key' | 'name'>): BadgeDefinition | undefined {
  if (badge.key && BADGE_DEFINITION_MAP[badge.key]) {
    return BADGE_DEFINITION_MAP[badge.key];
  }
  const byName = BADGE_CATALOG.find(
    (b) => b.name.toLowerCase() === (badge.name || '').trim().toLowerCase(),
  );
  if (byName) return byName;

  const mappedKey = LEGACY_BADGE_NAME_MAP[(badge.name || '').trim()];
  return mappedKey ? BADGE_DEFINITION_MAP[mappedKey] : undefined;
}

export function getBadgeMaxTierForBuild(
  badgeKey: string,
  position: Position,
  archetypeName: string,
): Exclude<BadgeTier, 'Locked'> {
  const def = BADGE_DEFINITION_MAP[badgeKey];
  const arch = resolveArchetypeDefinition(archetypeName, position);
  return arch.badgeCeilingOverrides[badgeKey] || def?.defaultMaxTier || 'Gold';
}

export interface BadgeEvaluationResult {
  key: string;
  tier: BadgeTier;
  maxTier: Exclude<BadgeTier, 'Locked'>;
  progressPct: number;
  nextTier: Exclude<BadgeTier, 'Locked'> | null;
  attributeMetForNext: boolean;
  statsMetForNext: boolean;
  missingRequirements: string[];
}

function getStatValue(
  metric: StatCheckMetric,
  agg: ReturnType<typeof computeAggregateStats>,
): number {
  switch (metric) {
    case 'gamesPlayed':
      return agg.gamesPlayed;
    case 'points':
      return agg.totals.points;
    case 'ppg':
      return agg.ppg;
    case 'fgm':
      return agg.totals.fgm;
    case 'tpm':
      return agg.totals.tpm;
    case 'threePct':
      return agg.threePct;
    case 'assists':
      return agg.totals.assists;
    case 'apg':
      return agg.apg;
    case 'steals':
      return agg.totals.steals;
    case 'blocks':
      return agg.totals.blocks;
    case 'rebounds':
      return agg.totals.rebounds;
    case 'offRebounds':
      return agg.totals.offRebounds;
    case 'defRebounds':
      return agg.totals.defRebounds;
    case 'rpg':
      return agg.rpg;
    case 'doubleDoubles':
      return agg.totals.doubleDoubles;
    default:
      return 0;
  }
}

export function evaluateBadgeProgress(params: {
  definition: BadgeDefinition;
  attributes: AttributeRecord[];
  games: GameRecord[];
  position: Position;
  archetypeName: string;
}): BadgeEvaluationResult {
  const { definition, attributes, games, position, archetypeName } = params;
  const attrMap = toAttributeValueMap(attributes, false);
  const agg = computeAggregateStats(games);
  const maxTier = getBadgeMaxTierForBuild(definition.key, position, archetypeName);
  const maxTierIndex = BADGE_TIER_ORDER.indexOf(maxTier);

  let highestUnlockedTier: BadgeTier = 'Locked';

  for (const tierCfg of definition.tiers) {
    const tierIndex = BADGE_TIER_ORDER.indexOf(tierCfg.tier);
    if (tierIndex > maxTierIndex) break;

    const attrOk = tierCfg.attributes.every((req) => (attrMap[req.key] ?? 25) >= req.min);
    const statOk = tierCfg.stats.every((req) => getStatValue(req.metric, agg) >= req.min);

    if (attrOk && statOk) {
      highestUnlockedTier = tierCfg.tier;
    } else {
      break;
    }
  }

  const currentIdx = BADGE_TIER_ORDER.indexOf(highestUnlockedTier);
  if (currentIdx >= maxTierIndex) {
    return {
      key: definition.key,
      tier: highestUnlockedTier,
      maxTier,
      progressPct: 100,
      nextTier: null,
      attributeMetForNext: true,
      statsMetForNext: true,
      missingRequirements: [],
    };
  }

  const nextTier = BADGE_TIER_ORDER[currentIdx + 1] as Exclude<BadgeTier, 'Locked'>;
  const nextReq = definition.tiers.find((t) => t.tier === nextTier);
  if (!nextReq) {
    return {
      key: definition.key,
      tier: highestUnlockedTier,
      maxTier,
      progressPct: 100,
      nextTier: null,
      attributeMetForNext: true,
      statsMetForNext: true,
      missingRequirements: [],
    };
  }

  const missingRequirements: string[] = [];
  const ratios: number[] = [];
  let attrOk = true;
  let statOk = true;

  for (const req of nextReq.attributes) {
    const cur = attrMap[req.key] ?? 25;
    const ratio = Math.min(1, cur / Math.max(1, req.min));
    ratios.push(ratio);
    if (cur < req.min) {
      attrOk = false;
      missingRequirements.push(`${req.key.replace(/_/g, ' ')} ${cur}/${req.min}`);
    }
  }

  for (const req of nextReq.stats) {
    const cur = getStatValue(req.metric, agg);
    const ratio = Math.min(1, cur / Math.max(1, req.min));
    ratios.push(ratio);
    if (cur < req.min) {
      statOk = false;
      missingRequirements.push(`${req.label} ${cur}/${req.min}`);
    }
  }

  const avgRatio =
    ratios.length > 0 ? ratios.reduce((sum, r) => sum + r, 0) / ratios.length : 0;

  return {
    key: definition.key,
    tier: highestUnlockedTier,
    maxTier,
    progressPct: Math.min(99, Math.max(0, Math.round(avgRatio * 100))),
    nextTier,
    attributeMetForNext: attrOk,
    statsMetForNext: statOk,
    missingRequirements,
  };
}

export function getRelatedBadgesForAttribute(attributeKey: AttributeKey): BadgeDefinition[] {
  return BADGE_CATALOG.filter((b) => b.relatedAttributes.includes(attributeKey));
}

export function compareBadgeTier(a: BadgeTier, b: BadgeTier): number {
  return BADGE_TIER_ORDER.indexOf(a) - BADGE_TIER_ORDER.indexOf(b);
}
