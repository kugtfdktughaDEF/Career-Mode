import {
  CareerStatsSummary,
  GameEntryInput,
  GameRecord,
  StatTotals,
} from '../types/career';

export interface DerivedGameMetrics {
  rebounds: number;
  fgPct: number;
  threePct: number;
  ftPct: number;
  pointsPerMinute: number;
  efficiency: number;
  doubleDouble: boolean;
  tripleDouble: boolean;
}

export interface ComputedAggregateStats {
  gamesPlayed: number;
  gamesStarted: number;
  wins: number;
  losses: number;
  winPct: number;
  ppg: number;
  rpg: number;
  apg: number;
  spg: number;
  bpg: number;
  fgPct: number;
  threePct: number;
  ftPct: number;
  avgEfficiency: number;
  totals: StatTotals;
  careerStatsSummary: CareerStatsSummary;
}

export interface PersonalRecordsMap {
  points: { value: number; game: GameRecord | null };
  rebounds: { value: number; game: GameRecord | null };
  assists: { value: number; game: GameRecord | null };
  steals: { value: number; game: GameRecord | null };
  blocks: { value: number; game: GameRecord | null };
  tpm: { value: number; game: GameRecord | null };
  efficiency: { value: number; game: GameRecord | null };
  xpEarned: { value: number; game: GameRecord | null };
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function getTimestampMillis(val: unknown): number {
  if (!val) return 0;
  if (
    typeof val === 'object' &&
    val !== null &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (
    typeof val === 'object' &&
    val !== null &&
    'seconds' in val &&
    typeof (val as { seconds: number }).seconds === 'number'
  ) {
    return (val as { seconds: number }).seconds * 1000;
  }
  return 0;
}

export function computeGameMetrics(input: {
  minutes: number;
  points: number;
  offRebounds: number;
  defRebounds: number;
  assists: number;
  steals: number;
  blocks: number;
  turnovers: number;
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
}): DerivedGameMetrics {
  const rebounds = Math.max(0, input.offRebounds) + Math.max(0, input.defRebounds);
  const fgPct = input.fga > 0 ? round1((input.fgm / input.fga) * 100) : 0;
  const threePct = input.tpa > 0 ? round1((input.tpm / input.tpa) * 100) : 0;
  const ftPct = input.fta > 0 ? round1((input.ftm / input.fta) * 100) : 0;
  const pointsPerMinute = input.minutes > 0 ? clamp(round2(input.points / input.minutes), 0, 10) : 0;

  const missedFg = Math.max(0, input.fga - input.fgm);
  const missedFt = Math.max(0, input.fta - input.ftm);
  const rawEfficiency =
    input.points +
    rebounds +
    input.assists +
    input.steals +
    input.blocks -
    (missedFg + missedFt + input.turnovers);
  const efficiency = clamp(Math.round(rawEfficiency * 10) / 10, -100, 250);

  const doubleDigitCats = [
    input.points,
    rebounds,
    input.assists,
    input.steals,
    input.blocks,
  ].filter((v) => v >= 10).length;

  return {
    rebounds,
    fgPct,
    threePct,
    ftPct,
    pointsPerMinute,
    efficiency,
    doubleDouble: doubleDigitCats >= 2,
    tripleDouble: doubleDigitCats >= 3,
  };
}

export function validateGameEntry(input: GameEntryInput): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!input.gameDate || !/^\d{4}-\d{2}-\d{2}$/.test(input.gameDate.trim())) {
    errors.gameDate = 'Select a valid game date (YYYY-MM-DD).';
  }
  const opponent = input.opponent.trim();
  if (opponent.length < 1 || opponent.length > 80) {
    errors.opponent = 'Opponent name is required (1–80 characters).';
  }
  if (!input.seasonId) {
    errors.seasonId = 'Select a season.';
  }
  if (!input.teamName.trim()) {
    errors.teamName = 'Team name is required.';
  }
  if (!input.competition.trim() || input.competition.trim().length > 40) {
    errors.competition = 'Competition label must be 1–40 characters.';
  }

