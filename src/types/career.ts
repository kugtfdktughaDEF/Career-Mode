export type CareerStage = 'High School' | 'AAU' | 'College' | 'NBA';

export type Position = 'PG' | 'SG' | 'SF' | 'PF' | 'C';
export type SecondaryPosition = 'None' | Position;
export type DominantHand = 'Right' | 'Left';
export type PlatformChoice = 'PS5' | 'Xbox Series X' | 'PC' | 'Switch';
export type MeasurementSystem = 'Imperial' | 'Metric';

export type DevelopmentProfile =
  | 'early_developer'
  | 'normal_developer'
  | 'late_developer'
  | 'high_potential'
  | 'low_potential'
  | 'custom';

export type DevelopmentStage = 'Prospect' | 'Rising' | 'Prime' | 'Veteran';

export type AttributeCategory =
  | 'Finishing'
  | 'Shooting'
  | 'Playmaking'
  | 'Defense'
  | 'Physicals';

export type AttributeKey =
  | 'close_shot'
  | 'driving_layup'
  | 'driving_dunk'
  | 'standing_dunk'
  | 'post_control'
  | 'mid_range'
  | 'three_point'
  | 'free_throw'
  | 'pass_accuracy'
  | 'ball_handle'
  | 'speed_with_ball'
  | 'interior_defense'
  | 'perimeter_defense'
  | 'steal'
  | 'block'
  | 'offensive_rebound'
  | 'defensive_rebound'
  | 'speed'
  | 'agility'
  | 'strength'
  | 'vertical'
  | 'stamina';

export type BadgeCategory =
  | 'Finishing'
  | 'Shooting'
  | 'Playmaking'
  | 'Defense'
  | 'Rebounding';

export type BadgeTier =
  | 'Locked'
  | 'Bronze'
  | 'Silver'
  | 'Gold'
  | 'Hall of Fame'
  | 'Legend';

export type TrainingCategory =
  | 'Shooting'
  | 'Finishing'
  | 'Ball Handling'
  | 'Playmaking'
  | 'Perimeter Defense'
  | 'Interior Defense'
  | 'Rebounding'
  | 'Physical Conditioning';

export type TrainingDifficulty = 'Standard' | 'Pro' | 'Elite';

export type ProgressionEventType =
  | 'ovr_change'
  | 'attribute_upgrade'
  | 'attribute_decrease'
  | 'badge_unlock'
  | 'badge_upgrade'
  | 'xp_gained'
  | 'level_up'
  | 'training_completed'
  | 'potential_change'
  | 'objective_completed';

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
  ftPct?: number;
  wins?: number;
  losses?: number;
  winPct?: number;
  avgEfficiency?: number;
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
  previousOvr?: number;
  highestOvr?: number;
  potentialOvr?: number;
  xpBalance: number;
  progressionLevel: number;
  progressionXpIntoLevel: number;
  progressionXpForNextLevel: number;
  progressionPoints?: number;
  progressionPointsSpent?: number;
  developmentProfile?: DevelopmentProfile;
  developmentStage?: DevelopmentStage;
  age?: number;
  customDevRate?: number;
  lastProgressionAt?: string;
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
  gamesStarted?: number;
  wins?: number;
  losses?: number;
  ppg?: number;
  rpg?: number;
  apg?: number;
  spg?: number;
  bpg?: number;
  fgPct?: number;
  threePct?: number;
  ftPct?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface XpBreakdown {
  base: number;
  scoring: number;
  rebounding: number;
  playmaking: number;
  defense: number;
  winBonus: number;
  milestones: number;
  records: number;
  total: number;
}

export type GameEntrySource = 'manual' | 'screenshot';

