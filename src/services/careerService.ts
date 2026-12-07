import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref as storageRef, uploadBytes } from 'firebase/storage';
import { db, handleFirestoreError, OperationType, storage } from '../lib/firebase';
import {
  AchievementRecord,
  AttributeKey,
  AttributeRecord,
  BadgeRecord,
  Career,
  CareerEventRecord,
  CareerWorkspaceData,
  CreatePlayerInput,
  DevelopmentObjectiveRecord,
  DevelopmentProfile,
  GameEntryInput,
  GameRecord,
  PlayerRecord,
  Position,
  ProgressionHistoryRecord,
  SeasonRecord,
  StatisticRecord,
  TeamRecord,
  TrainingSessionRecord,
  XpTransactionRecord,
} from '../types/career';
import {
  appendAttributeHistory,
  ATTRIBUTE_CATALOG,
  clampAttributeRating,
  getTodayDateString,
  validateAttributeBounds,
} from '../utils/attributeEngine';
import {
  BADGE_CATALOG,
  compareBadgeTier,
  evaluateBadgeProgress,
  resolveBadgeDefinition,
} from '../utils/badgeEngine';
import {
  generateSafeId,
  STAGE_DEFAULTS,
} from '../utils/careerHelpers';
import {
  buildAttributeSeedMap,
  computeAgeFromDob,
  deriveDevelopmentStage,
  DEVELOPMENT_OBJECTIVE_TEMPLATES,
  DEVELOPMENT_PROFILES,
  evaluateObjectivesProgress,
} from '../utils/developmentEngine';
import {
  calculateOverallRating,
  calculatePotentialOverallRating,
} from '../utils/overallEngine';
import {
  computeAggregateStats,
  computeGameMetrics,
  getBrokenRecordLabels,
  getTimestampMillis,
  sortGamesAscending,
  sortGamesDescending,
  validateGameEntry,
} from '../utils/statisticsEngine';
import { getTrainingDrillByKey } from '../utils/trainingEngine';
import {
  calculateGameXp,
  calculateLevelAndPoints,
  XP_CONFIG,
} from '../utils/xpEngine';
import {
  validateAttributeUpgradeOnServer,
  validateDevelopmentProfileOnServer,
  validateTrainingSessionOnServer,
} from './progressionValidationService';

interface QueuedBatchOp {
  path: string;
  opType: OperationType;
  apply: (batch: ReturnType<typeof writeBatch>) => void;
}

class BatchChunkError extends Error {
  readonly path: string;
  readonly opType: OperationType;
  readonly causeError: unknown;

  constructor(causeError: unknown, path: string, opType: OperationType) {
    super(causeError instanceof Error ? causeError.message : String(causeError));
    this.causeError = causeError;
    this.path = path;
    this.opType = opType;
  }
}

/**
 * Firestore Security Rules cap total get()/exists()/getAfter()/existsAfter()
 * evaluations across a multi-document batch/transaction at 20.
 * Keeping each batch at <= 5 subcollection writes guarantees <= 15 rule lookups per commit.
 */
class BatchQueue {
  private ops: QueuedBatchOp[] = [];

  set(ref: ReturnType<typeof doc>, data: unknown): void {
    this.ops.push({
      path: ref.path,
      opType: OperationType.CREATE,
      apply: (batch) => batch.set(ref, data),
    });
  }

  update(ref: ReturnType<typeof doc>, data: Record<string, unknown>): void {
    this.ops.push({
      path: ref.path,
      opType: OperationType.UPDATE,
      apply: (batch) => batch.update(ref, data),
    });
  }

  delete(ref: ReturnType<typeof doc>): void {
    this.ops.push({
      path: ref.path,
      opType: OperationType.DELETE,
      apply: (batch) => batch.delete(ref),
    });
  }

  async commitChunked(chunkSize = 5): Promise<void> {
    for (let i = 0; i < this.ops.length; i += chunkSize) {
      const slice = this.ops.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      for (const op of slice) {
        op.apply(batch);
      }
      try {
        await batch.commit();
      } catch (err) {
        const summaryPath = slice.map((s) => s.path).join(', ');
        const primaryOp = slice[0]?.opType ?? OperationType.WRITE;
        throw new BatchChunkError(err, summaryPath, primaryOp);
      }
    }
  }
}

function handleBatchError(
  error: unknown,
  fallbackOp: OperationType,
  fallbackPath: string,
): never {
  if (error instanceof BatchChunkError) {
    handleFirestoreError(error.causeError, error.opType, error.path);
  }
  handleFirestoreError(error, fallbackOp, fallbackPath);
}

const ALLOWED_CAREER_KEYS = new Set<string>([
  'id',
  'ownerId',
  'name',
  'archived',
  'currentStage',
  'currentTeamId',
  'currentTeamName',
  'currentSeasonId',
  'currentSeasonLabel',
  'overallRating',
  'previousOvr',
  'highestOvr',
  'potentialOvr',
  'xpBalance',
  'progressionLevel',
  'progressionXpIntoLevel',
  'progressionXpForNextLevel',
  'progressionPoints',
  'progressionPointsSpent',
  'developmentProfile',
  'developmentStage',
  'age',
  'customDevRate',
  'lastProgressionAt',
  'playerId',
  'playerSummary',
  'careerStatsSummary',
  'createdAt',
  'updatedAt',
]);

const VALID_POSITIONS = new Set<Position>(['PG', 'SG', 'SF', 'PF', 'C']);
const VALID_SECONDARY_POSITIONS = new Set(['None', 'PG', 'SG', 'SF', 'PF', 'C']);
const VALID_STAGES = new Set(['High School', 'AAU', 'College', 'NBA']);

function isValidSafeId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length >= 1 &&
    value.length <= 128 &&
    /^[a-zA-Z0-9_-]+$/.test(value)
  );
}

function isValidFirestoreTimestamp(value: unknown): boolean {
  return Boolean(
    value &&
    typeof value === 'object' &&
    (('toMillis' in value && typeof (value as { toMillis?: unknown }).toMillis === 'function') ||
      ('seconds' in value && typeof (value as { seconds?: unknown }).seconds === 'number')),
  );
}

