import {
  CareerStage,
  CreatePlayerInput,
  DominantHand,
  Position,
  SecondaryPosition,
} from '../types/career';

export const STAGE_ORDER: CareerStage[] = ['High School', 'AAU', 'College', 'NBA'];

export const POSITIONS: { code: Position; label: string }[] = [
  { code: 'PG', label: 'Point Guard' },
  { code: 'SG', label: 'Shooting Guard' },
  { code: 'SF', label: 'Small Forward' },
  { code: 'PF', label: 'Power Forward' },
  { code: 'C', label: 'Center' },
];

export const SECONDARY_POSITIONS: SecondaryPosition[] = ['None', 'PG', 'SG', 'SF', 'PF', 'C'];

export const DOMINANT_HANDS: DominantHand[] = ['Right', 'Left'];

export const ARCHETYPE_OPTIONS: Record<Position, string[]> = {
  PG: [
    '2-Way Slashing Playmaker',
    'Floor General',
    'Shot-Creating Guard',
    'Slashing Playmaker',
    '3-Level Scorer',
    'Inside-Out Scorer',
  ],
  SG: [
    '3-Level Scorer',
    'Shot-Creating Guard',
    '3-and-D Wing',
    '2-Way Slashing Playmaker',
    'Slashing Playmaker',
    'Inside-Out Scorer',
    'Floor General',
  ],
  SF: [
    '3-Level Scorer',
    '3-and-D Wing',
    '2-Way Slashing Playmaker',
    'Inside-Out Scorer',
    'Slashing Playmaker',
  ],
  PF: [
    'Inside-Out Scorer',
    'Stretch Big',
    '3-and-D Wing',
    '3-Level Scorer',
    'Defensive Anchor',
    'Rim-Running Big',
  ],
  C: [
    'Defensive Anchor',
    'Rim-Running Big',
    'Stretch Big',
    'Inside-Out Scorer',
  ],
};

export const HEIGHT_OPTIONS = [
  "5'10\"",
  "5'11\"",
  "6'0\"",
  "6'1\"",
  "6'2\"",
  "6'3\"",
  "6'4\"",
  "6'5\"",
  "6'6\"",
  "6'7\"",
  "6'8\"",
  "6'9\"",
  "6'10\"",
  "6'11\"",
  "7'0\"",
  "7'1\"",
  "7'2\"",
];

export const WINGSPAN_OPTIONS = [
  "6'0\"",
  "6'2\"",
  "6'4\"",
  "6'6\"",
  "6'8\"",
  "6'10\"",
  "7'0\"",
  "7'2\"",
  "7'4\"",
  "7'6\"",
];

export const STAGE_DEFAULTS: Record<
  CareerStage,
  {
    startingOverall: number;
    defaultTeamSuffix: string;
    seasonLabel: string;
    conference: string;
    initialEventTitle: string;
    initialEventType: string;
    initialEventDate: string;
  }
> = {
  'High School': {
    startingOverall: 64,
    defaultTeamSuffix: 'Varsity',
    seasonLabel: 'Freshman Showcase',
    conference: 'State Prep Division',
    initialEventTitle: 'Varsity Season Tip-Off',
    initialEventType: 'Showcase Game',
    initialEventDate: 'Week 1 · Preseason',
  },
  AAU: {
    startingOverall: 68,
    defaultTeamSuffix: 'Elite 17U',
    seasonLabel: 'Summer Circuit',
    conference: 'EYBL National Circuit',
    initialEventTitle: 'Circuit Session I Opener',
    initialEventType: 'Tournament',
    initialEventDate: 'Session 1 · Day 1',
  },
  College: {
    startingOverall: 73,
    defaultTeamSuffix: 'University',
    seasonLabel: '2026-27 NCAA',
    conference: 'Power Conference',
    initialEventTitle: 'Non-Conference Home Opener',
    initialEventType: 'Regular Season',
    initialEventDate: 'Game 1 · November',
  },
  NBA: {
    startingOverall: 77,
    defaultTeamSuffix: 'Pro Franchise',
    seasonLabel: '2026-27 NBA',
    conference: 'Eastern Conference',
    initialEventTitle: 'Summer League Debut',
    initialEventType: 'Pro Debut',
    initialEventDate: 'Game 1 · July',
  },
};