export interface GameRecord {
  id: string;
  careerId: string;
  ownerId: string;
  playerId?: string;
  seasonId: string;
  seasonLabel?: string;
  teamId?: string;
  teamName?: string;
  competition?: string;
  gameDate?: string;
  homeAway?: 'Home' | 'Away';
  started?: boolean;
  opponent: string;
  result: 'W' | 'L';
  teamScore: number;
  opponentScore: number;
  minutes: number;
  points: number;
  offRebounds?: number;
  defRebounds?: number;
  rebounds: number;
  assists: number;
  steals?: number;
  blocks?: number;
  turnovers?: number;
  fouls?: number;
  fgm?: number;
  fga?: number;
  tpm?: number;
  tpa?: number;
  ftm?: number;
  fta?: number;
  fgPct?: number;
  threePct?: number;
  ftPct?: number;
  pointsPerMinute?: number;
  efficiency?: number;
  doubleDouble?: boolean;
  tripleDouble?: boolean;
  entrySource?: GameEntrySource;
  xpEarned: number;
  xpBreakdown?: XpBreakdown;
  playedAt?: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GameEntryInput {
  gameDate: string;
  opponent: string;
  teamId: string;
  teamName: string;
  competition: string;
  seasonId: string;
  seasonLabel: string;
  homeAway: 'Home' | 'Away';
  started: boolean;
  result: 'W' | 'L';
  teamScore: number;
  opponentScore: number;
  minutes: number;
  points: number;
  offRebounds: number;
  defRebounds: number;
  assists: number;
  steals: number;
  blocks: number;
  turnovers: number;
  fouls: number;
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
  entrySource: GameEntrySource;
  notes?: string;
}

export interface ExtractedBoxScore {
  playerNameFound: string | null;
  gameDate: string | null;
  opponent: string | null;
  teamName: string | null;
  competition: string | null;
  homeAway: 'Home' | 'Away' | null;
  result: 'W' | 'L' | null;
  teamScore: number | null;
  opponentScore: number | null;
  minutes: number | null;
  points: number | null;
  offRebounds: number | null;
  defRebounds: number | null;
  totalRebounds: number | null;
  assists: number | null;
  steals: number | null;
  blocks: number | null;
  turnovers: number | null;
  fouls: number | null;
  fgm: number | null;
  fga: number | null;
  tpm: number | null;
  tpa: number | null;
  ftm: number | null;
  fta: number | null;
  notes: string | null;
}

export interface StatTotals {
  points: number;
  rebounds: number;
  offRebounds: number;
  defRebounds: number;
  assists: number;
  steals: number;
  blocks: number;
  turnovers: number;
  fouls: number;
  minutes: number;
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
  doubleDoubles: number;
  tripleDoubles: number;
}

export interface StatisticRecord {
  id: string;
  careerId: string;
  ownerId: string;
  scope: string;
  seasonId?: string;
  gamesPlayed: number;
  gamesStarted?: number;
  wins?: number;
  losses?: number;
  winPct?: number;
  ppg: number;
  rpg: number;
  apg: number;
  spg?: number;
  bpg?: number;
  fgPct?: number;
  threePct?: number;
  ftPct?: number;
  avgEfficiency?: number;
  totals?: StatTotals;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface XpTransactionRecord {
  id: string;
  careerId: string;
  ownerId: string;
  gameId?: string;
  trainingSessionId?: string;
  type?:
    | 'initial_bonus'
    | 'game_award'
    | 'game_edit_adjustment'
    | 'game_delete_reversal'
    | 'training_award'
    | 'objective_award'
    | 'achievement_award';
  amount: number;
  source: string;
  notes?: string;
  createdAt?: unknown;
}

export interface AttributeHistoryPoint {
  date: string;
  value: number;
  delta: number;
  source: string;
}

export interface AttributeRecord {
  id: string;
  careerId: string;
  ownerId: string;
  category: string;
  key: string;
  label: string;
  currentValue: number;
  startingValue?: number;
  potentialValue?: number;
  maxCap: number;
  history?: AttributeHistoryPoint[];
  lastUpdatedDate?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BadgeRecord {
  id: string;
  careerId: string;
  ownerId: string;
  key?: string;
  name: string;
  category: string;
  description?: string;
  tier: BadgeTier;
  maxTier?: Exclude<BadgeTier, 'Locked'>;
  progressPct?: number;
  unlockedAtLabel?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TrainingSessionRecord {
  id: string;
  careerId: string;
  ownerId: string;
  drillKey: string;
  sessionName: string;
  category: TrainingCategory;
  targetAttributeKey: AttributeKey;
  targetAttributeLabel: string;
  difficulty: TrainingDifficulty;
  durationMinutes: number;
  xpReward: number;
  attributeGain: number;
  pointsGain: number;
  status: 'completed';
  completedDate: string;
  completedAtMs: number;
  createdAt?: unknown;
}

export interface ProgressionHistoryRecord {
  id: string;
  careerId: string;
  ownerId: string;
  eventDate: string;
  eventType: ProgressionEventType;
  title: string;
  previousValue: string;
  newValue: string;
  source: string;
  gameId?: string;
  trainingSessionId?: string;
  attributeKey?: string;
  badgeKey?: string;
  createdAt?: unknown;
}

export interface DevelopmentObjectiveRecord {
  id: string;
  careerId: string;
  ownerId: string;
  key: string;
  title: string;
  description: string;
  category: string;
  targetValue: number;
  currentValue: number;
  xpReward: number;
  pointsReward: number;
  completed: boolean;
  completedAtLabel?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AchievementRecord {
  id: string;
  careerId: string;
  ownerId: string;
  gameId?: string;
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
  developmentProfile?: DevelopmentProfile;
}

export interface CareerWorkspaceData {
  career: Career;
  player: PlayerRecord | null;
  currentTeam: TeamRecord | null;
  teams: TeamRecord[];
  currentSeason: SeasonRecord | null;
  seasons: SeasonRecord[];
  games: GameRecord[];
  recentGames: GameRecord[];
  xpTransactions: XpTransactionRecord[];
  achievements: AchievementRecord[];
  upcomingEvents: CareerEventRecord[];
  attributes: AttributeRecord[];
  badges: BadgeRecord[];
  trainingSessions: TrainingSessionRecord[];
  progressionHistory: ProgressionHistoryRecord[];
  developmentObjectives: DevelopmentObjectiveRecord[];
}