export async function listUserCareers(uid: string): Promise<Career[]> {
  const path = 'careers';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(50),
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => d.data() as Career);
    items.sort((a, b) => getTimestampMillis(b.updatedAt) - getTimestampMillis(a.updatedAt));
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCareerWithPlayer(uid: string, input: CreatePlayerInput): Promise<Career> {
  const careerId = generateSafeId('car');
  const playerId = generateSafeId('plr');
  const teamId = generateSafeId('tm');
  const seasonId = generateSafeId('ssn');
  const eventId = generateSafeId('evt');
  const achievementId = generateSafeId('ach');
  const txId = generateSafeId('xpt');
  const initHistId = generateSafeId('ph');

  const stageCfg = STAGE_DEFAULTS[input.startingStage];
  const firstName = input.firstName.trim().slice(0, 40);
  const lastName = input.lastName.trim().slice(0, 40);
  const highSchool = input.highSchool.trim().slice(0, 80);
  const country = input.country.trim().slice(0, 64);
  const archetype = input.archetype.trim().slice(0, 60);
  const devProfile: DevelopmentProfile = input.developmentProfile || 'normal_developer';
  const age = computeAgeFromDob(input.dateOfBirth);
  const devStage = deriveDevelopmentStage(age, input.startingStage);
  const todayDate = getTodayDateString();

  const defaultTeamName =
    input.startingStage === 'High School'
      ? `${highSchool}`.slice(0, 80)
      : input.startingStage === 'AAU'
        ? `${highSchool.split(' ')[0] || 'Metro'} ${stageCfg.defaultTeamSuffix}`.slice(0, 80)
        : input.startingStage === 'College'
          ? 'Uncommitted / Prospect Camp'
          : 'Free Agent / Summer Showcase';

  const careerName = (input.careerName?.trim() || `${firstName} ${lastName}`).slice(0, 80);

  const playerSummary = {
    firstName,
    lastName,
    jerseyNumber: Number(input.jerseyNumber),
    position: input.position,
    secondaryPosition: input.secondaryPosition,
    height: input.height,
    weight: Number(input.weight),
    wingspan: input.wingspan,
    dominantHand: input.dominantHand,
    archetype,
  };

  const careerStatsSummary = {
    gamesPlayed: 0,
    ppg: 0,
    rpg: 0,
    apg: 0,
    spg: 0,
    bpg: 0,
    fgPct: 0,
    threePct: 0,
    ftPct: 0,
    wins: 0,
    losses: 0,
    winPct: 0,
    avgEfficiency: 0,
  };

  const now = serverTimestamp();

  // Generate full 22-attribute set and derive OVR + Potential OVR authentically
  const seeds = buildAttributeSeedMap({
    position: input.position,
    archetypeName: archetype,
    startingStage: input.startingStage,
    developmentProfile: devProfile,
  });

  const attributeDocs: AttributeRecord[] = seeds.map((seed) => ({
    id: `attr_${seed.key}`,
    careerId,
    ownerId: uid,
    category: seed.category,
    key: seed.key,
    label: seed.label,
    currentValue: seed.currentValue,
    startingValue: seed.startingValue,
    potentialValue: seed.potentialValue,
    maxCap: seed.maxCap,
    history: [
      {
        date: todayDate,
        value: seed.currentValue,
        delta: 0,
        source: 'Initial Prospect Profile',
      },
    ],
    lastUpdatedDate: todayDate,
    createdAt: now,
    updatedAt: now,
  }));

  const computedOvr = calculateOverallRating(attributeDocs, input.position, archetype);
  const computedPotentialOvr = calculatePotentialOverallRating(
    attributeDocs,
    input.position,
    archetype,
  );
  const initialProg = calculateLevelAndPoints(XP_CONFIG.initialCareerBonus, 0, 0);

  const careerDoc: Career = {
    id: careerId,
    ownerId: uid,
    name: careerName,
    archived: false,
    currentStage: input.startingStage,
    currentTeamId: teamId,
    currentTeamName: defaultTeamName,
    currentSeasonId: seasonId,
    currentSeasonLabel: stageCfg.seasonLabel,
    overallRating: computedOvr,
    previousOvr: computedOvr,
    highestOvr: computedOvr,
    potentialOvr: Math.max(computedOvr, computedPotentialOvr),
    xpBalance: Math.min(100000000, initialProg.xpBalance),
    progressionLevel: Math.min(99, Math.max(1, initialProg.progressionLevel)),
    progressionXpIntoLevel: Math.max(0, initialProg.progressionXpIntoLevel),
    progressionXpForNextLevel: Math.max(100, initialProg.progressionXpForNextLevel),
    progressionPoints: Math.min(100000, initialProg.availableProgressionPoints),
    progressionPointsSpent: 0,
    developmentProfile: devProfile,
    developmentStage: devStage,
    age: Math.max(13, Math.min(48, Math.round(age))),
    customDevRate: 1.0,
    lastProgressionAt: todayDate,
    playerId,
    playerSummary,
    careerStatsSummary,
    createdAt: now,
    updatedAt: now,
  };

  const playerDoc: PlayerRecord = {
    id: playerId,
    careerId,
    ownerId: uid,
    firstName,
    lastName,
    jerseyNumber: Number(input.jerseyNumber),
    position: input.position,
    secondaryPosition: input.secondaryPosition,
    height: input.height,
    weight: Number(input.weight),
    wingspan: input.wingspan,
    dominantHand: input.dominantHand,
    country,
    dateOfBirth: input.dateOfBirth,
    highSchool,
    archetype,
    startingStage: input.startingStage,
    createdAt: now,
    updatedAt: now,
  };

  const teamDoc: TeamRecord = {
    id: teamId,
    careerId,
    ownerId: uid,
    name: defaultTeamName,
    stage: input.startingStage,
    conference: stageCfg.conference,
    wins: 0,
    losses: 0,
    isCurrent: true,
    createdAt: now,
    updatedAt: now,
  };

  const seasonDoc: SeasonRecord = {
    id: seasonId,
    careerId,
    ownerId: uid,
    label: stageCfg.seasonLabel,
    stage: input.startingStage,
    teamId,
    teamName: defaultTeamName,
    isCurrent: true,
    gamesPlayed: 0,
    gamesStarted: 0,
    wins: 0,
    losses: 0,
    ppg: 0,
    rpg: 0,
    apg: 0,
    spg: 0,
    bpg: 0,
    fgPct: 0,
    threePct: 0,
    ftPct: 0,
    createdAt: now,
    updatedAt: now,
  };

  const eventDoc: CareerEventRecord = {
    id: eventId,
    careerId,
    ownerId: uid,
    title: stageCfg.initialEventTitle,
    eventType: stageCfg.initialEventType,
    stage: input.startingStage,
    status: 'upcoming',
    dateLabel: stageCfg.initialEventDate,
    createdAt: now,
    updatedAt: now,
  };

  const achievementDoc: AchievementRecord = {
    id: achievementId,
    careerId,
    ownerId: uid,
    title: 'Prospect Registered',
    description: `${firstName} ${lastName} entered Career Mode at the ${input.startingStage} stage.`,
    stage: input.startingStage,
    unlockedAtLabel: 'Day 1',
    createdAt: now,
  };

  const xpTxDoc: XpTransactionRecord = {
    id: txId,
    careerId,
    ownerId: uid,
    type: 'initial_bonus',
    amount: XP_CONFIG.initialCareerBonus,
    source: 'Career Initialization Bonus',
    notes: `Starter XP allocation for ${input.startingStage} entry`,
    createdAt: now,
  };

  const initHistoryDoc: ProgressionHistoryRecord = {
    id: initHistId,
    careerId,
    ownerId: uid,
    eventDate: todayDate,
    eventType: 'ovr_change',
    title: 'Prospect Scouting Baseline Established',
    previousValue: `${computedOvr} OVR`,
    newValue: `${computedOvr} OVR (${careerDoc.potentialOvr} POT)`,
    source: `${input.position} · ${archetype}`.slice(0, 120),
    createdAt: now,
  };

  const coreSubBatch = writeBatch(db);
  coreSubBatch.set(doc(db, 'careers', careerId, 'players', playerId), playerDoc);
  coreSubBatch.set(doc(db, 'careers', careerId, 'teams', teamId), teamDoc);
  coreSubBatch.set(doc(db, 'careers', careerId, 'seasons', seasonId), seasonDoc);

  const progressionQueue = new BatchQueue();

  progressionQueue.set(doc(db, 'careers', careerId, 'careerEvents', eventId), eventDoc);
  progressionQueue.set(doc(db, 'careers', careerId, 'achievements', achievementId), achievementDoc);
  progressionQueue.set(doc(db, 'careers', careerId, 'xpTransactions', txId), xpTxDoc);
  progressionQueue.set(doc(db, 'careers', careerId, 'progressionHistory', initHistId), initHistoryDoc);

  for (const attrDoc of attributeDocs) {
    progressionQueue.set(doc(db, 'careers', careerId, 'attributes', attrDoc.id), attrDoc);
  }

  for (const badgeDef of BADGE_CATALOG) {
    const evalRes = evaluateBadgeProgress({
      definition: badgeDef,
      attributes: attributeDocs,
      games: [],
      position: input.position,
      archetypeName: archetype,
    });
    const badgeId = `bdg_${badgeDef.key}`;
    const badgeDoc: BadgeRecord = {
      id: badgeId,
      careerId,
      ownerId: uid,
      key: badgeDef.key,
      name: badgeDef.name,
      category: badgeDef.category,
      description: badgeDef.description.slice(0, 240),
      tier: evalRes.tier,
      maxTier: evalRes.maxTier,
      progressPct: Math.min(100, Math.max(0, Math.round(evalRes.progressPct))),
      createdAt: now,
      updatedAt: now,
    };
    progressionQueue.set(doc(db, 'careers', careerId, 'badges', badgeId), badgeDoc);
  }

  for (const tpl of DEVELOPMENT_OBJECTIVE_TEMPLATES) {
    const objId = `obj_${tpl.key}`;
    const objDoc: DevelopmentObjectiveRecord = {
      id: objId,
      careerId,
      ownerId: uid,
      key: tpl.key,
      title: tpl.title,
      description: tpl.description,
      category: tpl.category,
      targetValue: tpl.targetValue,
      currentValue: Math.min(
        tpl.targetValue,
        Math.max(
          0,
          Math.round(
            tpl.computeCurrent({
              games: [],
              attributes: attributeDocs,
              trainingSessions: [],
              overallRating: computedOvr,
            }),
          ),
        ),
      ),
      xpReward: tpl.xpReward,
      pointsReward: tpl.pointsReward,
      completed: false,
      createdAt: now,
      updatedAt: now,
    };
    progressionQueue.set(doc(db, 'careers', careerId, 'developmentObjectives', objId), objDoc);
  }

  try {
    await setDoc(doc(db, 'careers', careerId), careerDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `careers/${careerId}`);
  }

  try {
    await coreSubBatch.commit();
  } catch (error) {
    await deleteDoc(doc(db, 'careers', careerId)).catch(() => undefined);
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `careers/${careerId}/players/${playerId} [core subcollections]`,
    );
  }

  try {
    await progressionQueue.commitChunked(5);
  } catch (error) {
    handleBatchError(error, OperationType.WRITE, `careers/${careerId} [progression batch]`);
  }

  try {
    await updateDoc(doc(db, 'users', uid), {
      activeCareerId: careerId,
      updatedAt: now,
    });
  } catch (err) {
    console.warn('Unable to persist activeCareerId on user profile during career creation:', err);
  }

  return careerDoc;
}

export async function loadCareerWorkspace(uid: string, careerId: string): Promise<CareerWorkspaceData | null> {
  const careerPath = `careers/${careerId}`;
  try {
    const careerSnap = await getDoc(doc(db, 'careers', careerId));
    if (!careerSnap.exists()) {
      return null;
    }
    const career = careerSnap.data() as Career;
    if (career.ownerId !== uid) {
      return null;
    }

    const [
      playerSnap,
      teamsSnap,
      seasonsSnap,
      gamesSnap,
      xpTxSnap,
      achievementsSnap,
      eventsSnap,
      attrsSnap,
      badgesSnap,
      trainingSnap,
      historySnap,
      objectivesSnap,
    ] = await Promise.all([
      getDoc(doc(db, 'careers', careerId, 'players', career.playerId)),
      getDocs(query(collection(db, 'careers', careerId, 'teams'), where('ownerId', '==', uid), limit(20))),
      getDocs(query(collection(db, 'careers', careerId, 'seasons'), where('ownerId', '==', uid), limit(20))),
      getDocs(query(collection(db, 'careers', careerId, 'games'), where('ownerId', '==', uid), limit(200))),
      getDocs(query(collection(db, 'careers', careerId, 'xpTransactions'), where('ownerId', '==', uid), limit(150))),
      getDocs(query(collection(db, 'careers', careerId, 'achievements'), where('ownerId', '==', uid), limit(50))),
      getDocs(query(collection(db, 'careers', careerId, 'careerEvents'), where('ownerId', '==', uid), limit(20))),
      getDocs(query(collection(db, 'careers', careerId, 'attributes'), where('ownerId', '==', uid), limit(30))),
      getDocs(query(collection(db, 'careers', careerId, 'badges'), where('ownerId', '==', uid), limit(40))),
      getDocs(query(collection(db, 'careers', careerId, 'trainingSessions'), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'careers', careerId, 'progressionHistory'), where('ownerId', '==', uid), limit(150))),
      getDocs(query(collection(db, 'careers', careerId, 'developmentObjectives'), where('ownerId', '==', uid), limit(25))),
    ]);

    const player = playerSnap.exists() ? (playerSnap.data() as PlayerRecord) : null;
    const teams = teamsSnap.docs.map((d) => d.data() as TeamRecord);
    const seasons = seasonsSnap.docs.map((d) => d.data() as SeasonRecord);
    const games = sortGamesDescending(gamesSnap.docs.map((d) => d.data() as GameRecord));
    const recentGames = games.slice(0, 5);
    const xpTransactions = xpTxSnap.docs
      .map((d) => d.data() as XpTransactionRecord)
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
    const achievements = achievementsSnap.docs
      .map((d) => d.data() as AchievementRecord)
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
    const upcomingEvents = eventsSnap.docs
      .map((d) => d.data() as CareerEventRecord)
      .filter((e) => e.status === 'upcoming');
    const attributes = attrsSnap.docs.map((d) => d.data() as AttributeRecord);
    const badges = badgesSnap.docs.map((d) => d.data() as BadgeRecord);
    const trainingSessions = trainingSnap.docs
      .map((d) => d.data() as TrainingSessionRecord)
      .sort((a, b) => (b.completedAtMs || 0) - (a.completedAtMs || 0));
    const progressionHistory = historySnap.docs
      .map((d) => d.data() as ProgressionHistoryRecord)
      .sort((a, b) => {
        const msDiff = getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt);
        if (msDiff !== 0) return msDiff;
        return b.eventDate.localeCompare(a.eventDate);
      });
    const developmentObjectives = objectivesSnap.docs.map((d) => d.data() as DevelopmentObjectiveRecord);

    return {
      career,
      player,
      currentTeam: teams.find((t) => t.isCurrent) || teams[0] || null,
      teams,
      currentSeason: seasons.find((s) => s.isCurrent) || seasons[0] || null,
      seasons,
      games,
      recentGames,
      xpTransactions,
      achievements,
      upcomingEvents,
      attributes,
      badges,
      trainingSessions,
      progressionHistory,
      developmentObjectives,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, careerPath);
  }
}

/**
 * Idempotent hydration for careers created in Phase 1 or Phase 2 before the 22-attribute / 30-badge schema existed.
 * Preserves existing ratings, XP, and game logs without wiping or duplicating records.
 */