  const intRange = (val: number, min: number, max: number, label: string, key: string) => {
    if (!Number.isInteger(val) || val < min || val > max) {
      errors[key] = `${label} must be an integer between ${min} and ${max}.`;
    }
  };

  intRange(input.teamScore, 0, 250, 'Team score', 'teamScore');
  intRange(input.opponentScore, 0, 250, 'Opponent score', 'opponentScore');
  intRange(input.minutes, 0, 70, 'Minutes', 'minutes');
  intRange(input.points, 0, 150, 'Points', 'points');
  intRange(input.offRebounds, 0, 30, 'Offensive rebounds', 'offRebounds');
  intRange(input.defRebounds, 0, 40, 'Defensive rebounds', 'defRebounds');
  intRange(input.assists, 0, 50, 'Assists', 'assists');
  intRange(input.steals, 0, 25, 'Steals', 'steals');
  intRange(input.blocks, 0, 25, 'Blocks', 'blocks');
  intRange(input.turnovers, 0, 25, 'Turnovers', 'turnovers');
  intRange(input.fouls, 0, 6, 'Personal fouls', 'fouls');
  intRange(input.fgm, 0, 80, 'FGM', 'fgm');
  intRange(input.fga, 0, 100, 'FGA', 'fga');
  intRange(input.tpm, 0, 40, '3PM', 'tpm');
  intRange(input.tpa, 0, 60, '3PA', 'tpa');
  intRange(input.ftm, 0, 50, 'FTM', 'ftm');
  intRange(input.fta, 0, 60, 'FTA', 'fta');

  if (!errors.teamScore && !errors.opponentScore) {
    if (input.teamScore === input.opponentScore) {
      errors.teamScore = 'Basketball games cannot end in a tie.';
    } else if (input.result === 'W' && input.teamScore <= input.opponentScore) {
      errors.result = 'Win result requires Team Score > Opponent Score.';
    } else if (input.result === 'L' && input.teamScore >= input.opponentScore) {
      errors.result = 'Loss result requires Team Score < Opponent Score.';
    }
  }

  if (!errors.fgm && !errors.fga && input.fgm > input.fga) {
    errors.fgm = 'Field goals made cannot exceed attempts.';
  }
  if (!errors.tpm && !errors.tpa && input.tpm > input.tpa) {
    errors.tpm = 'Three-pointers made cannot exceed attempts.';
  }
  if (!errors.tpm && !errors.fgm && input.tpm > input.fgm) {
    errors.tpm = '3PM cannot exceed total FGM.';
  }
  if (!errors.tpa && !errors.fga && input.tpa > input.fga) {
    errors.tpa = '3PA cannot exceed total FGA.';
  }
  if (!errors.ftm && !errors.fta && input.ftm > input.fta) {
    errors.ftm = 'Free throws made cannot exceed attempts.';
  }

  const hasShootingData =
    input.fgm > 0 || input.fga > 0 || input.tpm > 0 || input.tpa > 0 || input.ftm > 0 || input.fta > 0;
  if (
    hasShootingData &&
    !errors.fgm &&
    !errors.tpm &&
    !errors.ftm &&
    !errors.points
  ) {
    const expectedPoints = (input.fgm - input.tpm) * 2 + input.tpm * 3 + input.ftm;
    if (input.points !== expectedPoints) {
      errors.points = `Points (${input.points}) must match made shots (${expectedPoints} pts from FGM/3PM/FTM).`;
    }
  }

  return errors;
}

export function sortGamesDescending(games: GameRecord[]): GameRecord[] {
  return [...games].sort((a, b) => {
    const dateA = a.gameDate || (a.playedAt ? a.playedAt.slice(0, 10) : '');
    const dateB = b.gameDate || (b.playedAt ? b.playedAt.slice(0, 10) : '');
    if (dateA !== dateB) {
      return dateB.localeCompare(dateA);
    }
    const timeDiff = getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt);
    if (timeDiff !== 0) return timeDiff;
    return b.id.localeCompare(a.id);
  });
}

