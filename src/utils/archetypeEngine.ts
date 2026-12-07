import { AttributeKey, BadgeTier, Position } from '../types/career';

export interface ArchetypeDefinition {
  key: string;
  name: string;
  summary: string;
  positions: Position[];
  attributeOffsets: Partial<Record<AttributeKey, number>>;
  potentialOffsets: Partial<Record<AttributeKey, number>>;
  ovrWeightMultipliers: Partial<Record<AttributeKey, number>>;
  recommendedAttributes: AttributeKey[];
  badgeCeilingOverrides: Partial<Record<string, Exclude<BadgeTier, 'Locked'>>>;
}

export const ARCHETYPE_CATALOG: ArchetypeDefinition[] = [
  {
    key: '3_level_scorer',
    name: '3-Level Scorer',
    summary: 'Complete offensive creator capable of finishing at the rim, hitting pull-up middies, and spacing beyond the arc.',
    positions: ['PG', 'SG', 'SF', 'PF'],
    attributeOffsets: {
      mid_range: 6,
      three_point: 5,
      driving_layup: 4,
      close_shot: 4,
      ball_handle: 3,
      free_throw: 5,
      interior_defense: -3,
      offensive_rebound: -3,
    },
    potentialOffsets: {
      mid_range: 7,
      three_point: 6,
      driving_layup: 5,
      close_shot: 5,
      ball_handle: 4,
    },
    ovrWeightMultipliers: {
      mid_range: 1.15,
      three_point: 1.15,
      driving_layup: 1.1,
      close_shot: 1.08,
    },
    recommendedAttributes: ['three_point', 'mid_range', 'driving_layup', 'ball_handle', 'free_throw'],
    badgeCeilingOverrides: {
      agent_3: 'Hall of Fame',
      deadeye: 'Hall of Fame',
      shifty_shooter: 'Legend',
      acrobat: 'Gold',
      float_game: 'Hall of Fame',
    },
  },
  {
    key: 'shot_creating_guard',
    name: 'Shot-Creating Guard',
    summary: 'Shifty perimeter ball-handler who manufactures off-dribble jumpers and space in isolation.',
    positions: ['PG', 'SG'],
    attributeOffsets: {
      mid_range: 7,
      three_point: 5,
      ball_handle: 6,
      speed_with_ball: 5,
      agility: 4,
      pass_accuracy: 2,
      post_control: -4,
      standing_dunk: -6,
    },
    potentialOffsets: {
      mid_range: 8,
      three_point: 6,
      ball_handle: 7,
      speed_with_ball: 5,
      agility: 4,
    },
    ovrWeightMultipliers: {
      mid_range: 1.2,
      ball_handle: 1.18,
      three_point: 1.12,
      speed_with_ball: 1.1,
    },
    recommendedAttributes: ['ball_handle', 'mid_range', 'three_point', 'speed_with_ball', 'agility'],
    badgeCeilingOverrides: {
      shifty_shooter: 'Legend',
      ankle_assassin: 'Hall of Fame',
      handles_for_days: 'Hall of Fame',
      agent_3: 'Hall of Fame',
      mini_marksman: 'Gold',
    },
  },
  {
    key: 'two_way_slashing_playmaker',
    name: '2-Way Slashing Playmaker',
    summary: 'Relentless downhill creator who pressures the paint, runs the offense, and locks up on the perimeter.',
    positions: ['PG', 'SG', 'SF'],
    attributeOffsets: {
      driving_layup: 6,
      driving_dunk: 6,
      ball_handle: 5,
      pass_accuracy: 5,
      speed_with_ball: 5,
      perimeter_defense: 5,
      steal: 4,
      speed: 4,
      three_point: -2,
    },
    potentialOffsets: {
      driving_layup: 6,
      driving_dunk: 7,
      ball_handle: 6,
      pass_accuracy: 6,
      perimeter_defense: 6,
      steal: 5,
    },
    ovrWeightMultipliers: {
      driving_layup: 1.12,
      driving_dunk: 1.15,
      pass_accuracy: 1.12,
      perimeter_defense: 1.15,
    },
    recommendedAttributes: ['driving_dunk', 'driving_layup', 'pass_accuracy', 'ball_handle', 'perimeter_defense'],
    badgeCeilingOverrides: {
      posterizer: 'Hall of Fame',
      lightning_launch: 'Hall of Fame',
      challenger: 'Gold',
      glove: 'Gold',
      dimer: 'Hall of Fame',
    },
  },
  {
    key: '3_and_d_wing',
    name: '3-and-D Wing',
    summary: 'High-value perimeter specialist who spaces the floor cleanly and guards the opponent’s top wing scorer.',
    positions: ['SG', 'SF', 'PF'],
    attributeOffsets: {
      three_point: 7,
      perimeter_defense: 7,
      steal: 5,
      agility: 4,
      speed: 3,
      free_throw: 4,
      ball_handle: -3,
      post_control: -4,
    },
    potentialOffsets: {
      three_point: 7,
      perimeter_defense: 8,
      steal: 6,
      agility: 4,
      defensive_rebound: 3,
    },
    ovrWeightMultipliers: {
      three_point: 1.22,
      perimeter_defense: 1.24,
      steal: 1.12,
    },
    recommendedAttributes: ['three_point', 'perimeter_defense', 'steal', 'agility', 'stamina'],
    badgeCeilingOverrides: {
      catch_and_shoot: 'Legend',
      set_shot_specialist: 'Hall of Fame',
      challenger: 'Legend',
      pick_dodger: 'Hall of Fame',
      interceptor: 'Hall of Fame',
    },
  },
  {
    key: 'inside_out_scorer',
    name: 'Inside-Out Scorer',
    summary: 'Versatile multi-spot scorer blending bully-ball paint finishes, post touch, and perimeter shooting.',
    positions: ['PG', 'SG', 'SF', 'PF', 'C'],
    attributeOffsets: {
      close_shot: 6,
      driving_layup: 5,
      driving_dunk: 4,
      three_point: 4,
      mid_range: 4,
      post_control: 4,
      steal: -2,
    },
    potentialOffsets: {
      close_shot: 6,
      driving_layup: 6,
      three_point: 5,
      mid_range: 5,
      post_control: 5,
    },
    ovrWeightMultipliers: {
      close_shot: 1.12,
      driving_dunk: 1.1,
      three_point: 1.12,
      post_control: 1.08,
    },
    recommendedAttributes: ['close_shot', 'driving_layup', 'three_point', 'mid_range', 'post_control'],
    badgeCeilingOverrides: {
      fearless_finisher: 'Hall of Fame',
      float_game: 'Hall of Fame',
      catch_and_shoot: 'Gold',
      deadeye: 'Gold',
    },
  },
  {
    key: 'defensive_anchor',
    name: 'Defensive Anchor',
    summary: 'Commanding paint presence who alters shots at the rim, dominates the glass, and quarterbacks team defense.',
    positions: ['PF', 'C'],
    attributeOffsets: {
      interior_defense: 9,
      block: 8,
      defensive_rebound: 8,
      offensive_rebound: 6,
      strength: 7,
      standing_dunk: 5,
      three_point: -8,
      ball_handle: -7,
    },
    potentialOffsets: {
      interior_defense: 9,
      block: 9,
      defensive_rebound: 8,
      offensive_rebound: 6,
      strength: 7,
    },
    ovrWeightMultipliers: {
      interior_defense: 1.25,
      block: 1.22,
      defensive_rebound: 1.18,
      strength: 1.12,
    },
    recommendedAttributes: ['interior_defense', 'block', 'defensive_rebound', 'strength', 'standing_dunk'],
    badgeCeilingOverrides: {
      paint_patroller: 'Legend',
      high_flying_denier: 'Hall of Fame',
      boxout_beast: 'Legend',
      rebound_chaser: 'Hall of Fame',
      post_lockdown: 'Legend',
    },
  },
  {
    key: 'stretch_big',
    name: 'Stretch Big',
    summary: 'Floor-spacing forward or center who pulls opposing rim protectors out to the three-point line.',
    positions: ['PF', 'C'],
    attributeOffsets: {
      three_point: 8,
      mid_range: 6,
      free_throw: 5,
      defensive_rebound: 4,
      interior_defense: 3,
      close_shot: 2,
      speed_with_ball: -4,
      driving_dunk: -2,
    },
    potentialOffsets: {
      three_point: 8,
      mid_range: 6,
      defensive_rebound: 5,
      interior_defense: 4,
      pass_accuracy: 4,
    },
    ovrWeightMultipliers: {
      three_point: 1.28,
      mid_range: 1.18,
      defensive_rebound: 1.1,
    },
    recommendedAttributes: ['three_point', 'mid_range', 'defensive_rebound', 'interior_defense', 'free_throw'],
    badgeCeilingOverrides: {
      set_shot_specialist: 'Legend',
      catch_and_shoot: 'Hall of Fame',
      deadeye: 'Gold',
      boxout_beast: 'Gold',
    },
  },
  {
    key: 'rim_running_big',
    name: 'Rim-Running Big',
    summary: 'High-motor lob threat who finishes above the rim, sprints the floor, and controls both backboards.',
    positions: ['PF', 'C'],
    attributeOffsets: {
      standing_dunk: 8,
      driving_dunk: 7,
      close_shot: 6,
      vertical: 6,
      offensive_rebound: 6,
      defensive_rebound: 6,
      block: 5,
      three_point: -9,
      mid_range: -5,
    },
    potentialOffsets: {
      standing_dunk: 9,
      driving_dunk: 7,
      close_shot: 6,
      offensive_rebound: 7,
      defensive_rebound: 7,
      block: 6,
    },
    ovrWeightMultipliers: {
      standing_dunk: 1.24,
      driving_dunk: 1.15,
      close_shot: 1.14,
      offensive_rebound: 1.15,
    },
    recommendedAttributes: ['standing_dunk', 'close_shot', 'offensive_rebound', 'defensive_rebound', 'vertical'],
    badgeCeilingOverrides: {
      aerial_wizard: 'Legend',
      posterizer: 'Hall of Fame',
      rebound_chaser: 'Hall of Fame',
      boxout_beast: 'Hall of Fame',
      paint_patroller: 'Gold',
    },
  },
  {
    key: 'floor_general',
    name: 'Floor General',
    summary: 'Cerebral playmaking engine who orchestrates half-court sets, protects the ball, and elevates shooters.',
    positions: ['PG', 'SG'],
    attributeOffsets: {
      pass_accuracy: 9,
      ball_handle: 7,
      speed_with_ball: 5,
      free_throw: 5,
      three_point: 3,
      perimeter_defense: 3,
      steal: 3,
      standing_dunk: -7,
      post_control: -5,
    },
    potentialOffsets: {
      pass_accuracy: 9,
      ball_handle: 8,
      speed_with_ball: 6,
      three_point: 4,
      steal: 4,
    },
    ovrWeightMultipliers: {
      pass_accuracy: 1.26,
      ball_handle: 1.18,
      speed_with_ball: 1.12,
    },
    recommendedAttributes: ['pass_accuracy', 'ball_handle', 'speed_with_ball', 'three_point', 'perimeter_defense'],
    badgeCeilingOverrides: {
      dimer: 'Legend',
      versatile_visionary: 'Legend',
      bail_out: 'Hall of Fame',
      unpluckable: 'Hall of Fame',
      handles_for_days: 'Hall of Fame',
    },
  },
  {
    key: 'slashing_playmaker',
    name: 'Slashing Playmaker',
    summary: 'Explosive dribble penetrator who collapses defenses off the bounce and finishes acrobatically or kicks out.',
    positions: ['PG', 'SG', 'SF'],
    attributeOffsets: {
      driving_layup: 7,
      driving_dunk: 7,
      ball_handle: 6,
      speed_with_ball: 6,
      pass_accuracy: 5,
      vertical: 5,
      speed: 4,
      three_point: -2,
    },
    potentialOffsets: {
      driving_layup: 7,
      driving_dunk: 8,
      ball_handle: 7,
      speed_with_ball: 6,
      pass_accuracy: 5,
    },
    ovrWeightMultipliers: {
      driving_layup: 1.18,
      driving_dunk: 1.18,
      speed_with_ball: 1.15,
      ball_handle: 1.12,
    },
    recommendedAttributes: ['driving_dunk', 'driving_layup', 'speed_with_ball', 'ball_handle', 'pass_accuracy'],
    badgeCeilingOverrides: {
      acrobat: 'Legend',
      layup_mixmaster: 'Hall of Fame',
      lightning_launch: 'Legend',
      posterizer: 'Gold',
      bail_out: 'Gold',
    },
  },
];