export async function ensureCareerProgressionInitialized(
  uid: string,
  workspace: CareerWorkspaceData,
): Promise<boolean> {
  const { career, player, attributes, badges, developmentObjectives, games, trainingSessions } =
    workspace;
  const existingAttrKeys = new Set(attributes.map((a) => a.key));
  const missingAttrDefs = ATTRIBUTE_CATALOG.filter((def) => !existingAttrKeys.has(def.key));
  const attrsNeedingMetadata = attributes.filter(
    (a) =>
      ATTRIBUTE_CATALOG.some((d) => d.key === a.key) &&
      (a.potentialValue === undefined || a.startingValue === undefined || !a.history),
  );

  const resolvedBadgeKeys = new Set(
    badges.map((b) => resolveBadgeDefinition(b)?.key).filter(Boolean) as string[],
  );
  const missingBadges = BADGE_CATALOG.filter((def) => !resolvedBadgeKeys.has(def.key));
  const badgesNeedingSync = badges.filter((b) => {
    const def = resolveBadgeDefinition(b);
    if (!def) return false;
    return (
      !b.key ||
      !b.maxTier ||
      !b.description ||
      typeof b.progressPct !== 'number' ||
      !Number.isInteger(b.progressPct) ||
      b.progressPct < 0 ||
      b.progressPct > 100
    );
  });
  const existingObjKeys = new Set(developmentObjectives.map((o) => o.key));
  const missingObjectives = DEVELOPMENT_OBJECTIVE_TEMPLATES.filter((t) => !existingObjKeys.has(t.key));

  const rawCareerRecord = career as unknown as Record<string, unknown>;
  const unknownCareerKeys = Object.keys(rawCareerRecord).filter(
    (key) => !ALLOWED_CAREER_KEYS.has(key),
  );
  const rawSummary = career.playerSummary;
  const hasInvalidSummary =
    !rawSummary ||
    !VALID_POSITIONS.has(rawSummary.position) ||
    !VALID_SECONDARY_POSITIONS.has(rawSummary.secondaryPosition) ||
    typeof rawSummary.height !== 'string' ||
    rawSummary.height.trim().length < 2 ||
    typeof rawSummary.wingspan !== 'string' ||
    rawSummary.wingspan.trim().length < 2 ||
    typeof rawSummary.archetype !== 'string' ||
    rawSummary.archetype.trim().length < 2 ||
    !Number.isInteger(Number(rawSummary.jerseyNumber)) ||
    !Number.isInteger(Number(rawSummary.weight));

  const needsCareerFields =
    career.potentialOvr === undefined ||
    career.progressionPoints === undefined ||
    career.developmentProfile === undefined ||
    career.age === undefined ||
    unknownCareerKeys.length > 0 ||
    !isValidFirestoreTimestamp(career.createdAt) ||
    typeof career.name !== 'string' ||
    !career.name.trim() ||
    typeof career.archived !== 'boolean' ||
    !VALID_STAGES.has(career.currentStage) ||
    typeof career.currentTeamName !== 'string' ||
    !career.currentTeamName.trim() ||
    typeof career.currentSeasonLabel !== 'string' ||
    !career.currentSeasonLabel.trim() ||
    !isValidSafeId(career.playerId) ||
    ('currentTeamId' in rawCareerRecord &&
      rawCareerRecord.currentTeamId !== undefined &&
      rawCareerRecord.currentTeamId !== null &&
      !isValidSafeId(rawCareerRecord.currentTeamId)) ||
    ('currentSeasonId' in rawCareerRecord &&
      rawCareerRecord.currentSeasonId !== undefined &&
      rawCareerRecord.currentSeasonId !== null &&
      !isValidSafeId(rawCareerRecord.currentSeasonId)) ||
    hasInvalidSummary;

  if (
    missingAttrDefs.length === 0 &&
    attrsNeedingMetadata.length === 0 &&
    missingBadges.length === 0 &&
    badgesNeedingSync.length === 0 &&
    missingObjectives.length === 0 &&
    !needsCareerFields
  ) {
    return false;
  }

  const now = serverTimestamp();
  const todayDate = getTodayDateString();
  const batch = new BatchQueue();

  const pos: Position =
    rawSummary?.position && VALID_POSITIONS.has(rawSummary.position)
      ? rawSummary.position
      : player?.position && VALID_POSITIONS.has(player.position)
        ? player.position
        : 'PG';
  const rawArch = String(rawSummary?.archetype || player?.archetype || '3-Level Scorer').trim().slice(0, 60);
  const archetype = rawArch.length >= 2 ? rawArch : '3-Level Scorer';
  const safeStage = VALID_STAGES.has(career.currentStage)
    ? career.currentStage
    : player?.startingStage && VALID_STAGES.has(player.startingStage)
      ? player.startingStage
      : 'High School';

  const validDevProfiles = new Set<DevelopmentProfile>([
    'early_developer',
    'normal_developer',
    'late_developer',
    'high_potential',
    'low_potential',
    'custom',
  ]);
  const devProfile: DevelopmentProfile =
    career.developmentProfile && validDevProfiles.has(career.developmentProfile)
      ? career.developmentProfile
      : 'normal_developer';
  const rawComputedAge = Number(career.age ?? computeAgeFromDob(player?.dateOfBirth));
  const age = Number.isFinite(rawComputedAge) ? rawComputedAge : 18;
  const validDevStages = new Set(['Prospect', 'Rising', 'Prime', 'Veteran']);
  const devStage =
    career.developmentStage && validDevStages.has(career.developmentStage)
      ? career.developmentStage
      : deriveDevelopmentStage(age, safeStage);

  const existingValues: Record<string, number> = {};
  for (const attr of attributes) {
    if (attr.key === 'speed_agility') {
      existingValues.speed = attr.currentValue;
      existingValues.agility = attr.currentValue;
    } else {
      existingValues[attr.key] = attr.currentValue;
    }
  }

  const seeds = buildAttributeSeedMap({
    position: pos,
    archetypeName: archetype,
    startingStage: player?.startingStage || safeStage,
    developmentProfile: devProfile,
    existingValues,
  });

  const existingByKey = new Map(attributes.map((a) => [a.key, a]));
  const finalAttributes: AttributeRecord[] = [];

  for (const seed of seeds) {
    const existing = existingByKey.get(seed.key);
    if (existing) {
      const safeCurrent = clampAttributeRating(existing.currentValue);
      const safeMaxCap = Math.min(
        99,
        Math.max(safeCurrent, clampAttributeRating(existing.maxCap ?? seed.maxCap)),
      );
      const safePotential = Math.min(
        safeMaxCap,
        Math.max(
          safeCurrent,
          clampAttributeRating(existing.potentialValue ?? Math.max(safeCurrent, seed.potentialValue)),
        ),
      );
      const safeStarting = clampAttributeRating(existing.startingValue ?? seed.startingValue);
      const safeHistory =
        Array.isArray(existing.history) && existing.history.length > 0
          ? existing.history.slice(-25).map((item) => {
              const rawVal = Number(item.value ?? safeCurrent);
              const rawDelta = Number(item.delta ?? 0);
              return {
                date: String(item.date || todayDate).slice(0, 20).padEnd(4, '0'),
                value: clampAttributeRating(Number.isFinite(rawVal) ? rawVal : safeCurrent),
                delta: Number.isFinite(rawDelta)
                  ? Math.max(-75, Math.min(75, Math.round(rawDelta)))
                  : 0,
                source: String(item.source || 'Profile History').slice(0, 80) || 'Profile History',
              };
            })
          : [{ date: todayDate, value: safeCurrent, delta: 0, source: 'Migrated Profile' }];

      const safeLastUpdatedDate = String(existing.lastUpdatedDate || todayDate).slice(0, 20);
      const updatedAttr: AttributeRecord = {
        ...existing,
        currentValue: safeCurrent,
        startingValue: safeStarting,
        potentialValue: safePotential,
        maxCap: safeMaxCap,
        history: safeHistory,
        lastUpdatedDate: safeLastUpdatedDate,
      };
      finalAttributes.push(updatedAttr);
      if (attrsNeedingMetadata.some((m) => m.id === existing.id)) {
        batch.update(doc(db, 'careers', career.id, 'attributes', existing.id), {
          currentValue: safeCurrent,
          startingValue: safeStarting,
          potentialValue: safePotential,
          maxCap: safeMaxCap,
          history: safeHistory,
          lastUpdatedDate: safeLastUpdatedDate,
          updatedAt: now,
        });
      }
    } else {
      const docId = `attr_${seed.key}`;
      const newAttr: AttributeRecord = {
        id: docId,
        careerId: career.id,
        ownerId: uid,
        category: seed.category,
        key: seed.key,
        label: seed.label,
        currentValue: seed.currentValue,
        startingValue: seed.startingValue,
        potentialValue: seed.potentialValue,
        maxCap: seed.maxCap,
        history: [
          {
            date: todayDate,
            value: seed.currentValue,
            delta: 0,
            source: 'Phase 3 Expansion',
          },
        ],
        lastUpdatedDate: todayDate,
        createdAt: now,
        updatedAt: now,
      };
      finalAttributes.push(newAttr);
      batch.set(doc(db, 'careers', career.id, 'attributes', docId), newAttr);
    }
  }

  // Remove legacy combined 'speed_agility' record once split into speed + agility
  const legacySpeedAgility = existingByKey.get('speed_agility');
  if (legacySpeedAgility) {
    batch.delete(doc(db, 'careers', career.id, 'attributes', legacySpeedAgility.id));
  }

  // Hydrate badges (update existing legacy ones + seed missing up to 30)
  for (const existingBadge of badges) {
    const def = resolveBadgeDefinition(existingBadge);
    if (def && badgesNeedingSync.some((b) => b.id === existingBadge.id)) {
      const evalRes = evaluateBadgeProgress({
        definition: def,
        attributes: finalAttributes,
        games,
        position: pos,
        archetypeName: archetype,
      });
      batch.update(doc(db, 'careers', career.id, 'badges', existingBadge.id), {
        key: def.key,
        description: def.description.slice(0, 240),
        tier: evalRes.tier,
        maxTier: evalRes.maxTier,
        progressPct: Math.min(100, Math.max(0, Math.round(evalRes.progressPct))),
        updatedAt: now,
      });
    }
  }

  for (const badgeDef of missingBadges) {
    const evalRes = evaluateBadgeProgress({
      definition: badgeDef,
      attributes: finalAttributes,
      games,
      position: pos,
      archetypeName: archetype,
    });
    const docId = `bdg_${badgeDef.key}`;
    const newBadge: BadgeRecord = {
      id: docId,
      careerId: career.id,
      ownerId: uid,
      key: badgeDef.key,
      name: badgeDef.name,
      category: badgeDef.category,
      description: badgeDef.description.slice(0, 240),
      tier: evalRes.tier,
      maxTier: evalRes.maxTier,
      progressPct: Math.min(100, Math.max(0, Math.round(evalRes.progressPct))),
      createdAt: now,
      updatedAt: now,
    };
    batch.set(doc(db, 'careers', career.id, 'badges', docId), newBadge);
  }

  const computedOvr = calculateOverallRating(finalAttributes, pos, archetype);
  const computedPotOvr = calculatePotentialOverallRating(finalAttributes, pos, archetype);

  for (const tpl of missingObjectives) {
    const docId = `obj_${tpl.key}`;
    const rawVal = Math.round(
      tpl.computeCurrent({
        games,
        attributes: finalAttributes,
        trainingSessions,
        overallRating: computedOvr,
      }),
    );
    const objDoc: DevelopmentObjectiveRecord = {
      id: docId,
      careerId: career.id,
      ownerId: uid,
      key: tpl.key,
      title: tpl.title,
      description: tpl.description,
      category: tpl.category,
      targetValue: tpl.targetValue,
      currentValue: Math.min(tpl.targetValue, Math.max(0, rawVal)),
      xpReward: tpl.xpReward,
      pointsReward: tpl.pointsReward,
      completed: false,
      createdAt: now,
      updatedAt: now,
    };
    batch.set(doc(db, 'careers', career.id, 'developmentObjectives', docId), objDoc);
  }

  try {
    await batch.commitChunked(5);
  } catch (error) {
    handleBatchError(error, OperationType.WRITE, `careers/${career.id} [progression subcollections]`);
  }

  const totalGameXp = games.reduce((sum, g) => sum + (Number(g.xpEarned) || 0), 0);
  const totalTrainingXp = trainingSessions.reduce((sum, s) => sum + (Number(s.xpReward) || 0), 0);
  const completedObjXp = developmentObjectives
    .filter((o) => o.completed)
    .reduce((sum, o) => sum + (Number(o.xpReward) || 0), 0);
  const recomputedTotalXp = Math.max(
    Number.isFinite(Number(career.xpBalance)) ? Math.round(Number(career.xpBalance)) : 0,
    XP_CONFIG.initialCareerBonus + totalGameXp + totalTrainingXp + completedObjXp,
  );
  const bonusPointsFromTraining = trainingSessions.reduce((sum, s) => sum + (s.pointsGain || 0), 0);
  const bonusPointsFromObjectives = developmentObjectives
    .filter((o) => o.completed)
    .reduce((sum, o) => sum + (o.pointsReward || 0), 0);
  const progSummary = calculateLevelAndPoints(
    recomputedTotalXp,
    bonusPointsFromTraining + bonusPointsFromObjectives,
    career.progressionPointsSpent ?? 0,
  );

  const safeAge = Number.isFinite(age) ? Math.max(14, Math.min(44, Math.round(age))) : 18;
  const rawCustomRate = Number(career.customDevRate ?? 1.0);
  const safeCustomRate = Number.isFinite(rawCustomRate)
    ? Math.max(0.5, Math.min(1.5, Math.round(rawCustomRate * 100) / 100))
    : 1.0;
  const rawPrevOvr = Number(career.previousOvr ?? computedOvr);
  const safePrevOvr = clampAttributeRating(Number.isFinite(rawPrevOvr) ? rawPrevOvr : computedOvr);
  const rawHighestOvr = Number(career.highestOvr ?? computedOvr);
  const safeHighestOvr = clampAttributeRating(
    Math.max(Number.isFinite(rawHighestOvr) ? rawHighestOvr : computedOvr, computedOvr),
  );
  const recomputedStats = computeAggregateStats(games);

  const rawHeight = String(rawSummary?.height || player?.height || "6'4\"").trim().slice(0, 16);
  const rawWingspan = String(rawSummary?.wingspan || player?.wingspan || "6'8\"").trim().slice(0, 16);
  const rawSecPos = String(rawSummary?.secondaryPosition || player?.secondaryPosition || 'None');
  const sanitizedPlayerSummary: Record<string, unknown> = {
    firstName: String(rawSummary?.firstName || player?.firstName || 'Player').trim().slice(0, 40) || 'Player',
    lastName: String(rawSummary?.lastName || player?.lastName || 'Prospect').trim().slice(0, 40) || 'Prospect',
    jerseyNumber: Number.isInteger(Number(rawSummary?.jerseyNumber))
      ? Math.max(0, Math.min(99, Number(rawSummary.jerseyNumber)))
      : 1,
    position: pos,
    secondaryPosition: VALID_SECONDARY_POSITIONS.has(rawSecPos) ? rawSecPos : 'None',
    height: rawHeight.length >= 2 ? rawHeight : "6'4\"",
    weight: Number.isInteger(Number(rawSummary?.weight))
      ? Math.max(120, Math.min(400, Number(rawSummary.weight)))
      : 195,
    wingspan: rawWingspan.length >= 2 ? rawWingspan : "6'8\"",
    dominantHand: rawSummary?.dominantHand === 'Left' ? 'Left' : 'Right',
    archetype,
  };
  if (typeof rawSummary?.portraitUrl === 'string' && rawSummary.portraitUrl.trim()) {
    sanitizedPlayerSummary.portraitUrl = rawSummary.portraitUrl.trim().slice(0, 512);
  }

  const safeName =
    String(career.name || `${sanitizedPlayerSummary.firstName} ${sanitizedPlayerSummary.lastName}`)
      .trim()
      .slice(0, 80) || 'Career Save';
  const safeTeamName =
    String(career.currentTeamName || workspace.currentTeam?.name || 'Prep Varsity')
      .trim()
      .slice(0, 80) || 'Prep Varsity';
  const safeSeasonLabel =
    String(career.currentSeasonLabel || workspace.currentSeason?.label || STAGE_DEFAULTS[safeStage].seasonLabel)
      .trim()
      .slice(0, 40) || 'Season 1';

  const careerUpdatePayload: Record<string, unknown> = {
    name: safeName,
    archived: typeof career.archived === 'boolean' ? career.archived : false,
    currentStage: safeStage,
    currentTeamName: safeTeamName,
    currentSeasonLabel: safeSeasonLabel,
    overallRating: computedOvr,
    previousOvr: safePrevOvr,
    highestOvr: safeHighestOvr,
    potentialOvr: Math.max(computedOvr, computedPotOvr),
    xpBalance: Math.min(100000000, progSummary.xpBalance),
    progressionLevel: Math.min(99, Math.max(1, progSummary.progressionLevel)),
    progressionXpIntoLevel: Math.max(0, progSummary.progressionXpIntoLevel),
    progressionXpForNextLevel: Math.max(100, progSummary.progressionXpForNextLevel),
    progressionPoints: Math.min(100000, progSummary.availableProgressionPoints),
    progressionPointsSpent: Math.min(100000, progSummary.progressionPointsSpent),
    developmentProfile: devProfile,
    developmentStage: devStage,
    age: safeAge,
    customDevRate: safeCustomRate,
    playerSummary: sanitizedPlayerSummary,
    careerStatsSummary: recomputedStats.careerStatsSummary,
    lastProgressionAt: String(career.lastProgressionAt || todayDate).slice(0, 40) || todayDate,
    updatedAt: now,
  };

  if (isValidSafeId(career.currentTeamId)) {
    careerUpdatePayload.currentTeamId = career.currentTeamId;
  } else if (workspace.currentTeam && isValidSafeId(workspace.currentTeam.id)) {
    careerUpdatePayload.currentTeamId = workspace.currentTeam.id;
  } else if ('currentTeamId' in rawCareerRecord && rawCareerRecord.currentTeamId !== null) {
    careerUpdatePayload.currentTeamId = deleteField();
  }

  if (isValidSafeId(career.currentSeasonId)) {
    careerUpdatePayload.currentSeasonId = career.currentSeasonId;
  } else if (workspace.currentSeason && isValidSafeId(workspace.currentSeason.id)) {
    careerUpdatePayload.currentSeasonId = workspace.currentSeason.id;
  } else if ('currentSeasonId' in rawCareerRecord && rawCareerRecord.currentSeasonId !== null) {
    careerUpdatePayload.currentSeasonId = deleteField();
  }

  if (!isValidFirestoreTimestamp(career.createdAt)) {
    careerUpdatePayload.createdAt = now;
  }

  for (const unknownKey of unknownCareerKeys) {
    careerUpdatePayload[unknownKey] = deleteField();
  }

  try {
    await updateDoc(doc(db, 'careers', career.id), careerUpdatePayload);
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `careers/${career.id}`);
  }
}

