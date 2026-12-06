export type CareerStage = 'High School' | 'AAU' | 'College' | 'NBA';

export type Position = 'PG' | 'SG' | 'SF' | 'PF' | 'C';
export type SecondaryPosition = 'None' | Position;
export type DominantHand = 'Right' | 'Left';
export type PlatformChoice = 'PS5' | 'Xbox Series X' | 'PC' | 'Switch';
export type MeasurementSystem = 'Imperial' | 'Metric';

export type NavSectionId =
  | 'dashboard'
  | 'my-careers'
  | 'create-player'
  | 'play'
  | 'development'
  | 'statistics'
  | 'high-school'
  | 'aau'
  | 'college'
  | 'recruiting'
  | 'nba'
  | 'contracts'
  | 'endorsements'
  | 'finances'
  | 'relationships'
  | 'media'
  | 'teams'
  | 'custom-leagues'
  | 'standings'
  | 'history'
  | 'profile'
  | 'settings';

export interface UserPreferences {
  defaultPlatform: PlatformChoice;
  defaultQuarterLength: number;
  compactTables: boolean;
  measurementSystem: MeasurementSystem;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  activeCareerId?: string | null;
  preferences?: UserPreferences;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PlayerSummary {
  firstName: string;
  lastName: string;
  jerseyNumber: number;
  position: Position;
  secondaryPosition: SecondaryPosition;
  height: string;
  weight: number;
  wingspan: string;
  dominantHand: DominantHand;
  archetype: string;
  portraitUrl?: string;
}

export interface CareerStatsSummary {
  gamesPlayed: number;
  ppg: number;
  rpg: number;
  apg: number;
  spg: number;
  bpg: number;
  fgPct: number;
  threePct: number;
}

export interface Career {
  id: string;
  ownerId: string;
  name: string;
  archived: boolean;
  currentStage: CareerStage;
  currentTeamId?: string;
  currentTeamName: string;
  currentSeasonId?: string;
  currentSeasonLabel: string;
  overallRating: number;
  xpBalance: number;
  progressionLevel: number;
  progressionXpIntoLevel: number;
  progressionXpForNextLevel: number;
  playerId: string;
  playerSummary: PlayerSummary;
  careerStatsSummary: CareerStatsSummary;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PlayerRecord {
  id: string;
  careerId: string;
  ownerId: string;
  firstName: string;
  lastName: string;
  jerseyNumber: number;
  position: Position;
  secondaryPosition: SecondaryPosition;
  height: string;
  weight: number;
  wingspan: string;
  dominantHand: DominantHand;
  country: string;
  dateOfBirth: string;
  highSchool: string;
  archetype: string;
  startingStage: CareerStage;
  portraitUrl?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TeamRecord {
  id: string;
  careerId: string;
  ownerId: string;
  name: string;
  stage: CareerStage;
  conference?: string;
  wins: number;
  losses: number;
  isCurrent: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SeasonRecord {
  id: string;
  careerId: string;
  ownerId: string;
  label: string;
  stage: CareerStage;
  teamId: string;
  teamName: string;
  isCurrent: boolean;
  gamesPlayed: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GameRecord {
  id: string;
  careerId: string;
  ownerId: string;
  seasonId: string;
  opponent: string;
  result: 'W' | 'L';
  teamScore: number;
  opponentScore: number;
  minutes: number;
  points: number;
  rebounds: number;
  assists: number;
  steals?: number;
  blocks?: number;
  xpEarned: number;
  playedAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AttributeRecord {
  id: string;
  careerId: string;
  ownerId: string;
  category: string;
  key: string;
  label: string;
  currentValue: number;
  maxCap: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BadgeRecord {
  id: string;
  careerId: string;
  ownerId: string;
  name: string;
  category: string;
  tier: 'Locked' | 'Bronze' | 'Silver' | 'Gold' | 'Hall of Fame';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AchievementRecord {
  id: string;
  careerId: string;
  ownerId: string;
  title: string;
  description: string;
  stage: string;
  unlockedAtLabel?: string;
  createdAt?: unknown;
}

export interface CareerEventRecord {
  id: string;
  careerId: string;
  ownerId: string;
  title: string;
  eventType: string;
  stage: string;
  status: 'upcoming' | 'completed' | 'dismissed';
  dateLabel: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CreatePlayerInput {
  careerName?: string;
  firstName: string;
  lastName: string;
  jerseyNumber: number;
  position: Position;
  secondaryPosition: SecondaryPosition;
  height: string;
  weight: number;
  wingspan: string;
  dominantHand: DominantHand;
  country: string;
  dateOfBirth: string;
  highSchool: string;
  archetype: string;
  startingStage: CareerStage;
}

export interface CareerWorkspaceData {
  career: Career;
  player: PlayerRecord | null;
  currentTeam: TeamRecord | null;
  currentSeason: SeasonRecord | null;
  recentGames: GameRecord[];
  achievements: AchievementRecord[];
  upcomingEvents: CareerEventRecord[];
  attributes: AttributeRecord[];
  badges: BadgeRecord[];
}
