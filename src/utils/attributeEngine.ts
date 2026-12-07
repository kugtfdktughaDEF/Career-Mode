import {
  AttributeCategory,
  AttributeHistoryPoint,
  AttributeKey,
  AttributeRecord,
} from '../types/career';

export const ATTRIBUTE_SCALE = {
  min: 25,
  max: 99,
} as const;

export const ATTRIBUTE_CATEGORY_ORDER: AttributeCategory[] = [
  'Finishing',
  'Shooting',
  'Playmaking',
  'Defense',
  'Physicals',
];

export interface AttributeDefinition {
  key: AttributeKey;
  label: string;
  shortLabel: string;
  category: AttributeCategory;
  description: string;
  defaultBase: number;
}

export const ATTRIBUTE_CATALOG: AttributeDefinition[] = [
  // FINISHING (5)
  {
    key: 'close_shot',
    label: 'Close Shot',
    shortLabel: 'CLOSE',
    category: 'Finishing',
    description: 'Touch on floaters, hooks, and contested finishes within 10 feet of the rim.',
    defaultBase: 64,
  },
  {
    key: 'driving_layup',
    label: 'Driving Layup',
    shortLabel: 'LAYUP',
    category: 'Finishing',
    description: 'Body control and finish conversion on contested drives and euro-steps.',
    defaultBase: 65,
  },
  {
    key: 'driving_dunk',
    label: 'Driving Dunk',
    shortLabel: 'DR DNK',
    category: 'Finishing',
    description: 'Explosive momentum finishing over defenders in transition and half-court attacks.',
    defaultBase: 58,
  },
  {
    key: 'standing_dunk',
    label: 'Standing Dunk',
    shortLabel: 'ST DNK',
    category: 'Finishing',
    description: 'Two-foot power dunks in traffic from the dunker spot and post seal.',
    defaultBase: 50,
  },
  {
    key: 'post_control',
    label: 'Post Control',
    shortLabel: 'POST',
    category: 'Finishing',
    description: 'Footwork, drop-steps, spin moves, and ball security while operating with back to basket.',
    defaultBase: 52,
  },

  // SHOOTING (3)
  {
    key: 'mid_range',
    label: 'Mid-Range Shot',
    shortLabel: 'MID',
    category: 'Shooting',
    description: 'Pull-up jumpers, turnaround fades, and elbow efficiency off the bounce or catch.',
    defaultBase: 65,
  },
  {
    key: 'three_point',
    label: 'Three-Point Shot',
    shortLabel: '3PT',
    category: 'Shooting',
    description: 'Perimeter catch-and-shoot accuracy, deep range consistency, and off-dribble threes.',
    defaultBase: 63,
  },
  {
    key: 'free_throw',
    label: 'Free Throw',
    shortLabel: 'FT',
    category: 'Shooting',
    description: 'Composure and mechanical repeatability from the charity stripe.',
    defaultBase: 71,
  },

  // PLAYMAKING (3)
  {
    key: 'pass_accuracy',
    label: 'Pass Accuracy',
    shortLabel: 'PASS',
    category: 'Playmaking',
    description: 'Precision on skip passes, pocket feeds, lobs, and transition hit-aheads.',
    defaultBase: 63,
  },
  {
    key: 'ball_handle',
    label: 'Ball Handle',
    shortLabel: 'HANDLE',
    category: 'Playmaking',
    description: 'Dribble separation, combo chaining, and protection against on-ball pressure.',
    defaultBase: 62,
  },
  {
    key: 'speed_with_ball',
    label: 'Speed With Ball',
    shortLabel: 'SWB',
    category: 'Playmaking',
    description: 'First-step burst and north-south pace while controlling the dribble.',
    defaultBase: 62,
  },

  // DEFENSE (6)
  {
    key: 'interior_defense',
    label: 'Interior Defense',
    shortLabel: 'INT D',
    category: 'Defense',
    description: 'Verticality, post resistance, and rim deterrence inside the restricted area.',
    defaultBase: 54,
  },
  {
    key: 'perimeter_defense',
    label: 'Perimeter Defense',
    shortLabel: 'PER D',
    category: 'Defense',
    description: 'Lateral containment, screen navigation, and shot contest discipline on the arc.',
    defaultBase: 62,
  },
  {
    key: 'steal',
    label: 'Steal',
    shortLabel: 'STL',
    category: 'Defense',
    description: 'Passing lane anticipation, dig timing, and clean on-ball strip instincts.',
    defaultBase: 58,
  },
  {
    key: 'block',
    label: 'Block',
    shortLabel: 'BLK',
    category: 'Defense',
    description: 'Rim-protection timing on weak-side rotations and chase-down contests.',
    defaultBase: 52,
  },
  {
    key: 'offensive_rebound',
    label: 'Offensive Rebound',
    shortLabel: 'OREB',
    category: 'Defense',
    description: 'Crash timing, swim moves, and second-chance tip positioning.',
    defaultBase: 50,
  },
  {
    key: 'defensive_rebound',
    label: 'Defensive Rebound',
    shortLabel: 'DREB',
    category: 'Defense',
    description: 'Box-out strength, defensive glass tracking, and possession-securing outlets.',
    defaultBase: 58,
  },

  // PHYSICALS (5)
  {
    key: 'speed',
    label: 'Speed',
    shortLabel: 'SPD',
    category: 'Physicals',
    description: 'Open-court sprint velocity without the basketball in transition.',
    defaultBase: 67,
  },
  {
    key: 'agility',
    label: 'Agility',
    shortLabel: 'AGL',
    category: 'Physicals',
    description: 'Change-of-direction quickness, closeout deceleration, and lateral foot speed.',
    defaultBase: 66,
  },
  {
    key: 'strength',
    label: 'Strength',
    shortLabel: 'STR',
    category: 'Physicals',
    description: 'Contact absorption on drives, screen resistance, and post leverage.',
    defaultBase: 59,
  },
  {
    key: 'vertical',
    label: 'Vertical',
    shortLabel: 'VERT',
    category: 'Physicals',
    description: 'Maximum jumping elevation for dunks, rebounds, and contested blocks.',
    defaultBase: 64,
  },
  {
    key: 'stamina',
    label: 'Stamina',
    shortLabel: 'STAM',
    category: 'Physicals',
    description: 'Fourth-quarter conditioning and resistance to fatigue penalties.',
    defaultBase: 74,
  },
];