interface MilestoneRule {
  id: string;
  title: string;
  description: (g: GameRecord) => string;
  matches: (g: GameRecord) => boolean;
}

const MILESTONE_RULES: MilestoneRule[] = [
  {
    id: 'ach_debut',
    title: 'Career Tip-Off',
    description: (g) => `Logged first Player Lock matchup vs ${g.opponent} (${g.points} PTS).`,
    matches: () => true,
  },
  {
    id: 'ach_first_win',
    title: 'First Victory',
    description: (g) => `Earned first win against ${g.opponent} (${g.teamScore}-${g.opponentScore}).`,
    matches: (g) => g.result === 'W',
  },
  {
    id: 'ach_double_double',
    title: 'Double-Double Performance',
    description: (g) => `Posted ${g.points} PTS, ${g.rebounds} REB, ${g.assists} AST vs ${g.opponent}.`,
    matches: (g) => Boolean(g.doubleDouble),
  },
  {
    id: 'ach_triple_double',
    title: 'Triple-Double Mastery',
    description: (g) => `Recorded a triple-double vs ${g.opponent} (${g.points}/${g.rebounds}/${g.assists}).`,
    matches: (g) => Boolean(g.tripleDouble),
  },
  {
    id: 'ach_30pts',
    title: '30-Point Explosion',
    description: (g) => `Scored ${g.points} points against ${g.opponent}.`,
    matches: (g) => g.points >= 30,
  },
  {
    id: 'ach_40pts',
    title: '40-Point Takeover',
    description: (g) => `Erupted for ${g.points} points against ${g.opponent}.`,
    matches: (g) => g.points >= 40,
  },
  {
    id: 'ach_10ast',
    title: 'Floor General',
    description: (g) => `Dished ${g.assists} assists against ${g.opponent}.`,
    matches: (g) => g.assists >= 10,
  },
  {
    id: 'ach_15reb',
    title: 'Glass Cleaner',
    description: (g) => `Pulled down ${g.rebounds} rebounds against ${g.opponent}.`,
    matches: (g) => g.rebounds >= 15,
  },
];

function buildGameRecordPayload(
  gameId: string,
  uid: string,
  career: Career,
  input: GameEntryInput,
  otherGames: GameRecord[],
  now: unknown,
): { payload: GameRecord; brokenRecordsCount: number } {
  const derived = computeGameMetrics({
    minutes: input.minutes,
    points: input.points,
    offRebounds: input.offRebounds,
    defRebounds: input.defRebounds,
    assists: input.assists,
    steals: input.steals,
    blocks: input.blocks,
    turnovers: input.turnovers,
    fgm: input.fgm,
    fga: input.fga,
    tpm: input.tpm,
    tpa: input.tpa,
    ftm: input.ftm,
    fta: input.fta,
  });

  const draftGame: GameRecord = {
    id: gameId,
    careerId: career.id,
    ownerId: uid,
    playerId: career.playerId,
    seasonId: input.seasonId,
    seasonLabel: input.seasonLabel.trim().slice(0, 40),
    teamId: input.teamId,
    teamName: input.teamName.trim().slice(0, 80),
    competition: input.competition.trim().slice(0, 40),
    gameDate: input.gameDate.trim(),
    homeAway: input.homeAway,
    started: input.started,
    opponent: input.opponent.trim().slice(0, 80),
    result: input.result,
    teamScore: input.teamScore,
    opponentScore: input.opponentScore,
    minutes: input.minutes,
    points: input.points,
    offRebounds: input.offRebounds,
    defRebounds: input.defRebounds,
    rebounds: derived.rebounds,
    assists: input.assists,
    steals: input.steals,
    blocks: input.blocks,
    turnovers: input.turnovers,
    fouls: input.fouls,
    fgm: input.fgm,
    fga: input.fga,
    tpm: input.tpm,
    tpa: input.tpa,
    ftm: input.ftm,
    fta: input.fta,
    fgPct: derived.fgPct,
    threePct: derived.threePct,
    ftPct: derived.ftPct,
    pointsPerMinute: derived.pointsPerMinute,
    efficiency: derived.efficiency,
    doubleDouble: derived.doubleDouble,
    tripleDouble: derived.tripleDouble,
    entrySource: input.entrySource,
    xpEarned: 0,
    playedAt: input.gameDate.trim(),
    createdAt: now,
    updatedAt: now,
  };

  const broken = getBrokenRecordLabels(draftGame, otherGames);
  const xpBreakdown = calculateGameXp(
    {
      minutes: draftGame.minutes,
      points: draftGame.points,
      rebounds: draftGame.rebounds,
      assists: draftGame.assists,
      steals: draftGame.steals ?? 0,
      blocks: draftGame.blocks ?? 0,
      turnovers: draftGame.turnovers ?? 0,
      result: draftGame.result,
      doubleDouble: Boolean(draftGame.doubleDouble),
      tripleDouble: Boolean(draftGame.tripleDouble),
    },
    {
      isFirstGame: otherGames.length === 0,
      brokenRecordCount: broken.length,
    },
  );

  draftGame.xpEarned = xpBreakdown.total;
  draftGame.xpBreakdown = xpBreakdown;

  const cleanNotes = input.notes?.trim().slice(0, 240);
  if (cleanNotes) {
    draftGame.notes = cleanNotes;
  }

  return { payload: draftGame, brokenRecordsCount: broken.length };
}

