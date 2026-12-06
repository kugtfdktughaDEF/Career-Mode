import { useMemo, useState } from 'react';
import {
  Camera,
  Eye,
  Filter,
  Pencil,
  Plus,
  Trash2,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react';
import { useCareer } from '../../context/CareerContext';
import { GameRecord, NavSectionId } from '../../types/career';
import {
  computeAggregateStats,
  computePersonalRecords,
  getBestPerformances,
  sortGamesAscending,
} from '../../utils/statisticsEngine';
import { GameEntryModal } from '../games/GameEntryModal';

interface GameCenterPageProps {
  onNavigate: (id: NavSectionId) => void;
  onSelectGame: (gameId: string) => void;
}

type TrendMetric = 'points' | 'rebounds' | 'assists' | 'efficiency' | 'xpEarned';

const TREND_METRICS: { key: TrendMetric; label: string; short: string }[] = [
  { key: 'points', label: 'Points', short: 'PTS' },
  { key: 'rebounds', label: 'Rebounds', short: 'REB' },
  { key: 'assists', label: 'Assists', short: 'AST' },
  { key: 'efficiency', label: 'Efficiency', short: 'EFF' },
  { key: 'xpEarned', label: 'XP Earned', short: 'XP' },
];

export function GameCenterPage({ onNavigate, onSelectGame }: GameCenterPageProps) {
  const { workspace, loadingWorkspace, removeGame } = useCareer();

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'manual' | 'screenshot'>('manual');
  const [editingGame, setEditingGame] = useState<GameRecord | null>(null);

  const [seasonFilter, setSeasonFilter] = useState<string>('all');
  const [teamFilter, setTeamFilter] = useState<string>('all');
  const [competitionFilter, setCompetitionFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  const [trendMetric, setTrendMetric] = useState<TrendMetric>('points');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const games = workspace?.games || [];
  const seasons = workspace?.seasons || [];
  const currentSeason = workspace?.currentSeason || null;

  const uniqueTeams = useMemo(() => {
    const names = new Set<string>();
    workspace?.teams.forEach((t) => names.add(t.name));
    games.forEach((g) => {
      if (g.teamName) names.add(g.teamName);
    });
    return Array.from(names);
  }, [workspace?.teams, games]);

  const uniqueCompetitions = useMemo(() => {
    const comps = new Set<string>();
    games.forEach((g) => {
      if (g.competition) comps.add(g.competition);
    });
    return Array.from(comps);
  }, [games]);

  const filteredGames = useMemo(() => {
    return games.filter((g) => {
      if (seasonFilter !== 'all' && g.seasonId !== seasonFilter) return false;
      if (teamFilter !== 'all' && (g.teamName || '') !== teamFilter) return false;
      if (competitionFilter !== 'all' && (g.competition || '') !== competitionFilter) return false;
      const gDate = g.gameDate || (g.playedAt ? g.playedAt.slice(0, 10) : '');
      if (dateFrom && gDate && gDate < dateFrom) return false;
      if (dateTo && gDate && gDate > dateTo) return false;
      return true;
    });
  }, [games, seasonFilter, teamFilter, competitionFilter, dateFrom, dateTo]);

  const currentSeasonGames = useMemo(() => {
    if (!currentSeason) return games;
    return games.filter((g) => g.seasonId === currentSeason.id);
  }, [games, currentSeason]);

  const currentSeasonAgg = useMemo(
    () => computeAggregateStats(currentSeasonGames),
    [currentSeasonGames],
  );
  const careerAgg = useMemo(() => computeAggregateStats(games), [games]);
  const bestPerformances = useMemo(() => getBestPerformances(filteredGames, 4), [filteredGames]);
  const personalRecords = useMemo(() => computePersonalRecords(games), [games]);
  const chartGames = useMemo(() => sortGamesAscending(filteredGames).slice(-16), [filteredGames]);

  if (loadingWorkspace && !workspace) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-24 bg-[#181A1F] border border-white/10 rounded-lg" />
        <div className="h-72 bg-[#181A1F] border border-white/10 rounded-lg" />
      </div>
    );
  }

  if (!workspace) {
    return (
      <div className="bg-[#181A1F] border border-white/10 rounded-lg p-8 text-center space-y-4 max-w-xl mx-auto">
        <h1 className="font-display text-xl font-semibold text-white">No Active Career</h1>
        <p className="text-sm text-[#9499A6]">
          Create or select a basketball career before logging NBA 2K Player Lock games.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('create-player')}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#FF5A1F] hover:bg-[#FF6E38] text-white rounded-md transition-colors"
        >
          <Plus className="w-4 h-4" />
          Create Player
        </button>
      </div>
    );
  }

  const hasActiveFilters =
    seasonFilter !== 'all' ||
    teamFilter !== 'all' ||
    competitionFilter !== 'all' ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  const clearFilters = () => {
    setSeasonFilter('all');
    setTeamFilter('all');
    setCompetitionFilter('all');
    setDateFrom('');
    setDateTo('');
  };

  const handleOpenCreate = (mode: 'manual' | 'screenshot') => {
    setEditingGame(null);
    setModalMode(mode);
    setModalOpen(true);
  };

  const handleOpenEdit = (game: GameRecord) => {
    setEditingGame(game);
    setModalMode('manual');
    setModalOpen(true);
  };

  const handleDelete = async (game: GameRecord) => {
    setDeletingId(game.id);
    setActionError(null);
    try {
      await removeGame(game);
      setConfirmDeleteId(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete game.');
    } finally {
      setDeletingId(null);
    }
  };

  // SVG Trend Chart Geometry
  const chartValues = chartGames.map((g) => Number(g[trendMetric] ?? 0));
  const chartMax = Math.max(10, ...chartValues);
  const chartMin = Math.min(0, ...chartValues);
  const chartSpan = Math.max(1, chartMax - chartMin);
  const chartAvg =
    chartValues.length > 0
      ? chartValues.reduce((sum, v) => sum + v, 0) / chartValues.length
      : 0;

  const svgW = 640;
  const svgH = 210;
  const padL = 36;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const toX = (idx: number, total: number) =>
    total <= 1 ? padL + plotW / 2 : padL + (idx / (total - 1)) * plotW;
  const toY = (val: number) => padT + plotH - ((val - chartMin) / chartSpan) * plotH;

  const linePoints = chartGames
    .map((g, idx) => `${toX(idx, chartGames.length)},${toY(Number(g[trendMetric] ?? 0))}`)
    .join(' ');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-[#9499A6]">
            {workspace.career.playerSummary.firstName} {workspace.career.playerSummary.lastName} ·{' '}
            {workspace.career.currentTeamName} · {workspace.career.currentSeasonLabel}
          </p>
          <h1 className="font-display text-2xl font-semibold text-white tracking-tight mt-0.5">
            Game Center
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleOpenCreate('screenshot')}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#181A1F] hover:bg-[#1F2229] text-white border border-white/10 rounded-md transition-colors"
          >
            <Camera className="w-3.5 h-3.5 text-[#FF5A1F]" />
            Import Screenshot
          </button>
          <button
            type="button"
            onClick={() => handleOpenCreate('manual')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#FF5A1F] hover:bg-[#FF6E38] text-white rounded-md transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Log a Game
          </button>
        </div>
      </div>

      {actionError && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-md p-3 text-xs text-red-200">
          {actionError}
        </div>
      )}

      {/* Current Season Averages vs Career Averages */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-[#181A1F] border border-white/10 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-semibold text-white">
                Current Season Averages
              </h2>
              <p className="text-[11px] text-[#696F7D]">
                {currentSeason?.label || workspace.career.currentSeasonLabel} ·{' '}
                {currentSeasonAgg.wins}-{currentSeasonAgg.losses} ({currentSeasonAgg.winPct.toFixed(1)}%)
              </p>
            </div>
            <span className="font-mono-tabular text-xs text-[#FF5A1F] font-medium">
              {currentSeasonAgg.gamesPlayed} GP
            </span>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-9 gap-3 pt-3 border-t border-white/[0.06]">
            {[
              { label: 'PPG', val: currentSeasonAgg.ppg.toFixed(1) },
              { label: 'RPG', val: currentSeasonAgg.rpg.toFixed(1) },
              { label: 'APG', val: currentSeasonAgg.apg.toFixed(1) },
              { label: 'SPG', val: currentSeasonAgg.spg.toFixed(1) },
              { label: 'BPG', val: currentSeasonAgg.bpg.toFixed(1) },
              { label: 'FG%', val: `${currentSeasonAgg.fgPct.toFixed(1)}%` },
              { label: '3P%', val: `${currentSeasonAgg.threePct.toFixed(1)}%` },
              { label: 'FT%', val: `${currentSeasonAgg.ftPct.toFixed(1)}%` },
              { label: 'EFF', val: currentSeasonAgg.avgEfficiency.toFixed(1) },
            ].map((item) => (
              <div key={item.label}>
                <div className="text-[10px] text-[#696F7D]">{item.label}</div>
                <div className="font-mono-tabular text-sm font-semibold text-white mt-0.5">
                  {item.val}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#181A1F] border border-white/10 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-semibold text-white">Career Averages</h2>
              <p className="text-[11px] text-[#696F7D]">
                All Stages · {careerAgg.wins}-{careerAgg.losses} ({careerAgg.winPct.toFixed(1)}%)
              </p>
            </div>
            <span className="font-mono-tabular text-xs text-[#9499A6] font-medium">
              {careerAgg.gamesPlayed} GP · {careerAgg.totals.doubleDoubles} DD
            </span>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-9 gap-3 pt-3 border-t border-white/[0.06]">
            {[
              { label: 'PPG', val: careerAgg.ppg.toFixed(1) },
              { label: 'RPG', val: careerAgg.rpg.toFixed(1) },
              { label: 'APG', val: careerAgg.apg.toFixed(1) },
              { label: 'SPG', val: careerAgg.spg.toFixed(1) },
              { label: 'BPG', val: careerAgg.bpg.toFixed(1) },
              { label: 'FG%', val: `${careerAgg.fgPct.toFixed(1)}%` },
              { label: '3P%', val: `${careerAgg.threePct.toFixed(1)}%` },
              { label: 'FT%', val: `${careerAgg.ftPct.toFixed(1)}%` },
              { label: 'EFF', val: careerAgg.avgEfficiency.toFixed(1) },
            ].map((item) => (
              <div key={item.label}>
                <div className="text-[10px] text-[#696F7D]">{item.label}</div>
                <div className="font-mono-tabular text-sm font-semibold text-white mt-0.5">
                  {item.val}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-[#181A1F] border border-white/10 rounded-lg p-4">
        <div className="flex flex-col lg:flex-row lg:items-end gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-[#9499A6] lg:pb-2 shrink-0">
            <Filter className="w-3.5 h-3.5 text-[#FF5A1F]" />
            Filters
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 flex-1">
            <div>
              <label className="block text-[10px] text-[#696F7D] mb-1">Season</label>
              <select
                value={seasonFilter}
                onChange={(e) => setSeasonFilter(e.target.value)}
                className="w-full bg-[#121316] border border-white/10 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#FF5A1F]"
              >
                <option value="all">All Seasons</option>
                {seasons.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] text-[#696F7D] mb-1">Team</label>
              <select
                value={teamFilter}
                onChange={(e) => setTeamFilter(e.target.value)}
                className="w-full bg-[#121316] border border-white/10 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#FF5A1F]"
              >
                <option value="all">All Teams</option>
                {uniqueTeams.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] text-[#696F7D] mb-1">Competition</label>
              <select
                value={competitionFilter}
                onChange={(e) => setCompetitionFilter(e.target.value)}
                className="w-full bg-[#121316] border border-white/10 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#FF5A1F]"
              >
                <option value="all">All Competitions</option>
                {uniqueCompetitions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] text-[#696F7D] mb-1">From Date</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-full bg-[#121316] border border-white/10 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#FF5A1F]"
              />
            </div>

            <div>
              <label className="block text-[10px] text-[#696F7D] mb-1">To Date</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full bg-[#121316] border border-white/10 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#FF5A1F]"
              />
            </div>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#9499A6] hover:text-white bg-[#121316] border border-white/10 rounded-md shrink-0"
            >
              <X className="w-3 h-3" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Empty State vs Trends + Best Performances */}
      {games.length === 0 ? (
        <div className="bg-[#181A1F] border border-white/10 rounded-lg p-10 text-center space-y-4">
          <h2 className="font-display text-lg font-semibold text-white">
            Start Your Player Lock Game Log
          </h2>
          <p className="text-sm text-[#9499A6] max-w-md mx-auto leading-relaxed">
            Record your first NBA 2K matchup manually or upload a box score screenshot to automatically calculate shooting splits, efficiency rating, personal records, and XP.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => handleOpenCreate('manual')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#FF5A1F] hover:bg-[#FF6E38] text-white rounded-md transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Log First Game
            </button>
            <button
              type="button"
              onClick={() => handleOpenCreate('screenshot')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#121316] hover:bg-[#1F2229] text-white border border-white/10 rounded-md transition-colors"
            >
              <Camera className="w-3.5 h-3.5 text-[#FF5A1F]" />
              Upload Box Score Screenshot
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Performance Trends Chart */}
          <div className="xl:col-span-7 bg-[#181A1F] border border-white/10 rounded-lg p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#FF5A1F]" />
                <div>
                  <h2 className="font-display text-sm font-semibold text-white">
                    Performance Trends
                  </h2>
                  <p className="text-[11px] text-[#696F7D]">
                    Last {chartGames.length} filtered games · Avg {chartAvg.toFixed(1)}
                  </p>
                </div>
              </div>

              <div className="inline-flex bg-[#121316] border border-white/10 rounded-md p-0.5">
                {TREND_METRICS.map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setTrendMetric(m.key)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors ${
                      trendMetric === m.key
                        ? 'bg-[#FF5A1F] text-white'
                        : 'text-[#9499A6] hover:text-white'
                    }`}
                  >
                    {m.short}
                  </button>
                ))}
              </div>
            </div>

            {chartGames.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-xs text-[#696F7D]">
                No games match the current filters.
              </div>
            ) : (
              <div className="relative">
                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  className="w-full h-52 overflow-visible"
                  role="img"
                  aria-label="Player performance trend chart"
                >
                  {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                    const y = padT + plotH * ratio;
                    const val = Math.round(chartMax - chartSpan * ratio);
                    return (
                      <g key={ratio}>
                        <line
                          x1={padL}
                          y1={y}
                          x2={svgW - padR}
                          y2={y}
                          stroke="rgba(255,255,255,0.06)"
                          strokeWidth="1"
                        />
                        <text
                          x={padL - 8}
                          y={y + 3}
                          textAnchor="end"
                          fill="#696F7D"
                          fontSize="10"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {val}
                        </text>
                      </g>
                    );
                  })}

                  {/* Average reference line */}
                  <line
                    x1={padL}
                    y1={toY(chartAvg)}
                    x2={svgW - padR}
                    y2={toY(chartAvg)}
                    stroke="rgba(255,90,31,0.35)"
                    strokeDasharray="4 4"
                    strokeWidth="1"
                  />

                  {/* Polyline */}
                  {chartGames.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#FF5A1F"
                      strokeWidth="2.2"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={linePoints}
                    />
                  )}

                  {/* Data nodes */}
                  {chartGames.map((g, idx) => {
                    const val = Number(g[trendMetric] ?? 0);
                    const cx = toX(idx, chartGames.length);
                    const cy = toY(val);
                    const isHovered = hoveredIdx === idx;
                    return (
                      <g
                        key={g.id}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onMouseLeave={() => setHoveredIdx(null)}
                        onClick={() => onSelectGame(g.id)}
                      >
                        <circle
                          cx={cx}
                          cy={cy}
                          r={isHovered ? 6 : 4}
                          fill={isHovered ? '#FFFFFF' : '#FF5A1F'}
                          stroke="#121316"
                          strokeWidth="2"
                        />
                        <text
                          x={cx}
                          y={svgH - 6}
                          textAnchor="middle"
                          fill="#696F7D"
                          fontSize="9"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          G{idx + 1}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                {hoveredIdx !== null && chartGames[hoveredIdx] && (
                  <div className="mt-2 px-3 py-2 bg-[#121316] border border-white/10 rounded-md flex items-center justify-between text-xs">
                    <span className="text-white font-medium">
                      vs {chartGames[hoveredIdx].opponent} ({chartGames[hoveredIdx].gameDate || 'Recent'})
                    </span>
                    <span className="font-mono-tabular text-[#FF5A1F]">
                      {TREND_METRICS.find((m) => m.key === trendMetric)?.short}:{' '}
                      {chartGames[hoveredIdx][trendMetric] ?? 0} · {chartGames[hoveredIdx].result}{' '}
                      {chartGames[hoveredIdx].teamScore}-{chartGames[hoveredIdx].opponentScore}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Best Performances & Career Highs */}
          <div className="xl:col-span-5 bg-[#181A1F] border border-white/10 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#FF5A1F]" />
                <h2 className="font-display text-sm font-semibold text-white">
                  Best Performances & Highs
                </h2>
              </div>
              <span className="text-[11px] text-[#696F7D]">Ranked by EFF</span>
            </div>

            <div className="grid grid-cols-4 gap-2 bg-[#121316] border border-white/[0.06] rounded-md p-3 text-center">
              {[
                { label: 'PTS High', val: personalRecords.points.value },
                { label: 'REB High', val: personalRecords.rebounds.value },
                { label: 'AST High', val: personalRecords.assists.value },
                { label: 'EFF High', val: personalRecords.efficiency.value },
              ].map((rec) => (
                <div key={rec.label}>
                  <div className="text-[10px] text-[#696F7D]">{rec.label}</div>
                  <div className="font-mono-tabular text-base font-semibold text-white mt-0.5">
                    {rec.val}
                  </div>
                </div>
              ))}
            </div>

            {bestPerformances.length === 0 ? (
              <p className="text-xs text-[#696F7D] py-6 text-center">
                No games match the selected filters.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {bestPerformances.map((g, i) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onSelectGame(g.id)}
                    className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.02] px-1 rounded transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-white truncate">
                        #{i + 1} · {g.homeAway === 'Away' ? '@' : 'vs'} {g.opponent}
                      </div>
                      <div className="text-[11px] text-[#696F7D] mt-0.5">
                        {g.gameDate || 'Saved'} · {g.result} {g.teamScore}-{g.opponentScore}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono-tabular text-xs font-semibold text-white">
                        {g.points}P / {g.rebounds}R / {g.assists}A
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#FF5A1F]">
                        EFF {g.efficiency ?? 0} · +{g.xpEarned} XP
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Season Game History Table */}
      {games.length > 0 && (
        <div className="bg-[#181A1F] border border-white/10 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="font-display text-sm font-semibold text-white">
              Game History ({filteredGames.length})
            </h2>
            <span className="text-xs text-[#696F7D]">
              Click any matchup for full box score, shooting splits & XP breakdown
            </span>
          </div>

          {filteredGames.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#696F7D]">
              No games match your active filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[#696F7D]">
                    <th className="py-2.5 pr-3 font-medium">Date</th>
                    <th className="py-2.5 pr-3 font-medium">Matchup</th>
                    <th className="py-2.5 pr-3 font-medium">Comp</th>
                    <th className="py-2.5 pr-3 font-medium">Score</th>
                    <th className="py-2.5 px-2 font-medium text-right">MIN</th>
                    <th className="py-2.5 px-2 font-medium text-right">PTS</th>
                    <th className="py-2.5 px-2 font-medium text-right">REB</th>
                    <th className="py-2.5 px-2 font-medium text-right">AST</th>
                    <th className="py-2.5 px-2 font-medium text-right">FG%</th>
                    <th className="py-2.5 px-2 font-medium text-right">EFF</th>
                    <th className="py-2.5 px-2 font-medium text-right">XP</th>
                    <th className="py-2.5 pl-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredGames.map((g) => (
                    <tr
                      key={g.id}
                      className="border-b border-white/[0.05] last:border-b-0 hover:bg-white/[0.02]"
                    >
                      <td className="py-3 pr-3 font-mono-tabular text-[#9499A6] whitespace-nowrap">
                        {g.gameDate || '—'}
                      </td>
                      <td className="py-3 pr-3">
                        <button
                          type="button"
                          onClick={() => onSelectGame(g.id)}
                          className="text-white hover:text-[#FF5A1F] font-medium text-left transition-colors"
                        >
                          {g.homeAway === 'Away' ? '@' : 'vs'} {g.opponent}
                        </button>
                        <div className="text-[11px] text-[#696F7D]">
                          {g.seasonLabel || 'Season'}
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-[#9499A6] whitespace-nowrap">
                        {g.competition || 'Regular Season'}
                      </td>
                      <td className="py-3 pr-3 font-mono-tabular whitespace-nowrap">
                        <span
                          className={
                            g.result === 'W' ? 'text-emerald-400 font-semibold' : 'text-red-400 font-semibold'
                          }
                        >
                          {g.result}
                        </span>{' '}
                        <span className="text-[#F5F6F8]">
                          {g.teamScore}-{g.opponentScore}
                        </span>
                      </td>
                      <td className="py-3 px-2 font-mono-tabular text-right text-[#9499A6]">
                        {g.minutes}
                      </td>
                      <td className="py-3 px-2 font-mono-tabular text-right text-white font-semibold">
                        {g.points}
                      </td>
                      <td className="py-3 px-2 font-mono-tabular text-right text-[#9499A6]">
                        {g.rebounds}
                      </td>
                      <td className="py-3 px-2 font-mono-tabular text-right text-[#9499A6]">
                        {g.assists}
                      </td>
                      <td className="py-3 px-2 font-mono-tabular text-right text-[#9499A6]">
                        {(g.fgPct ?? 0).toFixed(1)}%
                      </td>
                      <td className="py-3 px-2 font-mono-tabular text-right text-[#F5F6F8]">
                        {g.efficiency ?? 0}
                      </td>
                      <td className="py-3 px-2 font-mono-tabular text-right text-[#FF5A1F] font-medium">
                        +{g.xpEarned}
                      </td>
                      <td className="py-3 pl-3 text-right whitespace-nowrap">
                        {confirmDeleteId === g.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingId === g.id}
                              onClick={() => handleDelete(g)}
                              className="px-2 py-1 text-[11px] font-medium bg-red-600 hover:bg-red-500 text-white rounded"
                            >
                              {deletingId === g.id ? '...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === g.id}
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-[11px] text-[#9499A6] hover:text-white bg-[#121316] rounded"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onSelectGame(g.id)}
                              title="View game details"
                              className="p-1.5 text-[#9499A6] hover:text-white rounded hover:bg-white/[0.06]"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(g)}
                              title="Edit game"
                              className="p-1.5 text-[#9499A6] hover:text-white rounded hover:bg-white/[0.06]"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(g.id)}
                              title="Delete game"
                              className="p-1.5 text-[#9499A6] hover:text-red-400 rounded hover:bg-white/[0.06]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <GameEntryModal
        open={modalOpen}
        initialMode={modalMode}
        editingGame={editingGame}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
}