// Map Phase 1 legacy archetype labels cleanly to Phase 3 definitions
const LEGACY_ARCHETYPE_KEY_MAP: Record<string, string> = {
  'Two-Way Slashing Playmaker': 'two_way_slashing_playmaker',
  'Shot-Creating Playmaker': 'shot_creating_guard',
  'Perimeter Lockdown Guard': '3_and_d_wing',
  'Sharpshooting Shot Creator': 'shot_creating_guard',
  'Two-Way Scoring Guard': '3_level_scorer',
  'Two-Way 3-Level Scorer': '3_level_scorer',
  'Point Forward': 'slashing_playmaker',
  'Slashing Defender': 'two_way_slashing_playmaker',
  'Stretch Four': 'stretch_big',
  'Two-Way Interior Finisher': 'inside_out_scorer',
  'Glass-Cleaning Playmaker': 'defensive_anchor',
  'Versatile Rim Protector': 'defensive_anchor',
  'Rim-Running Paint Anchor': 'rim_running_big',
  'Stretch Five': 'stretch_big',
  'Two-Way Post Playmaker': 'inside_out_scorer',
  'Glass-Cleaning Lockdown': 'defensive_anchor',
};

export function getArchetypesForPosition(position: Position): ArchetypeDefinition[] {
  return ARCHETYPE_CATALOG.filter((arch) => arch.positions.includes(position));
}

export function resolveArchetypeDefinition(
  archetypeName: string,
  position: Position,
): ArchetypeDefinition {
  const trimmed = (archetypeName || '').trim();
  const direct = ARCHETYPE_CATALOG.find(
    (a) => a.name.toLowerCase() === trimmed.toLowerCase() || a.key === trimmed,
  );
  if (direct) return direct;

  const mappedKey = LEGACY_ARCHETYPE_KEY_MAP[trimmed];
  if (mappedKey) {
    const mapped = ARCHETYPE_CATALOG.find((a) => a.key === mappedKey);
    if (mapped) return mapped;
  }

  return getArchetypesForPosition(position)[0] || ARCHETYPE_CATALOG[0];
}