function appendBadgesAndObjectivesSync(params: {
  uid: string;
  career: Career;
  attributes: AttributeRecord[];
  badges: BadgeRecord[];
  games: GameRecord[];
  trainingSessions: TrainingSessionRecord[];
  developmentObjectives: DevelopmentObjectiveRecord[];
  overallRating: number;
  eventDate: string;
  sourceLabel: string;
  gameId?: string;
  trainingSessionId?: string;
  batch: BatchQueue | ReturnType<typeof writeBatch>;
  now: unknown;
}): { additionalObjectiveXp: number; additionalObjectivePoints: number } {
  const {
    uid,
    career,
    attributes,
    badges,
    games,
    trainingSessions,
    developmentObjectives,
    overallRating,
    eventDate,
    sourceLabel,
    gameId,
    trainingSessionId,
    batch,
    now,
  } = params;

  const pos = career.playerSummary.position;
  const archetype = career.playerSummary.archetype;

  // Evaluate badges
  for (const badge of badges) {
    const def = resolveBadgeDefinition(badge);
    if (!def) continue;

    const evalRes = evaluateBadgeProgress({
      definition: def,
      attributes,
      games,
      position: pos,
      archetypeName: archetype,
    });

    if (
      evalRes.tier !== badge.tier ||
      evalRes.progressPct !== (badge.progressPct ?? 0) ||
      evalRes.maxTier !== badge.maxTier
    ) {
      const updatePayload: Record<string, unknown> = {
        key: def.key,
        description: def.description.slice(0, 240),
        tier: evalRes.tier,
        maxTier: evalRes.maxTier,
        progressPct: Math.min(100, Math.max(0, Math.round(evalRes.progressPct))),
        updatedAt: now,
      };
      if (evalRes.tier !== 'Locked' && badge.tier === 'Locked') {
        updatePayload.unlockedAtLabel = eventDate;
      }
      batch.update(doc(db, 'careers', career.id, 'badges', badge.id), updatePayload);

      const tierDiff = compareBadgeTier(evalRes.tier, badge.tier);
      if (tierDiff > 0) {
        const histId = generateSafeId('ph');
        const eventType = badge.tier === 'Locked' ? 'badge_unlock' : 'badge_upgrade';
        const histRecord: ProgressionHistoryRecord = {
          id: histId,
          careerId: career.id,
          ownerId: uid,
          eventDate,
          eventType,
          title: `${def.name} ${badge.tier === 'Locked' ? 'Unlocked' : 'Upgraded'}`.slice(0, 100),
          previousValue: badge.tier,
          newValue: evalRes.tier,
          source: sourceLabel.slice(0, 120),
          badgeKey: def.key,
          ...(gameId ? { gameId } : {}),
          ...(trainingSessionId ? { trainingSessionId } : {}),
          createdAt: now,
        };
        batch.set(doc(db, 'careers', career.id, 'progressionHistory', histId), histRecord);
      }
    }
  }

  // Evaluate objectives (only update non-completed docs per terminal rule)
  const objResults = evaluateObjectivesProgress({
    existingObjectives: developmentObjectives,
    games,
    attributes,
    trainingSessions,
    overallRating,
  });

  const existingObjMap = new Map(developmentObjectives.map((o) => [o.key, o]));
  let additionalObjectiveXp = 0;
  let additionalObjectivePoints = 0;

  for (const res of objResults) {
    const existing = existingObjMap.get(res.key);
    if (!existing || existing.completed) continue;

    if (res.newlyCompleted) {
      additionalObjectiveXp += res.xpReward;
      additionalObjectivePoints += res.pointsReward;

      batch.update(doc(db, 'careers', career.id, 'developmentObjectives', existing.id), {
        currentValue: res.currentValue,
        completed: true,
        completedAtLabel: eventDate,
        updatedAt: now,
      });

      const txId = generateSafeId('xpt');
      const objTx: XpTransactionRecord = {
        id: txId,
        careerId: career.id,
        ownerId: uid,
        type: 'objective_award',
        amount: res.xpReward,
        source: `Objective · ${res.title}`.slice(0, 80),
        notes: `Awarded +${res.xpReward} XP and +${res.pointsReward} progression points`,
        createdAt: now,
      };
      batch.set(doc(db, 'careers', career.id, 'xpTransactions', txId), objTx);

      const histId = generateSafeId('ph');
      const objHist: ProgressionHistoryRecord = {
        id: histId,
        careerId: career.id,
        ownerId: uid,
        eventDate,
        eventType: 'objective_completed',
        title: `Objective Completed: ${res.title}`.slice(0, 100),
        previousValue: 'In Progress',
        newValue: `+${res.xpReward} XP · +${res.pointsReward} PTS`,
        source: sourceLabel.slice(0, 120),
        createdAt: now,
      };
      batch.set(doc(db, 'careers', career.id, 'progressionHistory', histId), objHist);
    } else if (res.currentValue !== existing.currentValue) {
      batch.update(doc(db, 'careers', career.id, 'developmentObjectives', existing.id), {
        currentValue: res.currentValue,
        completed: false,
        updatedAt: now,
      });
    }
  }

  return { additionalObjectiveXp, additionalObjectivePoints };
}

async function applyCareerAggregateRecompute(
  uid: string,
  workspace: CareerWorkspaceData,
  allGamesAfterChange: GameRecord[],
  batch: BatchQueue,
  now: unknown,
  eventContext: { eventDate: string; sourceLabel: string; gameId?: string },
) {
  const { career, seasons, teams, achievements, attributes, badges, trainingSessions, developmentObjectives } =
    workspace;

  const careerStats = computeAggregateStats(allGamesAfterChange);
  const recomputedOvr = calculateOverallRating(
    attributes,
    career.playerSummary.position,
    career.playerSummary.archetype,
  );
  const recomputedPotOvr = calculatePotentialOverallRating(
    attributes,
    career.playerSummary.position,
    career.playerSummary.archetype,
  );

  const { additionalObjectiveXp, additionalObjectivePoints } = appendBadgesAndObjectivesSync({
    uid,
    career,
    attributes,
    badges,
    games: allGamesAfterChange,
    trainingSessions,
    developmentObjectives,
    overallRating: recomputedOvr,
    eventDate: eventContext.eventDate,
    sourceLabel: eventContext.sourceLabel,
    gameId: eventContext.gameId,
    batch,
    now,
  });

  const totalGameXp = allGamesAfterChange.reduce((sum, g) => sum + (g.xpEarned || 0), 0);
  const totalTrainingXp = trainingSessions.reduce((sum, s) => sum + (s.xpReward || 0), 0);
  const completedObjXp =
    developmentObjectives
      .filter((o) => o.completed)
      .reduce((sum, o) => sum + (o.xpReward || 0), 0) + additionalObjectiveXp;

  const totalTrainingPts = trainingSessions.reduce((sum, s) => sum + (s.pointsGain || 0), 0);
  const completedObjPts =
    developmentObjectives
      .filter((o) => o.completed)
      .reduce((sum, o) => sum + (o.pointsReward || 0), 0) + additionalObjectivePoints;

  const totalXp = XP_CONFIG.initialCareerBonus + totalGameXp + totalTrainingXp + completedObjXp;
  const prog = calculateLevelAndPoints(
    totalXp,
    totalTrainingPts + completedObjPts,
    career.progressionPointsSpent ?? 0,
  );

  if (prog.progressionLevel > career.progressionLevel) {
    const histId = generateSafeId('ph');
    const levelHist: ProgressionHistoryRecord = {
      id: histId,
      careerId: career.id,
      ownerId: uid,
      eventDate: eventContext.eventDate,
      eventType: 'level_up',
      title: `Reached Progression Level ${prog.progressionLevel}`,
      previousValue: `LVL ${career.progressionLevel}`,
      newValue: `LVL ${prog.progressionLevel}`,
      source: eventContext.sourceLabel.slice(0, 120),
      ...(eventContext.gameId ? { gameId: eventContext.gameId } : {}),
      createdAt: now,
    };
    batch.set(doc(db, 'careers', career.id, 'progressionHistory', histId), levelHist);
  }

  batch.update(doc(db, 'careers', career.id), {
    overallRating: recomputedOvr,
    highestOvr: Math.max(career.highestOvr ?? recomputedOvr, recomputedOvr),
    potentialOvr: Math.max(recomputedOvr, recomputedPotOvr),
    xpBalance: Math.min(100000000, prog.xpBalance),
    progressionLevel: Math.min(99, Math.max(1, prog.progressionLevel)),
    progressionXpIntoLevel: Math.max(0, prog.progressionXpIntoLevel),
    progressionXpForNextLevel: Math.max(100, prog.progressionXpForNextLevel),
    progressionPoints: Math.min(100000, prog.availableProgressionPoints),
    progressionPointsSpent: Math.min(100000, prog.progressionPointsSpent),
    careerStatsSummary: careerStats.careerStatsSummary,
    lastProgressionAt: eventContext.eventDate.slice(0, 40),
    updatedAt: now,
  });

  for (const season of seasons) {
    const seasonGames = allGamesAfterChange.filter((g) => g.seasonId === season.id);
    const seasonAgg = computeAggregateStats(seasonGames);
    batch.update(doc(db, 'careers', career.id, 'seasons', season.id), {
      isCurrent: season.isCurrent,
      gamesPlayed: seasonAgg.gamesPlayed,
      gamesStarted: seasonAgg.gamesStarted,
      wins: seasonAgg.wins,
      losses: seasonAgg.losses,
      ppg: seasonAgg.ppg,
      rpg: seasonAgg.rpg,
      apg: seasonAgg.apg,
      spg: seasonAgg.spg,
      bpg: seasonAgg.bpg,
      fgPct: seasonAgg.fgPct,
      threePct: seasonAgg.threePct,
      ftPct: seasonAgg.ftPct,
      updatedAt: now,
    });
  }

  for (const team of teams) {
    const teamGames = allGamesAfterChange.filter(
      (g) => g.teamId === team.id || (!g.teamId && g.teamName === team.name),
    );
    const teamWins = teamGames.filter((g) => g.result === 'W').length;
    const teamLosses = teamGames.filter((g) => g.result === 'L').length;
    batch.update(doc(db, 'careers', career.id, 'teams', team.id), {
      wins: teamWins,
      losses: teamLosses,
      isCurrent: team.isCurrent,
      updatedAt: now,
    });
  }

  const existingStatsSnap = await getDocs(
    query(collection(db, 'careers', career.id, 'statistics'), where('ownerId', '==', uid), limit(30)),
  );
  const existingStatIds = new Set(existingStatsSnap.docs.map((d) => d.id));

  const upsertStatDoc = (
    statId: string,
    scope: string,
    agg: ReturnType<typeof computeAggregateStats>,
    seasonId?: string,
  ) => {
    const ref = doc(db, 'careers', career.id, 'statistics', statId);
    if (existingStatIds.has(statId)) {
      batch.update(ref, {
        gamesPlayed: agg.gamesPlayed,
        gamesStarted: agg.gamesStarted,
        wins: agg.wins,
        losses: agg.losses,
        winPct: agg.winPct,
        ppg: agg.ppg,
        rpg: agg.rpg,
        apg: agg.apg,
        spg: agg.spg,
        bpg: agg.bpg,
        fgPct: agg.fgPct,
        threePct: agg.threePct,
        ftPct: agg.ftPct,
        avgEfficiency: agg.avgEfficiency,
        totals: agg.totals,
        updatedAt: now,
      });
    } else {
      const newDoc: StatisticRecord = {
        id: statId,
        careerId: career.id,
        ownerId: uid,
        scope,
        ...(seasonId ? { seasonId } : {}),
        gamesPlayed: agg.gamesPlayed,
        gamesStarted: agg.gamesStarted,
        wins: agg.wins,
        losses: agg.losses,
        winPct: agg.winPct,
        ppg: agg.ppg,
        rpg: agg.rpg,
        apg: agg.apg,
        spg: agg.spg,
        bpg: agg.bpg,
        fgPct: agg.fgPct,
        threePct: agg.threePct,
        ftPct: agg.ftPct,
        avgEfficiency: agg.avgEfficiency,
        totals: agg.totals,
        createdAt: now,
        updatedAt: now,
      };
      batch.set(ref, newDoc);
    }
  };

  upsertStatDoc('stat_career', 'career', careerStats);
  for (const season of seasons) {
    const seasonGames = allGamesAfterChange.filter((g) => g.seasonId === season.id);
    const seasonAgg = computeAggregateStats(seasonGames);
    upsertStatDoc(`stat_${season.id}`, 'season', seasonAgg, season.id);
  }

  const ascendingGames = sortGamesAscending(allGamesAfterChange);
  const existingAchMap = new Map(achievements.map((a) => [a.id, a]));

  for (const rule of MILESTONE_RULES) {
    const qualifyingGame = ascendingGames.find((g) => rule.matches(g));
    const existingAch = existingAchMap.get(rule.id);

    if (qualifyingGame && !existingAch) {
      const achPayload: AchievementRecord = {
        id: rule.id,
        careerId: career.id,
        ownerId: uid,
        gameId: qualifyingGame.id,
        title: rule.title,
        description: rule.description(qualifyingGame).slice(0, 200),
        stage: career.currentStage,
        unlockedAtLabel: (qualifyingGame.gameDate || 'Game Log').slice(0, 40),
        createdAt: now,
      };
      batch.set(doc(db, 'careers', career.id, 'achievements', rule.id), achPayload);
    } else if (!qualifyingGame && existingAch) {
      batch.delete(doc(db, 'careers', career.id, 'achievements', rule.id));
    }
  }
}

