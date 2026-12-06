import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref as storageRef, uploadBytes } from 'firebase/storage';
import { db, handleFirestoreError, OperationType, storage } from '../lib/firebase';
import {
  AchievementRecord,
  AttributeRecord,
  BadgeRecord,
  Career,
  CareerEventRecord,
  CareerWorkspaceData,
  CreatePlayerInput,
  GameEntryInput,
  GameRecord,
  PlayerRecord,
  SeasonRecord,
  StatisticRecord,
  TeamRecord,
  XpTransactionRecord,
} from '../types/career';
import {
  generateSafeId,
  STAGE_DEFAULTS,
  STARTER_ATTRIBUTE_SLOTS,
  STARTER_BADGE_SLOTS,
} from '../utils/careerHelpers';
import {
  computeAggregateStats,
  computeGameMetrics,
  getBrokenRecordLabels,
  getTimestampMillis,
  sortGamesAscending,
  sortGamesDescending,
  validateGameEntry,
} from '../utils/statisticsEngine';
import {
  calculateGameXp,
  calculateProgressionFromXp,
  XP_CONFIG,
} from '../utils/xpEngine';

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

  const stageCfg = STAGE_DEFAULTS[input.startingStage];
  const firstName = input.firstName.trim().slice(0, 40);
  const lastName = input.lastName.trim().slice(0, 40);
  const highSchool = input.highSchool.trim().slice(0, 80);
  const country = input.country.trim().slice(0, 64);
  const archetype = input.archetype.trim().slice(0, 60);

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
    overallRating: stageCfg.startingOverall,
    xpBalance: XP_CONFIG.initialCareerBonus,
    progressionLevel: 1,
    progressionXpIntoLevel: XP_CONFIG.initialCareerBonus,
    progressionXpForNextLevel: XP_CONFIG.levelBaseXp,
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

  const batch = writeBatch(db);

  batch.set(doc(db, 'careers', careerId), careerDoc);
  batch.set(doc(db, 'careers', careerId, 'players', playerId), playerDoc);
  batch.set(doc(db, 'careers', careerId, 'teams', teamId), teamDoc);
  batch.set(doc(db, 'careers', careerId, 'seasons', seasonId), seasonDoc);
  batch.set(doc(db, 'careers', careerId, 'careerEvents', eventId), eventDoc);
  batch.set(doc(db, 'careers', careerId, 'achievements', achievementId), achievementDoc);
  batch.set(doc(db, 'careers', careerId, 'xpTransactions', txId), xpTxDoc);

  for (const attr of STARTER_ATTRIBUTE_SLOTS) {
    const attrId = generateSafeId('atr');
    const baseVal = Math.max(40, Math.min(90, stageCfg.startingOverall + attr.offset));
    const attrDoc: AttributeRecord = {
      id: attrId,
      careerId,
      ownerId: uid,
      category: attr.category,
      key: attr.key,
      label: attr.label,
      currentValue: baseVal,
      maxCap: Math.min(99, baseVal + 18),
      createdAt: now,
      updatedAt: now,
    };
    batch.set(doc(db, 'careers', careerId, 'attributes', attrId), attrDoc);
  }

  for (const badge of STARTER_BADGE_SLOTS) {
    const badgeId = generateSafeId('bdg');
    const badgeDoc: BadgeRecord = {
      id: badgeId,
      careerId,
      ownerId: uid,
      name: badge.name,
      category: badge.category,
      tier: 'Locked',
      createdAt: now,
      updatedAt: now,
    };
    batch.set(doc(db, 'careers', careerId, 'badges', badgeId), badgeDoc);
  }

  batch.update(doc(db, 'users', uid), {
    activeCareerId: careerId,
    updatedAt: now,
  });

  try {
    await batch.commit();
    return careerDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `careers/${careerId}`);
  }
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
    ] = await Promise.all([
      getDoc(doc(db, 'careers', careerId, 'players', career.playerId)),
      getDocs(query(collection(db, 'careers', careerId, 'teams'), where('ownerId', '==', uid), limit(20))),
      getDocs(query(collection(db, 'careers', careerId, 'seasons'), where('ownerId', '==', uid), limit(20))),
      getDocs(query(collection(db, 'careers', careerId, 'games'), where('ownerId', '==', uid), limit(200))),
      getDocs(query(collection(db, 'careers', careerId, 'xpTransactions'), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'careers', careerId, 'achievements'), where('ownerId', '==', uid), limit(50))),
      getDocs(query(collection(db, 'careers', careerId, 'careerEvents'), where('ownerId', '==', uid), limit(20))),
      getDocs(query(collection(db, 'careers', careerId, 'attributes'), where('ownerId', '==', uid), limit(25))),
      getDocs(query(collection(db, 'careers', careerId, 'badges'), where('ownerId', '==', uid), limit(25))),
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
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, careerPath);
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