export const ATTRIBUTE_META_MAP: Record<AttributeKey, AttributeDefinition> = Object.fromEntries(
  ATTRIBUTE_CATALOG.map((def) => [def.key, def]),
) as Record<AttributeKey, AttributeDefinition>;

export function clampAttributeRating(value: number): number {
  if (!Number.isFinite(value)) return ATTRIBUTE_SCALE.min;
  return Math.min(ATTRIBUTE_SCALE.max, Math.max(ATTRIBUTE_SCALE.min, Math.round(value)));
}

export function getAttributeDefinition(key: string): AttributeDefinition | undefined {
  return ATTRIBUTE_META_MAP[key as AttributeKey];
}

export function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

export function appendAttributeHistory(
  existingHistory: AttributeHistoryPoint[] | undefined,
  nextPoint: AttributeHistoryPoint,
  maxEntries = 25,
): AttributeHistoryPoint[] {
  const safeList = Array.isArray(existingHistory) ? existingHistory : [];
  const merged = [...safeList, nextPoint];
  if (merged.length <= maxEntries) return merged;
  // Preserve earliest starting point + most recent entries
  return [merged[0], ...merged.slice(-(maxEntries - 1))];
}

export function validateAttributeBounds(
  attr: Pick<AttributeRecord, 'currentValue' | 'potentialValue' | 'maxCap'>,
  proposedValue: number,
): { valid: boolean; reason?: string } {
  if (!Number.isFinite(proposedValue) || !Number.isFinite(attr.currentValue)) {
    return { valid: false, reason: 'Attribute rating must be a valid finite number.' };
  }
  const rounded = Math.round(proposedValue);
  const potential = attr.potentialValue ?? attr.maxCap;
  const ceiling = Math.min(attr.maxCap, potential, ATTRIBUTE_SCALE.max);
  if (!Number.isFinite(ceiling)) {
    return { valid: false, reason: 'Attribute ceiling must be a valid finite number.' };
  }
  if (rounded < ATTRIBUTE_SCALE.min) {
    return { valid: false, reason: `Rating cannot drop below ${ATTRIBUTE_SCALE.min}.` };
  }
  if (rounded > ceiling) {
    return {
      valid: false,
      reason: `Rating cannot exceed player potential ceiling (${ceiling}).`,
    };
  }
  return { valid: true };
}

export function groupAttributesByCategory(
  attributes: AttributeRecord[],
): Record<AttributeCategory, AttributeRecord[]> {
  const grouped: Record<AttributeCategory, AttributeRecord[]> = {
    Finishing: [],
    Shooting: [],
    Playmaking: [],
    Defense: [],
    Physicals: [],
  };

  const orderIndex = new Map(ATTRIBUTE_CATALOG.map((def, idx) => [def.key as string, idx]));

  for (const attr of attributes) {
    const def = ATTRIBUTE_META_MAP[attr.key as AttributeKey];
    const cat = (def?.category || attr.category) as AttributeCategory;
    if (grouped[cat]) {
      grouped[cat].push(attr);
    }
  }

  for (const cat of ATTRIBUTE_CATEGORY_ORDER) {
    grouped[cat].sort(
      (a, b) => (orderIndex.get(a.key) ?? 999) - (orderIndex.get(b.key) ?? 999),
    );
  }

  return grouped;
}

export function toAttributeValueMap(
  attributes: AttributeRecord[],
  usePotential = false,
): Record<AttributeKey, number> {
  const map = {} as Record<AttributeKey, number>;
  for (const def of ATTRIBUTE_CATALOG) {
    map[def.key] = def.defaultBase;
  }

  // Handle legacy Phase 1 'speed_agility' attribute cleanly if not yet migrated
  const legacySpeedAgility = attributes.find((a) => a.key === 'speed_agility');
  if (legacySpeedAgility) {
    map.speed = legacySpeedAgility.currentValue;
    map.agility = legacySpeedAgility.currentValue;
  }

  for (const attr of attributes) {
    if (attr.key in map) {
      const key = attr.key as AttributeKey;
      map[key] = usePotential
        ? clampAttributeRating(attr.potentialValue ?? attr.maxCap ?? attr.currentValue)
        : clampAttributeRating(attr.currentValue);
    }
  }

  return map;
}