export async function createGameEntry(
  uid: string,
  workspace: CareerWorkspaceData,
  input: GameEntryInput,
  preallocatedGameId: string,
): Promise<GameRecord> {
  const validationErrors = validateGameEntry(input);
  const firstErr = Object.values(validationErrors)[0];
  if (firstErr) {
    throw new Error(firstErr);
  }

  const existingDoc = await getDoc(
    doc(db, 'careers', workspace.career.id, 'games', preallocatedGameId),
  );
  if (existingDoc.exists()) {
    return existingDoc.data() as GameRecord;
  }

  const now = serverTimestamp();
  const { payload: newGame } = buildGameRecordPayload(
    preallocatedGameId,
    uid,
    workspace.career,
    input,
    workspace.games,
    now,
  );

  const txId = generateSafeId('xpt');
  const xpTx: XpTransactionRecord = {
    id: txId,
    careerId: workspace.career.id,
    ownerId: uid,
    gameId: newGame.id,
    type: 'game_award',
    amount: newGame.xpEarned,
    source: `Game vs ${newGame.opponent}`.slice(0, 80),
    notes: `${newGame.result} ${newGame.teamScore}-${newGame.opponentScore} · ${newGame.points} PTS / ${newGame.rebounds} REB / ${newGame.assists} AST`.slice(0, 200),
    createdAt: now,
  };

  const batch = new BatchQueue();
  batch.set(doc(db, 'careers', workspace.career.id, 'games', newGame.id), newGame);
  batch.set(doc(db, 'careers', workspace.career.id, 'xpTransactions', txId), xpTx);

  const allGamesAfter = [newGame, ...workspace.games];
  await applyCareerAggregateRecompute(
    uid,
    workspace,
    allGamesAfter,
    batch,
    now,
    {
      eventDate: newGame.gameDate || getTodayDateString(),
      sourceLabel: `Game vs ${newGame.opponent}`,
      gameId: newGame.id,
    },
  );

  try {
    await batch.commitChunked(5);
    return newGame;
  } catch (error) {
    handleBatchError(error, OperationType.WRITE, `careers/${workspace.career.id}/games/${newGame.id}`);
  }
}

export async function updateGameEntry(
  uid: string,
  workspace: CareerWorkspaceData,
  existingGame: GameRecord,
  input: GameEntryInput,
): Promise<GameRecord> {
  const validationErrors = validateGameEntry(input);
  const firstErr = Object.values(validationErrors)[0];
  if (firstErr) {
    throw new Error(firstErr);
  }

  const now = serverTimestamp();
  const otherGames = workspace.games.filter((g) => g.id !== existingGame.id);
  const { payload: recomputed } = buildGameRecordPayload(
    existingGame.id,
    uid,
    workspace.career,
    input,
    otherGames,
    now,
  );

  const updateFields: Record<string, unknown> = {
    seasonId: recomputed.seasonId,
    seasonLabel: recomputed.seasonLabel,
    teamId: recomputed.teamId,
    teamName: recomputed.teamName,
    competition: recomputed.competition,
    gameDate: recomputed.gameDate,
    homeAway: recomputed.homeAway,
    started: recomputed.started,
    opponent: recomputed.opponent,
    result: recomputed.result,
    teamScore: recomputed.teamScore,
    opponentScore: recomputed.opponentScore,
    minutes: recomputed.minutes,
    points: recomputed.points,
    offRebounds: recomputed.offRebounds,
    defRebounds: recomputed.defRebounds,
    rebounds: recomputed.rebounds,
    assists: recomputed.assists,
    steals: recomputed.steals,
    blocks: recomputed.blocks,
    turnovers: recomputed.turnovers,
    fouls: recomputed.fouls,
    fgm: recomputed.fgm,
    fga: recomputed.fga,
    tpm: recomputed.tpm,
    tpa: recomputed.tpa,
    ftm: recomputed.ftm,
    fta: recomputed.fta,
    fgPct: recomputed.fgPct,
    threePct: recomputed.threePct,
    ftPct: recomputed.ftPct,
    pointsPerMinute: recomputed.pointsPerMinute,
    efficiency: recomputed.efficiency,
    doubleDouble: recomputed.doubleDouble,
    tripleDouble: recomputed.tripleDouble,
    xpEarned: recomputed.xpEarned,
    xpBreakdown: recomputed.xpBreakdown,
    playedAt: recomputed.playedAt,
    updatedAt: now,
  };
  updateFields.notes = recomputed.notes || '';

  const batch = new BatchQueue();
  batch.update(doc(db, 'careers', workspace.career.id, 'games', existingGame.id), updateFields);

  const xpDelta = recomputed.xpEarned - existingGame.xpEarned;
  if (xpDelta !== 0) {
    const txId = generateSafeId('xpt');
    const adjTx: XpTransactionRecord = {
      id: txId,
      careerId: workspace.career.id,
      ownerId: uid,
      gameId: existingGame.id,
      type: 'game_edit_adjustment',
      amount: xpDelta,
      source: `Edit Adjustment · vs ${recomputed.opponent}`.slice(0, 80),
      notes: `Adjusted XP from ${existingGame.xpEarned} to ${recomputed.xpEarned}`.slice(0, 200),
      createdAt: now,
    };
    batch.set(doc(db, 'careers', workspace.career.id, 'xpTransactions', txId), adjTx);
  }

  const allGamesAfter = [recomputed, ...otherGames];
  await applyCareerAggregateRecompute(
    uid,
    workspace,
    allGamesAfter,
    batch,
    now,
    {
      eventDate: recomputed.gameDate || getTodayDateString(),
      sourceLabel: `Edited Game vs ${recomputed.opponent}`,
      gameId: existingGame.id,
    },
  );

  try {
    await batch.commitChunked(5);
    return recomputed;
  } catch (error) {
    handleBatchError(error, OperationType.UPDATE, `careers/${workspace.career.id}/games/${existingGame.id}`);
  }
}

export async function deleteGameEntry(
  uid: string,
  workspace: CareerWorkspaceData,
  targetGame: GameRecord,
): Promise<void> {
  const now = serverTimestamp();
  const batch = new BatchQueue();

  batch.delete(doc(db, 'careers', workspace.career.id, 'games', targetGame.id));

  if (targetGame.xpEarned !== 0) {
    const txId = generateSafeId('xpt');
    const revTx: XpTransactionRecord = {
      id: txId,
      careerId: workspace.career.id,
      ownerId: uid,
      gameId: targetGame.id,
      type: 'game_delete_reversal',
      amount: -targetGame.xpEarned,
      source: `Deleted Game · vs ${targetGame.opponent}`.slice(0, 80),
      notes: `Reversed ${targetGame.xpEarned} XP after removing game log`.slice(0, 200),
      createdAt: now,
    };
    batch.set(doc(db, 'careers', workspace.career.id, 'xpTransactions', txId), revTx);
  }

  const remainingGames = workspace.games.filter((g) => g.id !== targetGame.id);
  await applyCareerAggregateRecompute(
    uid,
    workspace,
    remainingGames,
    batch,
    now,
    {
      eventDate: getTodayDateString(),
      sourceLabel: `Removed Game vs ${targetGame.opponent}`,
      gameId: targetGame.id,
    },
  );

  try {
    await batch.commitChunked(5);
  } catch (error) {
    handleBatchError(error, OperationType.DELETE, `careers/${workspace.career.id}/games/${targetGame.id}`);
  }
}

