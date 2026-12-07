import { auth } from '../lib/firebase';
import {
  AttributeKey,
  AttributeRecord,
  CareerStage,
  DevelopmentProfile,
  DevelopmentStage,
  Position,
} from '../types/career';
import { TrainingSessionRecord } from '../types/career';

export interface ValidateUpgradeResponse {
  valid: true;
  cost: number;
  newValue: number;
  newOvr: number;
  potentialOvr: number;
  progressionPointsRemaining: number;
}

export interface ValidateTrainingResponse {
  valid: true;
  xpReward: number;
  attributeGain: number;
  pointsGain: number;
  newAttributeValue: number;
  newOvr: number;
  potentialOvr: number;
  completedAtMs: number;
  completedDate: string;
}

export interface ValidateDevProfileResponse {
  valid: true;
  developmentProfile: DevelopmentProfile;
  customDevRate: number;
  age: number;
  developmentStage: DevelopmentStage;
}

async function postProgressionValidation<T>(payload: Record<string, unknown>): Promise<T> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required for progression actions.');
  }

  const idToken = await user.getIdToken();
  const response = await fetch('/api/progression/validate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      ...payload,
      ownerId: user.uid,
    }),
  });

  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || 'Server rejected progression update.');
  }
  return data;
}

export function validateAttributeUpgradeOnServer(params: {
  position: Position;
  archetypeName: string;
  attributeKey: AttributeKey;
  developmentProfile: DevelopmentProfile;
  developmentStage: DevelopmentStage;
  availablePoints: number;
  attributes: AttributeRecord[];
}): Promise<ValidateUpgradeResponse> {
  return postProgressionValidation<ValidateUpgradeResponse>({
    action: 'upgrade_attribute',
    ...params,
  });
}

export function validateTrainingSessionOnServer(params: {
  drillKey: string;
  position: Position;
  archetypeName: string;
  developmentProfile: DevelopmentProfile;
  developmentStage: DevelopmentStage;
  age: number;
  customDevRate: number;
  attributes: AttributeRecord[];
  recentSessions: TrainingSessionRecord[];
}): Promise<ValidateTrainingResponse> {
  return postProgressionValidation<ValidateTrainingResponse>({
    action: 'complete_training',
    ...params,
  });
}

export function validateDevelopmentProfileOnServer(params: {
  developmentProfile: DevelopmentProfile;
  customDevRate: number;
  age: number;
  careerStage: CareerStage;
}): Promise<ValidateDevProfileResponse> {
  return postProgressionValidation<ValidateDevProfileResponse>({
    action: 'update_dev_profile',
    ...params,
  });
}
