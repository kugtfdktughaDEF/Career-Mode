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
  type?: 'initial_bonus' | 'game_award' | 'game_edit_adjustment' | 'game_delete_reversal';
  amount: number;
  source: string;
  notes?: string;
  createdAt?: unknown;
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
}