export async function upgradePlayerAttribute(
  uid: string,
  workspace: CareerWorkspaceData,
  attributeKey: AttributeKey,
): Promise<{ newValue: number; newOvr: number; cost: number }> {
  const { career, attributes, games, trainingSessions, developmentObjectives, badges } = workspace;
  const targetAttr = attributes.find((a) => a.key === attributeKey);
  if (!targetAttr) {
    throw new Error('Attribute record not found.');
  }

  const bounds = validateAttributeBounds(targetAttr, targetAttr.currentValue + 1);
  if (!bounds.valid) {
    throw new Error(bounds.reason || 'Attribute ceiling reached.');
  }

  const bonusPts =
    trainingSessions.reduce((sum, s) => sum + (s.pointsGain || 0), 0) +
    developmentObjectives.filter((o) => o.completed).reduce((sum, o) => sum + (o.pointsReward || 0), 0);
  const currentProg = calculateLevelAndPoints(
    career.xpBalance,
    bonusPts,
    career.progressionPointsSpent ?? 0,
  );

  const serverRes = await validateAttributeUpgradeOnServer({
    position: career.playerSummary.position,
    archetypeName: career.playerSummary.archetype,
    attributeKey,
    developmentProfile: career.developmentProfile || 'normal_developer',
    developmentStage: career.developmentStage || 'Prospect',
    availablePoints: currentProg.availableProgressionPoints,
    attributes,
  });

  const now = serverTimestamp();
  const todayDate = getTodayDateString();
  const batch = new BatchQueue();

  const updatedHistory = appendAttributeHistory(targetAttr.history, {
    date: todayDate,
    value: serverRes.newValue,
    delta: 1,
    source: `Point Allocation (-${serverRes.cost} pts)`,
  });

  batch.update(doc(db, 'careers', career.id, 'attributes', targetAttr.id), {
    currentValue: serverRes.newValue,
    lastUpdatedDate: todayDate,
    history: updatedHistory,
    updatedAt: now,
  });

  const updatedAttributes = attributes.map((a) =>
    a.id === targetAttr.id ? { ...a, currentValue: serverRes.newValue } : a,
  );

  const attrHistId = generateSafeId('ph');
  const attrHist: ProgressionHistoryRecord = {
    id: attrHistId,
    careerId: career.id,
    ownerId: uid,
    eventDate: todayDate,
    eventType: 'attribute_upgrade',
    title: `${targetAttr.label} Upgraded`.slice(0, 100),
    previousValue: `${targetAttr.currentValue}`,
    newValue: `${serverRes.newValue}`,
    source: `Progression Points (-${serverRes.cost} PTS)`,
    attributeKey,
    createdAt: now,
  };
  batch.set(doc(db, 'careers', career.id, 'progressionHistory', attrHistId), attrHist);

  if (serverRes.newOvr !== career.overallRating) {
    const ovrHistId = generateSafeId('ph');
    const ovrHist: ProgressionHistoryRecord = {
      id: ovrHistId,
      careerId: career.id,
      ownerId: uid,
      eventDate: todayDate,
      eventType: 'ovr_change',
      title: `Overall Rating Increased to ${serverRes.newOvr}`,
      previousValue: `${career.overallRating} OVR`,
      newValue: `${serverRes.newOvr} OVR`,
      source: `${targetAttr.label} upgrade`,
      attributeKey,
      createdAt: now,
    };
    batch.set(doc(db, 'careers', career.id, 'progressionHistory', ovrHistId), ovrHist);
  }

  const { additionalObjectiveXp, additionalObjectivePoints } = appendBadgesAndObjectivesSync({
    uid,
    career,
    attributes: updatedAttributes,
    badges,
    games,
    trainingSessions,
    developmentObjectives,
    overallRating: serverRes.newOvr,
    eventDate: todayDate,
    sourceLabel: `${targetAttr.label} Upgrade`,
    batch,
    now,
  });

  const nextSpent = currentProg.progressionPointsSpent + serverRes.cost;
  const finalProg = calculateLevelAndPoints(
    career.xpBalance + additionalObjectiveXp,
    bonusPts + additionalObjectivePoints,
    nextSpent,
  );

  batch.update(doc(db, 'careers', career.id), {
    overallRating: serverRes.newOvr,
    previousOvr: career.overallRating,
    highestOvr: Math.max(career.highestOvr ?? career.overallRating, serverRes.newOvr),
    potentialOvr: Math.max(serverRes.newOvr, serverRes.potentialOvr),
    xpBalance: finalProg.xpBalance,
    progressionLevel: finalProg.progressionLevel,
    progressionXpIntoLevel: finalProg.progressionXpIntoLevel,
    progressionXpForNextLevel: finalProg.progressionXpForNextLevel,
    progressionPoints: finalProg.availableProgressionPoints,
    progressionPointsSpent: nextSpent,
    lastProgressionAt: todayDate,
    updatedAt: now,
  });

  try {
    await batch.commitChunked(5);
    return { newValue: serverRes.newValue, newOvr: serverRes.newOvr, cost: serverRes.cost };
  } catch (error) {
    handleBatchError(error, OperationType.UPDATE, `careers/${career.id}/attributes/${targetAttr.id}`);
  }
}

export async function completePlayerTraining(
  uid: string,
  workspace: CareerWorkspaceData,
  drillKey: string,
): Promise<TrainingSessionRecord> {
  const drill = getTrainingDrillByKey(drillKey);
  if (!drill) {
    throw new Error('Selected training drill was not found.');
  }

  const { career, attributes, trainingSessions, games, developmentObjectives, badges } = workspace;
  const targetAttr = attributes.find((a) => a.key === drill.targetAttributeKey);

  const serverRes = await validateTrainingSessionOnServer({
    drillKey,
    position: career.playerSummary.position,
    archetypeName: career.playerSummary.archetype,
    developmentProfile: career.developmentProfile || 'normal_developer',
    developmentStage: career.developmentStage || 'Prospect',
    age: career.age ?? 18,
    customDevRate: career.customDevRate ?? 1.0,
    attributes,
    recentSessions: trainingSessions,
  });

  const now = serverTimestamp();
  const sessionId = generateSafeId('tsn');
  const sessionDoc: TrainingSessionRecord = {
    id: sessionId,
    careerId: career.id,
    ownerId: uid,
    drillKey: drill.drillKey,
    sessionName: drill.sessionName.slice(0, 80),
    category: drill.category,
    targetAttributeKey: drill.targetAttributeKey,
    targetAttributeLabel: drill.targetAttributeLabel,
    difficulty: drill.difficulty,
    durationMinutes: drill.durationMinutes,
    xpReward: serverRes.xpReward,
    attributeGain: serverRes.attributeGain,
    pointsGain: serverRes.pointsGain,
    status: 'completed',
    completedDate: serverRes.completedDate,
    completedAtMs: serverRes.completedAtMs,
    createdAt: now,
  };

  const txId = generateSafeId('xpt');
  const xpTx: XpTransactionRecord = {
    id: txId,
    careerId: career.id,
    ownerId: uid,
    trainingSessionId: sessionId,
    type: 'training_award',
    amount: serverRes.xpReward,
    source: `Training · ${drill.sessionName}`.slice(0, 80),
    notes: `+${serverRes.xpReward} XP · ${drill.targetAttributeLabel} +${serverRes.attributeGain}`.slice(0, 200),
    createdAt: now,
  };

  const batch = new BatchQueue();
  batch.set(doc(db, 'careers', career.id, 'trainingSessions', sessionId), sessionDoc);
  batch.set(doc(db, 'careers', career.id, 'xpTransactions', txId), xpTx);

  let updatedAttributes = attributes;
  if (targetAttr && serverRes.attributeGain > 0) {
    const newVal = clampAttributeRating(serverRes.newAttributeValue);
    const updatedHist = appendAttributeHistory(targetAttr.history, {
      date: serverRes.completedDate,
      value: newVal,
      delta: serverRes.attributeGain,
      source: drill.sessionName.slice(0, 80),
    });
    batch.update(doc(db, 'careers', career.id, 'attributes', targetAttr.id), {
      currentValue: newVal,
      lastUpdatedDate: serverRes.completedDate,
      history: updatedHist,
      updatedAt: now,
    });
    updatedAttributes = attributes.map((a) =>
      a.id === targetAttr.id ? { ...a, currentValue: newVal } : a,
    );

    const attrHistId = generateSafeId('ph');
    const attrHist: ProgressionHistoryRecord = {
      id: attrHistId,
      careerId: career.id,
      ownerId: uid,
      eventDate: serverRes.completedDate,
      eventType: 'attribute_upgrade',
      title: `${targetAttr.label} Improved via Training`.slice(0, 100),
      previousValue: `${targetAttr.currentValue}`,
      newValue: `${newVal}`,
      source: drill.sessionName.slice(0, 120),
      trainingSessionId: sessionId,
      attributeKey: targetAttr.key,
      createdAt: now,
    };
    batch.set(doc(db, 'careers', career.id, 'progressionHistory', attrHistId), attrHist);
  }

  const trHistId = generateSafeId('ph');
  const trHist: ProgressionHistoryRecord = {
    id: trHistId,
    careerId: career.id,
    ownerId: uid,
    eventDate: serverRes.completedDate,
    eventType: 'training_completed',
    title: drill.sessionName.slice(0, 100),
    previousValue: drill.category,
    newValue: `+${serverRes.xpReward} XP${serverRes.attributeGain > 0 ? ` · +${serverRes.attributeGain} ${drill.targetAttributeLabel}` : ''}`.slice(0, 60),
    source: `${drill.difficulty} Drill (${drill.durationMinutes} min)`,
    trainingSessionId: sessionId,
    attributeKey: drill.targetAttributeKey,
    createdAt: now,
  };
  batch.set(doc(db, 'careers', career.id, 'progressionHistory', trHistId), trHist);

  if (serverRes.newOvr !== career.overallRating) {
    const ovrHistId = generateSafeId('ph');
    const ovrHist: ProgressionHistoryRecord = {
      id: ovrHistId,
      careerId: career.id,
      ownerId: uid,
      eventDate: serverRes.completedDate,
      eventType: 'ovr_change',
      title: `Overall Rating Increased to ${serverRes.newOvr}`,
      previousValue: `${career.overallRating} OVR`,
      newValue: `${serverRes.newOvr} OVR`,
      source: drill.sessionName.slice(0, 120),
      trainingSessionId: sessionId,
      createdAt: now,
    };
    batch.set(doc(db, 'careers', career.id, 'progressionHistory', ovrHistId), ovrHist);
  }

  const updatedSessions = [sessionDoc, ...trainingSessions];
  const { additionalObjectiveXp, additionalObjectivePoints } = appendBadgesAndObjectivesSync({
    uid,
    career,
    attributes: updatedAttributes,
    badges,
    games,
    trainingSessions: updatedSessions,
    developmentObjectives,
    overallRating: serverRes.newOvr,
    eventDate: serverRes.completedDate,
    sourceLabel: drill.sessionName,
    trainingSessionId: sessionId,
    batch,
    now,
  });

  const totalBonusPts =
    updatedSessions.reduce((sum, s) => sum + (s.pointsGain || 0), 0) +
    developmentObjectives.filter((o) => o.completed).reduce((sum, o) => sum + (o.pointsReward || 0), 0) +
    additionalObjectivePoints;
  const totalXp = career.xpBalance + serverRes.xpReward + additionalObjectiveXp;
  const prog = calculateLevelAndPoints(totalXp, totalBonusPts, career.progressionPointsSpent ?? 0);

  if (prog.progressionLevel > career.progressionLevel) {
    const lvlHistId = generateSafeId('ph');
    const lvlHist: ProgressionHistoryRecord = {
      id: lvlHistId,
      careerId: career.id,
      ownerId: uid,
      eventDate: serverRes.completedDate,
      eventType: 'level_up',
      title: `Reached Progression Level ${prog.progressionLevel}`,
      previousValue: `LVL ${career.progressionLevel}`,
      newValue: `LVL ${prog.progressionLevel}`,
      source: drill.sessionName.slice(0, 120),
      trainingSessionId: sessionId,
      createdAt: now,
    };
    batch.set(doc(db, 'careers', career.id, 'progressionHistory', lvlHistId), lvlHist);
  }

  batch.update(doc(db, 'careers', career.id), {
    overallRating: serverRes.newOvr,
    previousOvr: career.overallRating,
    highestOvr: Math.max(career.highestOvr ?? career.overallRating, serverRes.newOvr),
    potentialOvr: Math.max(serverRes.newOvr, serverRes.potentialOvr),
    xpBalance: prog.xpBalance,
    progressionLevel: prog.progressionLevel,
    progressionXpIntoLevel: prog.progressionXpIntoLevel,
    progressionXpForNextLevel: prog.progressionXpForNextLevel,
    progressionPoints: prog.availableProgressionPoints,
    progressionPointsSpent: prog.progressionPointsSpent,
    lastProgressionAt: serverRes.completedDate,
    updatedAt: now,
  });

  try {
    await batch.commitChunked(5);
    return sessionDoc;
  } catch (error) {
    handleBatchError(error, OperationType.WRITE, `careers/${career.id}/trainingSessions/${sessionId}`);
  }
}