export function sortGamesAscending(games: GameRecord[]): GameRecord[] {
  return [...sortGamesDescending(games)].reverse();
}

export function computeAggregateStats(games: GameRecord[]): ComputedAggregateStats {
  const totals: StatTotals = {
    points: 0,
    rebounds: 0,
    offRebounds: 0,
    defRebounds: 0,
    assists: 0,
    steals: 0,
    blocks: 0,
    turnovers: 0,
    fouls: 0,
    minutes: 0,
    fgm: 0,
    fga: 0,
    tpm: 0,
    tpa: 0,
    ftm: 0,
    fta: 0,
    doubleDoubles: 0,
    tripleDoubles: 0,
  };

  let gamesStarted = 0;
  let wins = 0;
  let losses = 0;
  let efficiencySum = 0;

  for (const g of games) {
    const offReb = g.offRebounds ?? 0;
    const defReb = g.defRebounds ?? g.rebounds;
    const reb = g.rebounds;
    const fgm = g.fgm ?? 0;
    const fga = g.fga ?? 0;
    const tpm = g.tpm ?? 0;
    const tpa = g.tpa ?? 0;
    const ftm = g.ftm ?? 0;
    const fta = g.fta ?? 0;
    const stl = g.steals ?? 0;
    const blk = g.blocks ?? 0;
    const tov = g.turnovers ?? 0;
    const fls = g.fouls ?? 0;

    totals.points += g.points;
    totals.rebounds += reb;
    totals.offRebounds += offReb;
    totals.defRebounds += defReb;
    totals.assists += g.assists;
    totals.steals += stl;
    totals.blocks += blk;
    totals.turnovers += tov;
    totals.fouls += fls;
    totals.minutes += g.minutes;
    totals.fgm += fgm;
    totals.fga += fga;
    totals.tpm += tpm;
    totals.tpa += tpa;
    totals.ftm += ftm;
    totals.fta += fta;

    if (g.doubleDouble) totals.doubleDoubles += 1;
    if (g.tripleDouble) totals.tripleDoubles += 1;
    if (g.started !== false) gamesStarted += 1;
    if (g.result === 'W') wins += 1;
    else losses += 1;

    const eff =
      g.efficiency ??
      computeGameMetrics({
        minutes: g.minutes,
        points: g.points,
        offRebounds: offReb,
        defRebounds: defReb,
        assists: g.assists,
        steals: stl,
        blocks: blk,
        turnovers: tov,
        fgm,
        fga,
        tpm,
        tpa,
        ftm,
        fta,
      }).efficiency;
    efficiencySum += eff;
  }

  const gp = games.length;
  const winPct = gp > 0 ? round1((wins / gp) * 100) : 0;
  const ppg = gp > 0 ? round1(totals.points / gp) : 0;
  const rpg = gp > 0 ? round1(totals.rebounds / gp) : 0;
  const apg = gp > 0 ? round1(totals.assists / gp) : 0;
  const spg = gp > 0 ? round1(totals.steals / gp) : 0;
  const bpg = gp > 0 ? round1(totals.blocks / gp) : 0;
  const fgPct = totals.fga > 0 ? round1((totals.fgm / totals.fga) * 100) : 0;
  const threePct = totals.tpa > 0 ? round1((totals.tpm / totals.tpa) * 100) : 0;
  const ftPct = totals.fta > 0 ? round1((totals.ftm / totals.fta) * 100) : 0;
  const avgEfficiency = gp > 0 ? round1(efficiencySum / gp) : 0;

  return {
    gamesPlayed: gp,
    gamesStarted,
    wins,
    losses,
    winPct,
    ppg,
    rpg,
    apg,
    spg,
    bpg,
    fgPct,
    threePct,
    ftPct,
    avgEfficiency,
    totals,
    careerStatsSummary: {
      gamesPlayed: gp,
      ppg,
      rpg,
      apg,
      spg,
      bpg,
      fgPct,
      threePct,
      ftPct,
      wins,
      losses,
      winPct,
      avgEfficiency,
    },
  };
}