async function applyCareerAggregateRecompute(
  uid: string,
  career: Career,
  allGamesAfterChange: GameRecord[],
  seasons: SeasonRecord[],
  teams: TeamRecord[],
  existingAchievements: AchievementRecord[],
  batch: ReturnType<typeof writeBatch>,
  now: unknown,
) {
  const careerStats = computeAggregateStats(allGamesAfterChange);
  const totalGameXp = allGamesAfterChange.reduce((sum, g) => sum + (g.xpEarned || 0), 0);
  const progression = calculateProgressionFromXp(XP_CONFIG.initialCareerBonus + totalGameXp);

  batch.update(doc(db, 'careers', career.id), {
    overallRating: career.overallRating,
    xpBalance: progression.xpBalance,
    progressionLevel: progression.progressionLevel,
    progressionXpIntoLevel: progression.progressionXpIntoLevel,
    progressionXpForNextLevel: progression.progressionXpForNextLevel,
    careerStatsSummary: careerStats.careerStatsSummary,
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

  // Sync career & season statistics snapshots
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

  // Sync deterministic milestone achievements
  const ascendingGames = sortGamesAscending(allGamesAfterChange);
  const existingAchMap = new Map(existingAchievements.map((a) => [a.id, a]));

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
    } else if (
      qualifyingGame &&
      existingAch &&
      existingAch.gameId &&
      !allGamesAfterChange.some((g) => g.id === existingAch.gameId)
    ) {
      // Previous qualifying game was deleted, but another game still qualifies:
      // Since achievements allow delete+create (no update), replace cleanly in next batch if needed,
      // or leave unlocked since milestone remains valid across remaining games.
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

  // Guard against duplicate submission if preallocated ID already exists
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

  const batch = writeBatch(db);
  batch.set(doc(db, 'careers', workspace.career.id, 'games', newGame.id), newGame);
  batch.set(doc(db, 'careers', workspace.career.id, 'xpTransactions', txId), xpTx);

  const allGamesAfter = [newGame, ...workspace.games];
  await applyCareerAggregateRecompute(
    uid,
    workspace.career,
    allGamesAfter,
    workspace.seasons,
    workspace.teams,
    workspace.achievements,
    batch,
    now,
  );

  try {
    await batch.commit();
    return newGame;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `careers/${workspace.career.id}/games/${newGame.id}`);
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
  if (recomputed.notes) {
    updateFields.notes = recomputed.notes;
  }

  const batch = writeBatch(db);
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
    workspace.career,
    allGamesAfter,
    workspace.seasons,
    workspace.teams,
    workspace.achievements,
    batch,
    now,
  );

  try {
    await batch.commit();
    return recomputed;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `careers/${workspace.career.id}/games/${existingGame.id}`);
  }
}

export async function deleteGameEntry(
  uid: string,
  workspace: CareerWorkspaceData,
  targetGame: GameRecord,
): Promise<void> {
  const now = serverTimestamp();
  const batch = writeBatch(db);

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
    workspace.career,
    remainingGames,
    workspace.seasons,
    workspace.teams,
    workspace.achievements,
    batch,
    now,
  );

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `careers/${workspace.career.id}/games/${targetGame.id}`);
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
): Promise<void> {
  const merged: PlayerRecord = {
    ...player,
    ...updates,
    firstName: (updates.firstName ?? player.firstName).trim().slice(0, 40),
    lastName: (updates.lastName ?? player.lastName).trim().slice(0, 40),
    country: (updates.country ?? player.country).trim().slice(0, 64),
    highSchool: (updates.highSchool ?? player.highSchool).trim().slice(0, 80),
    archetype: (updates.archetype ?? player.archetype).trim().slice(0, 60),
    jerseyNumber: Number(updates.jerseyNumber ?? player.jerseyNumber),
    weight: Number(updates.weight ?? player.weight),
  };

  const now = serverTimestamp();
  const batch = writeBatch(db);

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
  batch.update(doc(db, 'careers', careerId), {
    playerSummary: summaryPayload,
    updatedAt: now,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `careers/${careerId}/players/${player.id}`);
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