export async function updatePlayerDevelopmentProfile(
  uid: string,
  workspace: CareerWorkspaceData,
  updates: {
    developmentProfile: DevelopmentProfile;
    customDevRate: number;
    age: number;
  },
): Promise<void> {
  const { career, attributes, player } = workspace;
  const serverRes = await validateDevelopmentProfileOnServer({
    developmentProfile: updates.developmentProfile,
    customDevRate: updates.customDevRate,
    age: updates.age,
    careerStage: career.currentStage,
  });

  const now = serverTimestamp();
  const todayDate = getTodayDateString();
  const batch = new BatchQueue();

  const existingValues: Record<string, number> = {};
  for (const attr of attributes) {
    existingValues[attr.key] = attr.currentValue;
  }

  const targetSeeds = buildAttributeSeedMap({
    position: career.playerSummary.position,
    archetypeName: career.playerSummary.archetype,
    startingStage: player?.startingStage || career.currentStage,
    developmentProfile: serverRes.developmentProfile,
    existingValues,
  });
  const seedByKey = new Map(targetSeeds.map((s) => [s.key as string, s]));

  const updatedAttributes: AttributeRecord[] = attributes.map((attr) => {
    const seed = seedByKey.get(attr.key);
    if (!seed) return attr;
    const nextPot = Math.min(attr.maxCap, Math.max(attr.currentValue, seed.potentialValue));
    if (nextPot !== attr.potentialValue) {
      batch.update(doc(db, 'careers', career.id, 'attributes', attr.id), {
        potentialValue: nextPot,
        updatedAt: now,
      });
    }
    return { ...attr, potentialValue: nextPot };
  });

  const nextPotOvr = calculatePotentialOverallRating(
    updatedAttributes,
    career.playerSummary.position,
    career.playerSummary.archetype,
  );
  const prevPotOvr = career.potentialOvr ?? nextPotOvr;

  batch.update(doc(db, 'careers', career.id), {
    developmentProfile: serverRes.developmentProfile,
    customDevRate: serverRes.customDevRate,
    age: serverRes.age,
    developmentStage: serverRes.developmentStage,
    potentialOvr: Math.max(career.overallRating, nextPotOvr),
    lastProgressionAt: todayDate,
    updatedAt: now,
  });

  const profileCfg = DEVELOPMENT_PROFILES[serverRes.developmentProfile];
  if (
    serverRes.developmentProfile !== career.developmentProfile ||
    nextPotOvr !== prevPotOvr
  ) {
    const histId = generateSafeId('ph');
    const potHist: ProgressionHistoryRecord = {
      id: histId,
      careerId: career.id,
      ownerId: uid,
      eventDate: todayDate,
      eventType: 'potential_change',
      title: `Development Profile: ${profileCfg.label}`.slice(0, 100),
      previousValue: `${prevPotOvr} POT`,
      newValue: `${Math.max(career.overallRating, nextPotOvr)} POT`,
      source: `Age ${serverRes.age} · ${serverRes.developmentStage}`,
      createdAt: now,
    };
    batch.set(doc(db, 'careers', career.id, 'progressionHistory', histId), potHist);
  }

  try {
    await batch.commitChunked(5);
  } catch (error) {
    handleBatchError(error, OperationType.UPDATE, `careers/${career.id}`);
  }
}

export async function renameCareer(careerId: string, name: string): Promise<void> {
  const cleanName = name.trim().slice(0, 80);
  if (!cleanName) {
    throw new Error('Career name cannot be empty.');
  }
  const path = `careers/${careerId}`;
  try {
    await updateDoc(doc(db, 'careers', careerId), {
      name: cleanName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setCareerArchived(careerId: string, archived: boolean): Promise<void> {
  const path = `careers/${careerId}`;
  try {
    await updateDoc(doc(db, 'careers', careerId), {
      archived,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePlayerBio(
  careerId: string,
  player: PlayerRecord,
  updates: Partial<
    Pick<
      PlayerRecord,
      | 'firstName'
      | 'lastName'
      | 'jerseyNumber'
      | 'position'
      | 'secondaryPosition'
      | 'height'
      | 'weight'
      | 'wingspan'
      | 'dominantHand'
      | 'country'
      | 'dateOfBirth'
      | 'highSchool'
      | 'archetype'
      | 'portraitUrl'
    >
  >,
  workspaceContext?: CareerWorkspaceData | null,
): Promise<void> {
  const firstName = (updates.firstName ?? player.firstName).trim().slice(0, 40);
  const lastName = (updates.lastName ?? player.lastName).trim().slice(0, 40);
  const country = (updates.country ?? player.country).trim().slice(0, 64);
  const dateOfBirth = (updates.dateOfBirth ?? player.dateOfBirth).trim().slice(0, 20);
  const highSchool = (updates.highSchool ?? player.highSchool).trim().slice(0, 80);
  const archetype = (updates.archetype ?? player.archetype).trim().slice(0, 60);
  const jerseyNumber = Number(updates.jerseyNumber ?? player.jerseyNumber);
  const weight = Number(updates.weight ?? player.weight);
  const position = updates.position ?? player.position;
  const secondaryPosition = updates.secondaryPosition ?? player.secondaryPosition;

  if (!firstName || !lastName) {
    throw new Error('First and last name are required.');
  }
  if (!Number.isInteger(jerseyNumber) || jerseyNumber < 0 || jerseyNumber > 99) {
    throw new Error('Jersey number must be a whole number between 0 and 99.');
  }
  if (!Number.isInteger(weight) || weight < 120 || weight > 400) {
    throw new Error('Weight must be a whole number between 120 and 400 lbs.');
  }
  if (secondaryPosition === position) {
    throw new Error('Secondary position must differ from primary position.');
  }
  if (country.length < 2) {
    throw new Error('Country must be at least 2 characters.');
  }
  if (dateOfBirth.length < 4) {
    throw new Error('Provide a valid date of birth.');
  }
  if (highSchool.length < 2) {
    throw new Error('High school name must be at least 2 characters.');
  }
  if (archetype.length < 2) {
    throw new Error('Select a valid player archetype.');
  }

  const merged: PlayerRecord = {
    ...player,
    ...updates,
    firstName,
    lastName,
    country,
    dateOfBirth,
    highSchool,
    archetype,
    jerseyNumber,
    weight,
    position,
    secondaryPosition,
  };

  const now = serverTimestamp();
  const batch = new BatchQueue();

  const playerPayload: Record<string, unknown> = {
    firstName: merged.firstName,
    lastName: merged.lastName,
    jerseyNumber: merged.jerseyNumber,
    position: merged.position,
    secondaryPosition: merged.secondaryPosition,
    height: merged.height,
    weight: merged.weight,
    wingspan: merged.wingspan,
    dominantHand: merged.dominantHand,
    country: merged.country,
    dateOfBirth: merged.dateOfBirth,
    highSchool: merged.highSchool,
    archetype: merged.archetype,
    updatedAt: now,
  };

  const summaryPayload: Record<string, unknown> = {
    firstName: merged.firstName,
    lastName: merged.lastName,
    jerseyNumber: merged.jerseyNumber,
    position: merged.position,
    secondaryPosition: merged.secondaryPosition,
    height: merged.height,
    weight: merged.weight,
    wingspan: merged.wingspan,
    dominantHand: merged.dominantHand,
    archetype: merged.archetype,
  };

  if (merged.portraitUrl) {
    playerPayload.portraitUrl = merged.portraitUrl.slice(0, 512);
    summaryPayload.portraitUrl = merged.portraitUrl.slice(0, 512);
  }

  batch.update(doc(db, 'careers', careerId, 'players', player.id), playerPayload);

  const careerUpdate: Record<string, unknown> = {
    playerSummary: summaryPayload,
    updatedAt: now,
  };

  if (workspaceContext && workspaceContext.career.id === careerId) {
    const newOvr = calculateOverallRating(
      workspaceContext.attributes,
      merged.position,
      merged.archetype,
    );
    const newPotOvr = calculatePotentialOverallRating(
      workspaceContext.attributes,
      merged.position,
      merged.archetype,
    );
    const nextAge = computeAgeFromDob(merged.dateOfBirth);
    const nextStage = deriveDevelopmentStage(nextAge, workspaceContext.career.currentStage);

    careerUpdate.overallRating = newOvr;
    careerUpdate.previousOvr = workspaceContext.career.overallRating;
    careerUpdate.highestOvr = Math.max(workspaceContext.career.highestOvr ?? newOvr, newOvr);
    careerUpdate.potentialOvr = Math.max(newOvr, newPotOvr);
    careerUpdate.age = nextAge;
    careerUpdate.developmentStage = nextStage;

    // Sync badge ceilings & tiers if position or archetype changed
    if (merged.position !== player.position || merged.archetype !== player.archetype) {
      for (const badge of workspaceContext.badges) {
        const def = resolveBadgeDefinition(badge);
        if (!def) continue;
        const evalRes = evaluateBadgeProgress({
          definition: def,
          attributes: workspaceContext.attributes,
          games: workspaceContext.games,
          position: merged.position,
          archetypeName: merged.archetype,
        });
        if (
          evalRes.tier !== badge.tier ||
          evalRes.maxTier !== badge.maxTier ||
          evalRes.progressPct !== badge.progressPct
        ) {
          batch.update(doc(db, 'careers', careerId, 'badges', badge.id), {
            tier: evalRes.tier,
            maxTier: evalRes.maxTier,
            progressPct: evalRes.progressPct,
            updatedAt: now,
          });
        }
      }
    }
  }

  batch.update(doc(db, 'careers', careerId), careerUpdate);

  try {
    await batch.commitChunked(5);
  } catch (error) {
    handleBatchError(error, OperationType.UPDATE, `careers/${careerId}/players/${player.id}`);
  }
}

export async function uploadPlayerPortrait(
  uid: string,
  careerId: string,
  player: PlayerRecord,
  file: File,
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please upload a valid image file (PNG, JPG, or WebP).');
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Portrait image must be 2 MB or smaller.');
  }

  const ext = file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'jpg';
  const fileRef = storageRef(storage, `users/${uid}/careers/${careerId}/portrait_${Date.now()}.${ext}`);
  await uploadBytes(fileRef, file, { contentType: file.type });
  const downloadUrl = await getDownloadURL(fileRef);

  await updatePlayerBio(careerId, player, { portraitUrl: downloadUrl });
  return downloadUrl;
}