export function computePersonalRecords(games: GameRecord[]): PersonalRecordsMap {
  const empty = (): { value: number; game: GameRecord | null } => ({ value: 0, game: null });
  const records: PersonalRecordsMap = {
    points: empty(),
    rebounds: empty(),
    assists: empty(),
    steals: empty(),
    blocks: empty(),
    tpm: empty(),
    efficiency: { value: -999, game: null },
    xpEarned: empty(),
  };

  for (const g of games) {
    if (!records.points.game || g.points > records.points.value) {
      records.points = { value: g.points, game: g };
    }
    if (!records.rebounds.game || g.rebounds > records.rebounds.value) {
      records.rebounds = { value: g.rebounds, game: g };
    }
    if (!records.assists.game || g.assists > records.assists.value) {
      records.assists = { value: g.assists, game: g };
    }
    const stl = g.steals ?? 0;
    if (!records.steals.game || stl > records.steals.value) {
      records.steals = { value: stl, game: g };
    }
    const blk = g.blocks ?? 0;
    if (!records.blocks.game || blk > records.blocks.value) {
      records.blocks = { value: blk, game: g };
    }
    const tpm = g.tpm ?? 0;
    if (!records.tpm.game || tpm > records.tpm.value) {
      records.tpm = { value: tpm, game: g };
    }
    const eff = g.efficiency ?? 0;
    if (!records.efficiency.game || eff > records.efficiency.value) {
      records.efficiency = { value: eff, game: g };
    }
    if (!records.xpEarned.game || g.xpEarned > records.xpEarned.value) {
      records.xpEarned = { value: g.xpEarned, game: g };
    }
  }

  if (!records.efficiency.game) {
    records.efficiency.value = 0;
  }

  return records;
}

export function getBestPerformances(games: GameRecord[], count = 5): GameRecord[] {
  return [...games]
    .sort((a, b) => {
      const effDiff = (b.efficiency ?? 0) - (a.efficiency ?? 0);
      if (effDiff !== 0) return effDiff;
      return b.points - a.points;
    })
    .slice(0, count);
}

export function getBrokenRecordLabels(
  targetGame: GameRecord,
  otherGames: GameRecord[],
): string[] {
  if (otherGames.length === 0) return [];
  const prev = computePersonalRecords(otherGames);
  const broken: string[] = [];

  if (targetGame.points > prev.points.value && targetGame.points > 0) {
    broken.push(`Career-High Points (${targetGame.points})`);
  }
  if (targetGame.rebounds > prev.rebounds.value && targetGame.rebounds > 0) {
    broken.push(`Career-High Rebounds (${targetGame.rebounds})`);
  }
  if (targetGame.assists > prev.assists.value && targetGame.assists > 0) {
    broken.push(`Career-High Assists (${targetGame.assists})`);
  }
  if ((targetGame.steals ?? 0) > prev.steals.value && (targetGame.steals ?? 0) > 0) {
    broken.push(`Career-High Steals (${targetGame.steals ?? 0})`);
  }
  if ((targetGame.blocks ?? 0) > prev.blocks.value && (targetGame.blocks ?? 0) > 0) {
    broken.push(`Career-High Blocks (${targetGame.blocks ?? 0})`);
  }
  if ((targetGame.efficiency ?? 0) > prev.efficiency.value && (targetGame.efficiency ?? 0) > 0) {
    broken.push(`Career-High Efficiency (${targetGame.efficiency ?? 0})`);
  }

  return broken;
}
