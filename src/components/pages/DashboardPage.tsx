import {
  ArrowRight,
  Award,
  Calendar,
  FolderKanban,
  Play,
  Plus,
  Sliders,
  TrendingUp,
  UserCog,
} from 'lucide-react';
import { useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useCareer } from '../../context/CareerContext';
import { NavSectionId } from '../../types/career';
import { STAGE_ORDER } from '../../utils/careerHelpers';
import { computeAggregateStats } from '../../utils/statisticsEngine';
import { PlayerPortrait } from '../ui/PlayerPortrait';

interface DashboardPageProps {
  onNavigate: (id: NavSectionId) => void;
  onSelectGame: (gameId: string) => void;
}

export function DashboardPage({ onNavigate, onSelectGame }: DashboardPageProps) {
  const { userProfile } = useAuth();
  const { careers, workspace, loadingCareers, loadingWorkspace, error } = useCareer();

  const archivedCount = careers.filter((c) => c.archived).length;
  const firstNameDisplay = (userProfile?.displayName || 'Coach').split(' ')[0];

  const currentSeasonStats = useMemo(() => {
    if (!workspace) return null;
    const seasonId = workspace.currentSeason?.id;
    const seasonGames = seasonId
      ? workspace.games.filter((g) => g.seasonId === seasonId)
      : workspace.games;
    return computeAggregateStats(seasonGames);
  }, [workspace]);

  if (loadingCareers || (loadingWorkspace && !workspace)) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-28 bg-[#181A1F] border border-white/10 rounded-lg" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-64 bg-[#181A1F] border border-white/10 rounded-lg" />
          <div className="h-64 bg-[#181A1F] border border-white/10 rounded-lg" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-[#181A1F] border border-red-500/30 rounded-lg p-6 text-sm text-red-200">
        {error}
      </div>
    );
  }

  if (!workspace) {
    return (
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="relative overflow-hidden bg-[#181A1F] border border-white/10 rounded-lg">
          <div className="grid lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 p-6 sm:p-10 space-y-6 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="text-xs font-medium text-[#FF5A1F]">
                  Welcome, {firstNameDisplay}
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight [text-wrap:balance]">
                  Build your first basketball career from prep prospect to pro.
                </h1>
                <p className="text-sm text-[#9499A6] leading-relaxed max-w-xl">
                  Create a custom player with real physical measurables, position archetype, and starting stage. Play games in NBA 2K using Player Lock and manage every season, milestone, and projection from one command center.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('create-player')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#FF5A1F] hover:bg-[#FF6E38] text-white rounded-md transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Create First Player
                </button>
                {archivedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => onNavigate('my-careers')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#121316] hover:bg-[#1F2229] text-[#F5F6F8] border border-white/10 rounded-md transition-colors"
                  >
                    <FolderKanban className="w-4 h-4" />
                    View Archived ({archivedCount})
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-full bg-[#0B0C0E] border-t lg:border-t-0 lg:border-l border-white/[0.08]">
              <img
                src="/src/assets/images/court_baseline_header_1796595803088.jpg"
                alt="Basketball court hardwood baseline"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C0E]/90 via-[#0B0C0E]/30 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 text-xs text-[#9499A6]">
                <span className="text-white font-medium block mb-0.5">4 Career Stages</span>
                High School · AAU Circuit · College · NBA
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-[#181A1F] border border-white/10 rounded-lg p-5 space-y-2">
            <div className="text-xs font-medium text-[#FF5A1F]">01. Prospect Identity</div>
            <h2 className="font-display text-base font-semibold text-white">
              Custom Measurables & Archetype
            </h2>
            <p className="text-xs text-[#9499A6] leading-relaxed">
              Define height, wingspan, dominant hand, high school origin, and position archetype across independent save slots.
            </p>
          </div>
          <div className="bg-[#181A1F] border border-white/10 rounded-lg p-5 space-y-2">
            <div className="text-xs font-medium text-[#FF5A1F]">02. Player Lock Ledger</div>
            <h2 className="font-display text-base font-semibold text-white">
              Game-by-Game Persistence
            </h2>
            <p className="text-xs text-[#9499A6] leading-relaxed">
              Log NBA 2K Player Lock box scores manually or from screenshots, earn XP, and track authentic shooting and efficiency splits.
            </p>
          </div>
          <div className="bg-[#181A1F] border border-white/10 rounded-lg p-5 space-y-2">
            <div className="text-xs font-medium text-[#FF5A1F]">03. Multi-Stage Progression</div>
            <h2 className="font-display text-base font-semibold text-white">
              Prep to Pro Continuity
            </h2>
            <p className="text-xs text-[#9499A6] leading-relaxed">
              Keep every season, achievement, contract, and career event stored securely in your private cloud database.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const { career, currentTeam, currentSeason, games, recentGames, achievements, upcomingEvents } =
    workspace;
  const { playerSummary: p, careerStatsSummary: s } = career;
  const fullName = `${p.firstName} ${p.lastName}`;
  const xpPercent = Math.min(
    100,
    Math.round((career.progressionXpIntoLevel / Math.max(1, career.progressionXpForNextLevel)) * 100),
  );
  const currentStageIndex = STAGE_ORDER.indexOf(career.currentStage);
  const latestGame = recentGames[0] || null;
  const seasonAvg = currentSeasonStats || {
    gamesPlayed: s.gamesPlayed,
    ppg: s.ppg,
    rpg: s.rpg,
    apg: s.apg,
    spg: s.spg,
    bpg: s.bpg,
    fgPct: s.fgPct,
    threePct: s.threePct,
    wins: s.wins ?? 0,
    losses: s.losses ?? 0,
  };

  return (
    <div className="space-y-6">
      {/* Welcome & Quick Actions Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <p className="text-xs text-[#9499A6]">
            Welcome back, {firstNameDisplay} · Active Save: <span className="text-white">{career.name}</span>
          </p>
          <h1 className="font-display text-2xl font-semibold text-white tracking-tight mt-0.5">
            Career Command Center
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#181A1F] hover:bg-[#1F2229] text-[#F5F6F8] border border-white/10 rounded-md transition-colors whitespace-nowrap"
          >
            <UserCog className="w-3.5 h-3.5 text-[#9499A6]" />
            Edit Player Profile
          </button>
          <button
            type="button"
            onClick={() => onNavigate('development')}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#181A1F] hover:bg-[#1F2229] text-[#F5F6F8] border border-white/10 rounded-md transition-colors whitespace-nowrap"
          >
            <Sliders className="w-3.5 h-3.5 text-[#FF5A1F]" />
            Development ({career.progressionPoints ?? 0} pts)
          </button>
          <button
            type="button"
            onClick={() => onNavigate('my-careers')}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#181A1F] hover:bg-[#1F2229] text-[#F5F6F8] border border-white/10 rounded-md transition-colors whitespace-nowrap"
          >
            <FolderKanban className="w-3.5 h-3.5 text-[#9499A6]" />
            Switch Career
          </button>
          <button
            type="button"
            onClick={() => onNavigate('play')}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#FF5A1F] hover:bg-[#FF6E38] text-white rounded-md transition-colors whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            Game Center
          </button>
        </div>
      </div>

      {/* Primary Player & Progression Strip */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-8 bg-[#181A1F] border border-white/10 rounded-lg p-5 sm:p-6 flex flex-col justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-center gap-4 sm:gap-5 min-w-0">
              <PlayerPortrait
                src={p.portraitUrl}
                name={fullName}
                jerseyNumber={p.jerseyNumber}
                size="lg"
              />
              <div className="min-w-0 space-y-1.5">
                <div className="flex items-center gap-2 text-xs text-[#9499A6] flex-wrap">
                  <span className="text-[#FF5A1F] font-medium">{career.currentStage}</span>
                  <span aria-hidden="true">·</span>
                  <span>{career.currentTeamName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{career.currentSeasonLabel}</span>
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-semibold text-white truncate">
                  {fullName}
                </h2>
                <div className="flex items-center gap-2 text-xs text-[#9499A6] flex-wrap">
                  <span className="text-[#F5F6F8] font-medium">
                    {p.position}
                    {p.secondaryPosition !== 'None' ? ` / ${p.secondaryPosition}` : ''}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{p.archetype}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">
                    {p.height} · {p.weight} lbs
                  </span>
                </div>
              </div>
            </div>

            <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-1 pt-3 sm:pt-0 border-t sm:border-t-0 border-white/[0.08] shrink-0">
              <span className="text-[11px] uppercase tracking-wider text-[#696F7D]">
                Overall / Potential
              </span>
              <div className="flex items-baseline gap-2">
                <span className="font-mono-tabular text-3xl sm:text-4xl font-bold text-white leading-none">
                  {career.overallRating}
                </span>
                <span className="font-mono-tabular text-sm font-semibold text-[#FF5A1F]">
                  / {career.potentialOvr ?? career.overallRating}
                </span>
              </div>
              {career.previousOvr !== undefined && career.overallRating !== career.previousOvr && (
                <span className="text-[11px] font-mono-tabular text-emerald-400">
                  {career.overallRating > career.previousOvr ? '+' : ''}
                  {career.overallRating - career.previousOvr} vs prev
                </span>
              )}
            </div>
          </div>

          {/* 4-Stage Career Pathway Track */}
          <div className="pt-4 border-t border-white/[0.08] space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#9499A6]">Career Pathway</span>
              <span className="font-mono-tabular text-[#F5F6F8]">
                {currentTeam ? `${currentTeam.wins}-${currentTeam.losses} Team Record` : 'Active Roster'} ·{' '}
                {games.length} Career {games.length === 1 ? 'Game' : 'Games'}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {STAGE_ORDER.map((stage, idx) => {
                const isCurrent = idx === currentStageIndex;
                const isCompleted = idx < currentStageIndex;
                return (
                  <div key={stage} className="space-y-1.5">
                    <div
                      className={`h-1.5 rounded-sm ${
                        isCurrent
                          ? 'bg-[#FF5A1F]'
                          : isCompleted
                            ? 'bg-white/40'
                            : 'bg-white/[0.08]'
                      }`}
                    />
                    <div
                      className={`text-[11px] truncate ${
                        isCurrent
                          ? 'text-white font-medium'
                          : isCompleted
                            ? 'text-[#9499A6]'
                            : 'text-[#696F7D]'
                      }`}
                    >
                      {stage}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* XP & Progression Card */}
        <div className="xl:col-span-4 bg-[#181A1F] border border-white/10 rounded-lg p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#9499A6]">Progression & XP</span>
              <TrendingUp className="w-4 h-4 text-[#FF5A1F]" />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <div className="text-[11px] text-[#696F7D]">XP Balance</div>
                <div className="font-mono-tabular text-xl font-semibold text-white mt-0.5">
                  {career.xpBalance.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#696F7D]">Career Level</div>
                <div className="font-mono-tabular text-xl font-semibold text-white mt-0.5">
                  LVL {career.progressionLevel}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#696F7D]">Dev Points</div>
                <div className="font-mono-tabular text-xl font-semibold text-[#FF5A1F] mt-0.5">
                  {career.progressionPoints ?? 0}
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#9499A6]">Level Progress</span>
              <span className="font-mono-tabular text-white">
                {career.progressionXpIntoLevel.toLocaleString()} /{' '}
                {career.progressionXpForNextLevel.toLocaleString()} XP
              </span>
            </div>
            <div className="w-full h-2 bg-[#0B0C0E] rounded-sm overflow-hidden border border-white/[0.06]">
              <div
                className="h-full bg-[#FF5A1F] transition-all duration-300"
                style={{ width: `${xpPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => onNavigate('development')}
                className="text-xs font-medium text-white hover:text-[#FF5A1F] inline-flex items-center gap-1"
              >
                Develop Player
                <ArrowRight className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('statistics')}
                className="text-xs font-medium text-[#FF5A1F] hover:text-[#FF6E38] inline-flex items-center gap-1"
              >
                XP Ledger
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Current Season Averages & Latest Game Result */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-[#181A1F] border border-white/10 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-sm font-semibold text-white">
                Current Season Averages
              </h2>
              <p className="text-[11px] text-[#696F7D]">
                {currentSeason?.label || career.currentSeasonLabel} · {seasonAvg.wins}-{seasonAvg.losses} Record ·{' '}
                {s.gamesPlayed} Career GP
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('statistics')}
              className="text-xs text-[#9499A6] hover:text-white inline-flex items-center gap-1"
            >
              Full Splits
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-8 gap-4 pt-3 border-t border-white/[0.06]">
            {[
              { label: 'GP', value: seasonAvg.gamesPlayed.toString() },
              { label: 'PPG', value: seasonAvg.ppg.toFixed(1) },
              { label: 'RPG', value: seasonAvg.rpg.toFixed(1) },
              { label: 'APG', value: seasonAvg.apg.toFixed(1) },
              { label: 'SPG', value: seasonAvg.spg.toFixed(1) },
              { label: 'BPG', value: seasonAvg.bpg.toFixed(1) },
              { label: 'FG%', value: `${seasonAvg.fgPct.toFixed(1)}%` },
              { label: '3P%', value: `${seasonAvg.threePct.toFixed(1)}%` },
            ].map((stat) => (
              <div key={stat.label} className="space-y-1">
                <div className="text-[11px] text-[#696F7D]">{stat.label}</div>
                <div className="font-mono-tabular text-lg font-semibold text-white">
                  {stat.value}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Latest Game Result Card */}
        <div className="lg:col-span-4 bg-[#181A1F] border border-white/10 rounded-lg p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-white">Latest Game Result</h2>
            <span className="text-[11px] text-[#696F7D]">
              {latestGame?.gameDate || 'No Games Yet'}
            </span>
          </div>

          {latestGame ? (
            <button
              type="button"
              onClick={() => onSelectGame(latestGame.id)}
              className="mt-3 text-left group space-y-2 bg-[#121316] border border-white/[0.06] hover:border-[#FF5A1F]/40 rounded-md p-3.5 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-white group-hover:text-[#FF5A1F] truncate">
                  {latestGame.homeAway === 'Away' ? '@' : 'vs'} {latestGame.opponent}
                </span>
                <span className="font-mono-tabular text-xs font-semibold shrink-0">
                  <span
                    className={
                      latestGame.result === 'W' ? 'text-emerald-400' : 'text-red-400'
                    }
                  >
                    {latestGame.result}
                  </span>{' '}
                  <span className="text-white">
                    {latestGame.teamScore}-{latestGame.opponentScore}
                  </span>
                </span>
              </div>
              <div className="flex items-center justify-between text-xs font-mono-tabular text-[#9499A6]">
                <span>
                  {latestGame.points} PTS · {latestGame.rebounds} REB · {latestGame.assists} AST
                </span>
                <span className="text-[#FF5A1F]">+{latestGame.xpEarned} XP</span>
              </div>
            </button>
          ) : (
            <div className="mt-3 bg-[#121316] border border-white/[0.06] rounded-md p-3.5 flex items-center justify-between gap-3">
              <span className="text-xs text-[#9499A6]">Log your first matchup</span>
              <button
                type="button"
                onClick={() => onNavigate('play')}
                className="text-xs font-medium text-[#FF5A1F] hover:text-[#FF6E38]"
              >
                Log Game
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Grid: Last 5 Performances, Upcoming Events, Latest Achievements */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Games (Last 5) */}
        <div className="lg:col-span-7 bg-[#181A1F] border border-white/10 rounded-lg p-5 flex flex-col">
          <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
            <h2 className="font-display text-sm font-semibold text-white">
              Last 5 Game Performances
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('play')}
              className="text-xs font-medium text-[#FF5A1F] hover:text-[#FF6E38] inline-flex items-center gap-1"
            >
              Open Game Center
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {recentGames.length === 0 ? (
            <div className="py-10 text-center space-y-2.5 flex-1 flex flex-col items-center justify-center">
              <p className="text-sm font-medium text-white">No games recorded yet</p>
              <p className="text-xs text-[#9499A6] max-w-sm leading-relaxed">
                Log your NBA 2K Player Lock box scores manually or import a screenshot in Game Center to start earning XP and tracking averages.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('play')}
                className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#FF5A1F] hover:bg-[#FF6E38] text-white rounded-md transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                Log First Game
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto mt-2">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[#696F7D]">
                    <th className="py-2.5 font-medium">Opponent</th>
                    <th className="py-2.5 font-medium">Result</th>
                    <th className="py-2.5 font-medium text-right">MIN</th>
                    <th className="py-2.5 font-medium text-right">PTS</th>
                    <th className="py-2.5 font-medium text-right">REB</th>
                    <th className="py-2.5 font-medium text-right">AST</th>
                    <th className="py-2.5 font-medium text-right">EFF</th>
                    <th className="py-2.5 font-medium text-right">XP</th>
                  </tr>
                </thead>
                <tbody>
                  {recentGames.slice(0, 5).map((g) => (
                    <tr
                      key={g.id}
                      onClick={() => onSelectGame(g.id)}
                      className="border-b border-white/[0.05] last:border-b-0 hover:bg-white/[0.03] cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 text-white font-medium">
                        {g.homeAway === 'Away' ? '@' : 'vs'} {g.opponent}
                      </td>
                      <td className="py-2.5 font-mono-tabular text-[#9499A6]">
                        <span className={g.result === 'W' ? 'text-emerald-400' : 'text-red-400'}>
                          {g.result}
                        </span>{' '}
                        {g.teamScore}-{g.opponentScore}
                      </td>
                      <td className="py-2.5 font-mono-tabular text-right text-[#9499A6]">{g.minutes}</td>
                      <td className="py-2.5 font-mono-tabular text-right text-white font-semibold">{g.points}</td>
                      <td className="py-2.5 font-mono-tabular text-right text-[#9499A6]">{g.rebounds}</td>
                      <td className="py-2.5 font-mono-tabular text-right text-[#9499A6]">{g.assists}</td>
                      <td className="py-2.5 font-mono-tabular text-right text-[#9499A6]">{g.efficiency ?? 0}</td>
                      <td className="py-2.5 font-mono-tabular text-right text-[#FF5A1F]">+{g.xpEarned}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Upcoming Events + Latest Achievements */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-[#181A1F] border border-white/10 rounded-lg p-5">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <h2 className="font-display text-sm font-semibold text-white">Upcoming Events</h2>
              <Calendar className="w-4 h-4 text-[#696F7D]" />
            </div>

            {upcomingEvents.length === 0 ? (
              <p className="py-6 text-xs text-[#696F7D] text-center">
                No upcoming scheduled events for this stage.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {upcomingEvents.map((evt) => (
                  <div key={evt.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-white truncate">{evt.title}</div>
                      <div className="text-xs text-[#9499A6] mt-0.5">
                        {evt.eventType} · {evt.stage}
                      </div>
                    </div>
                    <span className="text-xs font-mono-tabular text-[#FF5A1F] whitespace-nowrap shrink-0">
                      {evt.dateLabel}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[#181A1F] border border-white/10 rounded-lg p-5">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <h2 className="font-display text-sm font-semibold text-white">Latest Achievements</h2>
              <Award className="w-4 h-4 text-[#696F7D]" />
            </div>

            {achievements.length === 0 ? (
              <p className="py-6 text-xs text-[#696F7D] text-center">
                Career achievements will appear here as milestones are unlocked.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {achievements.slice(0, 4).map((ach) => (
                  <div key={ach.id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-white">{ach.title}</span>
                      <span className="text-[11px] text-[#696F7D] shrink-0">
                        {ach.unlockedAtLabel || ach.stage}
                      </span>
                    </div>
                    <p className="text-xs text-[#9499A6] leading-relaxed">{ach.description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