export const STARTER_ATTRIBUTE_SLOTS = [
  { category: 'Finishing', key: 'driving_layup', label: 'Driving Layup', offset: 2 },
  { category: 'Shooting', key: 'three_point', label: 'Three-Point Shot', offset: 0 },
  { category: 'Shooting', key: 'mid_range', label: 'Mid-Range Shot', offset: 3 },
  { category: 'Playmaking', key: 'pass_accuracy', label: 'Pass Accuracy', offset: 1 },
  { category: 'Defense', key: 'perimeter_defense', label: 'Perimeter Defense', offset: -1 },
  { category: 'Physicals', key: 'speed_agility', label: 'Speed & Agility', offset: 4 },
];

export const STARTER_BADGE_SLOTS = [
  { name: 'Catch & Shoot', category: 'Shooting' },
  { name: 'Dimer', category: 'Playmaking' },
  { name: 'Clamps', category: 'Defense' },
  { name: 'Acrobat', category: 'Finishing' },
];

export function generateSafeId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'id';
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14);
  return `${cleanPrefix}_${Date.now().toString(36)}_${rand}`;
}

export function validateCreatePlayerInput(input: CreatePlayerInput): Record<string, string> {
  const errors: Record<string, string> = {};
  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  const country = input.country.trim();
  const highSchool = input.highSchool.trim();
  const archetype = input.archetype.trim();
  const careerName = (input.careerName || '').trim();

  if (firstName.length < 1 || firstName.length > 40) {
    errors.firstName = 'First name must be between 1 and 40 characters.';
  }
  if (lastName.length < 1 || lastName.length > 40) {
    errors.lastName = 'Last name must be between 1 and 40 characters.';
  }
  if (careerName.length > 80) {
    errors.careerName = 'Career name cannot exceed 80 characters.';
  }
  if (!Number.isInteger(input.jerseyNumber) || input.jerseyNumber < 0 || input.jerseyNumber > 99) {
    errors.jerseyNumber = 'Jersey number must be an integer between 0 and 99.';
  }
  if (!['PG', 'SG', 'SF', 'PF', 'C'].includes(input.position)) {
    errors.position = 'Select a valid primary position.';
  }
  if (input.secondaryPosition === input.position) {
    errors.secondaryPosition = 'Secondary position must differ from primary position or be None.';
  }
  if (!input.height || input.height.length < 2 || input.height.length > 16) {
    errors.height = 'Select a valid height.';
  }
  if (!Number.isInteger(input.weight) || input.weight < 120 || input.weight > 400) {
    errors.weight = 'Weight must be between 120 and 400 lbs.';
  }
  if (!input.wingspan || input.wingspan.length < 2 || input.wingspan.length > 16) {
    errors.wingspan = 'Select a valid wingspan.';
  }
  if (country.length < 2 || country.length > 64) {
    errors.country = 'Country must be between 2 and 64 characters.';
  }
  if (!input.dateOfBirth || input.dateOfBirth.length < 4 || input.dateOfBirth.length > 20) {
    errors.dateOfBirth = 'Provide a valid date of birth.';
  }
  if (highSchool.length < 2 || highSchool.length > 80) {
    errors.highSchool = 'High school name must be between 2 and 80 characters.';
  }
  if (archetype.length < 2 || archetype.length > 60) {
    errors.archetype = 'Select a valid player archetype.';
  }

  return errors;
}

export function formatPlayerFullName(firstName: string, lastName: string): string {
  return `${firstName.trim()} ${lastName.trim()}`.trim();
}
