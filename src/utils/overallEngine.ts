import { AttributeKey, AttributeRecord, Position } from '../types/career';
import { resolveArchetypeDefinition } from './archetypeEngine';
import { ATTRIBUTE_CATALOG, toAttributeValueMap } from './attributeEngine';

export const POSITION_ATTRIBUTE_WEIGHTS: Record<Position, Record<AttributeKey, number>> = {
  PG: {
    close_shot: 0.04,
    driving_layup: 0.075,
    driving_dunk: 0.03,
    standing_dunk: 0.005,
    post_control: 0.01,
    mid_range: 0.075,
    three_point: 0.1,
    free_throw: 0.03,
    pass_accuracy: 0.115,
    ball_handle: 0.12,
    speed_with_ball: 0.095,
    interior_defense: 0.01,
    perimeter_defense: 0.075,
    steal: 0.055,
    block: 0.005,
    offensive_rebound: 0.005,
    defensive_rebound: 0.015,
    speed: 0.05,
    agility: 0.05,
    strength: 0.01,
    vertical: 0.015,
    stamina: 0.015,
  },
  SG: {
    close_shot: 0.05,
    driving_layup: 0.085,
    driving_dunk: 0.055,
    standing_dunk: 0.01,
    post_control: 0.015,
    mid_range: 0.095,
    three_point: 0.125,
    free_throw: 0.03,
    pass_accuracy: 0.055,
    ball_handle: 0.075,
    speed_with_ball: 0.065,
    interior_defense: 0.015,
    perimeter_defense: 0.09,
    steal: 0.055,
    block: 0.01,
    offensive_rebound: 0.01,
    defensive_rebound: 0.025,
    speed: 0.05,
    agility: 0.045,
    strength: 0.015,
    vertical: 0.015,
    stamina: 0.01,
  },
  SF: {
    close_shot: 0.055,
    driving_layup: 0.075,
    driving_dunk: 0.065,
    standing_dunk: 0.02,
    post_control: 0.025,
    mid_range: 0.08,
    three_point: 0.1,
    free_throw: 0.025,
    pass_accuracy: 0.045,
    ball_handle: 0.055,
    speed_with_ball: 0.045,
    interior_defense: 0.045,
    perimeter_defense: 0.09,
    steal: 0.045,
    block: 0.025,
    offensive_rebound: 0.02,
    defensive_rebound: 0.045,
    speed: 0.04,
    agility: 0.04,
    strength: 0.03,
    vertical: 0.02,
    stamina: 0.01,
  },
  PF: {
    close_shot: 0.08,
    driving_layup: 0.05,
    driving_dunk: 0.06,
    standing_dunk: 0.065,
    post_control: 0.06,
    mid_range: 0.06,
    three_point: 0.065,
    free_throw: 0.02,
    pass_accuracy: 0.03,
    ball_handle: 0.025,
    speed_with_ball: 0.02,
    interior_defense: 0.095,
    perimeter_defense: 0.045,
    steal: 0.02,
    block: 0.065,
    offensive_rebound: 0.055,
    defensive_rebound: 0.085,
    speed: 0.02,
    agility: 0.02,
    strength: 0.03,
    vertical: 0.02,
    stamina: 0.01,
  },
  C: {
    close_shot: 0.11,
    driving_layup: 0.03,
    driving_dunk: 0.045,
    standing_dunk: 0.1,
    post_control: 0.08,
    mid_range: 0.03,
    three_point: 0.035,
    free_throw: 0.02,
    pass_accuracy: 0.03,
    ball_handle: 0.01,
    speed_with_ball: 0.005,
    interior_defense: 0.125,
    perimeter_defense: 0.015,
    steal: 0.01,
    block: 0.095,
    offensive_rebound: 0.075,
    defensive_rebound: 0.105,
    speed: 0.01,
    agility: 0.01,
    strength: 0.035,
    vertical: 0.015,
    stamina: 0.01,
  },
};

export function computeWeightedOvrFromMap(
  attrValues: Record<AttributeKey, number>,
  position: Position,
  archetypeName: string,
): number {
  const baseWeights = POSITION_ATTRIBUTE_WEIGHTS[position] || POSITION_ATTRIBUTE_WEIGHTS.PG;
  const archetype = resolveArchetypeDefinition(archetypeName, position);

  let weightedSum = 0;
  let totalWeight = 0;

  for (const def of ATTRIBUTE_CATALOG) {
    const baseW = baseWeights[def.key] ?? 0.04;
    const archMult = archetype.ovrWeightMultipliers[def.key] ?? 1;
    const effectiveWeight = baseW * archMult;
    const rating = attrValues[def.key] ?? def.defaultBase;

    weightedSum += rating * effectiveWeight;
    totalWeight += effectiveWeight;
  }

  const rawWeightedMean = totalWeight > 0 ? weightedSum / totalWeight : 64;

  // Map weighted attribute mean onto realistic basketball OVR scale (40..99)
  // Average 63..65 -> ~64 OVR; 73 -> ~74 OVR; 85 -> ~87 OVR; 94+ -> ~98-99 OVR
  const curveShift = rawWeightedMean >= 68 ? (rawWeightedMean - 68) * 1.12 + 68 : rawWeightedMean;
  return Math.max(40, Math.min(99, Math.round(curveShift)));
}

export function calculateOverallRating(
  attributes: AttributeRecord[],
  position: Position,
  archetypeName: string,
): number {
  if (attributes.length === 0) return 64;
  const attrMap = toAttributeValueMap(attributes, false);
  return computeWeightedOvrFromMap(attrMap, position, archetypeName);
}

export function calculatePotentialOverallRating(
  attributes: AttributeRecord[],
  position: Position,
  archetypeName: string,
): number {
  if (attributes.length === 0) return 85;
  const potMap = toAttributeValueMap(attributes, true);
  return computeWeightedOvrFromMap(potMap, position, archetypeName);
}
