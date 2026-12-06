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
  GameRecord,
  PlayerRecord,
  SeasonRecord,
  TeamRecord,
} from '../types/career';
import {
  generateSafeId,
  STAGE_DEFAULTS,
  STARTER_ATTRIBUTE_SLOTS,
  STARTER_BADGE_SLOTS,
} from '../utils/careerHelpers';

function getTimestampMillis(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'object' && val !== null && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === 'object' && val !== null && 'seconds' in val && typeof (val as { seconds: number }).seconds === 'number') {
    return (val as { seconds: number }).seconds * 1000;
  }
  return 0;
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
    xpBalance: 250,
    progressionLevel: 1,
    progressionXpIntoLevel: 250,
    progressionXpForNextLevel: 1000,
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

  const xpTxDoc = {
    id: txId,
    careerId,
    ownerId: uid,
    amount: 250,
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
      achievementsSnap,
      eventsSnap,
      attrsSnap,
      badgesSnap,
    ] = await Promise.all([
      getDoc(doc(db, 'careers', careerId, 'players', career.playerId)),
      getDocs(query(collection(db, 'careers', careerId, 'teams'), where('ownerId', '==', uid), limit(10))),
      getDocs(query(collection(db, 'careers', careerId, 'seasons'), where('ownerId', '==', uid), limit(10))),
      getDocs(query(collection(db, 'careers', careerId, 'games'), where('ownerId', '==', uid), limit(10))),
      getDocs(query(collection(db, 'careers', careerId, 'achievements'), where('ownerId', '==', uid), limit(10))),
      getDocs(query(collection(db, 'careers', careerId, 'careerEvents'), where('ownerId', '==', uid), limit(10))),
      getDocs(query(collection(db, 'careers', careerId, 'attributes'), where('ownerId', '==', uid), limit(25))),
      getDocs(query(collection(db, 'careers', careerId, 'badges'), where('ownerId', '==', uid), limit(25))),
    ]);

    const player = playerSnap.exists() ? (playerSnap.data() as PlayerRecord) : null;
    const teams = teamsSnap.docs.map((d) => d.data() as TeamRecord);
    const seasons = seasonsSnap.docs.map((d) => d.data() as SeasonRecord);
    const recentGames = gamesSnap.docs
      .map((d) => d.data() as GameRecord)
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
      currentSeason: seasons.find((s) => s.isCurrent) || seasons[0] || null,
      recentGames,
      achievements,
      upcomingEvents,
      attributes,
      badges,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, careerPath);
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
