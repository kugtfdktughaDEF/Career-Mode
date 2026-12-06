import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Camera,
  FileEdit,
  Pencil,
  Trash2,
  Zap,
} from 'lucide-react';
import { useCareer } from '../../context/CareerContext';
import { computeGameMetrics, getBrokenRecordLabels } from '../../utils/statisticsEngine';
import { GameEntryModal } from '../games/GameEntryModal';

interface GameDetailsPageProps {
  gameId: string;
  onBack: () => void;
}

export function GameDetailsPage({ gameId, onBack }: GameDetailsPageProps) {
  const { workspace, removeGame } = useCareer();
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const game = workspace?.games.find((g) => g.id === gameId) || null;

  const derived = useMemo(() => {
    if (!game) return null;
    const offReb = game.offRebounds ?? 0;
    const defReb = game.defRebounds ?? Math.max(0, game.rebounds - offReb);
    return computeGameMetrics({
      minutes: game.minutes,
      points: game.points,
      offRebounds: offReb,
      defRebounds: defReb,
      assists: game.assists,
      steals: game.steals ?? 0,
      blocks: game.blocks ?? 0,
      turnovers: game.turnovers ?? 0,
      fgm: game.fgm ?? 0,
      fga: game.fga ?? 0,
      tpm: game.tpm ?? 0,
      tpa: game.tpa ?? 0,
      ftm: game.ftm ?? 0,
      fta: game.fta ?? 0,
    });
  }, [game]);

  const recordsAchieved = useMemo(() => {
    if (!game || !workspace) return [];
    const others = workspace.games.filter((g) => g.id !== game.id);
    const broken = getBrokenRecordLabels(game, others);
    const unlockedAchievements = workspace.achievements
      .filter((a) => a.gameId === game.id)
      .map((a) => a.title);
    return Array.from(new Set([...broken, ...unlockedAchievements]));
  }, [game, workspace]);

  if (!workspace || !game || !derived) {
    return (
      <div className="bg-[#181A1F] border border-white/10 rounded-lg p-8 text-center space-y-4 max-w-xl mx-auto">
        <h1 className="font-display text-lg font-semibold text-white">Game Not Found</h1>
        <p className="text-xs text-[#9499A6]">
          This game log may have been deleted or belongs to a different career save.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#FF5A1F] hover:bg-[#FF6E38] text-white rounded-md"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Game Center
        </button>
      </div>
    );
  }

  const handleDelete = async () => {
    setDeleting(true);
    setError(null);
    try {
      await removeGame(game);
      onBack();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete game.');
      setDeleting(false);
    }
  };

  const margin = Math.abs(game.teamScore - game.opponentScore);
  const summaryText = (() => {
    const verb = game.result === 'W' ? `victory over ${game.opponent}` : `setback against ${game.opponent}`;
    const doubleTag = derived.tripleDouble
      ? 'with a triple-double performance'
      : derived.doubleDouble
        ? 'with a double-double effort'
        : 'in Player Lock action';
    return `${workspace.career.playerSummary.firstName} ${workspace.career.playerSummary.lastName} logged ${game.minutes} minutes in a ${margin}-point ${verb} ${doubleTag}, posting ${game.points} points, ${game.rebounds} rebounds, and ${game.assists} assists (${derived.efficiency} EFF).`;
  })();

  const bd = game.xpBreakdown;

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#9499A6] hover:text-white self-start"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Game Center
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#181A1F] hover:bg-[#1F2229] text-white border border-white/10 rounded-md"
          >
            <Pencil className="w-3.5 h-3.5 text-[#9499A6]" />
            Edit Game
          </button>

          {confirmDelete ? (
            <div className="inline-flex items-center gap-2 bg-[#181A1F] border border-red-500/40 rounded-md px-2.5 py-1.5">
              <span className="text-xs text-red-200">Delete & reverse +{game.xpEarned} XP?</span>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="px-2.5 py-1 text-xs font-medium bg-red-600 hover:bg-red-500 text-white rounded"
              >
                {deleting ? 'Deleting...' : 'Confirm'}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDelete(false)}
                className="px-2 py-1 text-xs text-[#9499A6] hover:text-white"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#181A1F] hover:bg-red-500/15 text-red-300 border border-white/10 rounded-md"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-md p-3 text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Broadcast Scoreboard Header */}
      <div className="bg-[#181A1F] border border-white/10 rounded-lg p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#9499A6]">
              <span className="text-[#FF5A1F] font-medium">
                {game.competition || 'Regular Season'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{game.seasonLabel || workspace.career.currentSeasonLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{game.gameDate || 'Saved Matchup'}</span>
              <span aria-hidden="true">·</span>
              <span>{game.homeAway || 'Home'}</span>
              <span aria-hidden="true">·</span>
              <span>{game.started === false ? 'Bench' : 'Starter'}</span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
              {game.teamName || workspace.career.currentTeamName}{' '}
              <span className="text-[#696F7D] font-normal">
                {game.homeAway === 'Away' ? '@' : 'vs'}
              </span>{' '}
              {game.opponent}
            </h1>

            <div className="inline-flex items-center gap-2 text-[11px] text-[#696F7D]">
              {game.entrySource === 'screenshot' ? (
                <>
                  <Camera className="w-3.5 h-3.5 text-[#FF5A1F]" />
                  Imported via Screenshot Recognition
                </>
              ) : (
                <>
                  <FileEdit className="w-3.5 h-3.5 text-[#9499A6]" />
                  Manual Player Lock Entry
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-5 pt-4 md:pt-0 border-t md:border-t-0 border-white/[0.08]">
            <div className="text-right">
              <div className="text-[11px] uppercase tracking-wider text-[#696F7D]">
                Final Result
              </div>
              <div className="font-mono-tabular text-3xl sm:text-4xl font-bold text-white mt-0.5">
                <span className={game.result === 'W' ? 'text-emerald-400' : 'text-red-400'}>
                  {game.result}
                </span>{' '}
                {game.teamScore}–{game.opponentScore}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Player Box Score Strip */}
      <div className="bg-[#181A1F] border border-white/10 rounded-lg p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="font-display text-sm font-semibold text-white">Player Box Score</h2>
          <div className="flex items-center gap-3 text-xs">
            {derived.tripleDouble && (
              <span className="text-[#FF5A1F] font-semibold">Triple-Double</span>
            )}
            {!derived.tripleDouble && derived.doubleDouble && (
              <span className="text-[#FF5A1F] font-semibold">Double-Double</span>
            )}
            <span className="font-mono-tabular text-[#9499A6]">
              PTS/MIN: <strong className="text-white">{derived.pointsPerMinute.toFixed(2)}</strong>
            </span>
            <span className="font-mono-tabular text-[#9499A6]">
              EFF: <strong className="text-white">{derived.efficiency}</strong>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-5 sm:grid-cols-10 gap-3 pt-3 border-t border-white/[0.06]">
          {[
            { label: 'MIN', val: game.minutes },
            { label: 'PTS', val: game.points, highlight: true },
            { label: 'REB', val: game.rebounds },
            { label: 'OREB', val: game.offRebounds ?? 0 },
            { label: 'DREB', val: game.defRebounds ?? game.rebounds },
            { label: 'AST', val: game.assists },
            { label: 'STL', val: game.steals ?? 0 },
            { label: 'BLK', val: game.blocks ?? 0 },
            { label: 'TOV', val: game.turnovers ?? 0 },
            { label: 'PF', val: game.fouls ?? 0 },
          ].map((stat) => (
            <div key={stat.label} className="bg-[#121316] border border-white/[0.06] rounded-md p-3 text-center">
              <div className="text-[10px] text-[#696F7D]">{stat.label}</div>
              <div
                className={`font-mono-tabular text-lg font-semibold mt-0.5 ${
                  stat.highlight ? 'text-[#FF5A1F]' : 'text-white'
                }`}
              >
                {stat.val}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Shooting Splits + Performance Summary & XP Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-[#181A1F] border border-white/10 rounded-lg p-5 space-y-5">
          <h2 className="font-display text-sm font-semibold text-white">Shooting Splits</h2>

          <div className="space-y-4">
            {[
              {
                label: 'Field Goals (FG)',
                made: game.fgm ?? 0,
                att: game.fga ?? 0,
                pct: derived.fgPct,
              },
              {
                label: 'Three-Pointers (3PT)',
                made: game.tpm ?? 0,
                att: game.tpa ?? 0,
                pct: derived.threePct,
              },
              {
                label: 'Free Throws (FT)',
                made: game.ftm ?? 0,
                att: game.fta ?? 0,
                pct: derived.ftPct,
              },
            ].map((split) => (
              <div key={split.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#9499A6]">{split.label}</span>
                  <span className="font-mono-tabular text-white font-medium">
                    {split.made}-{split.att} ({split.pct.toFixed(1)}%)
                  </span>
                </div>
                <div className="h-2 bg-[#121316] rounded-sm overflow-hidden border border-white/[0.06]">
                  <div
                    className="h-full bg-[#FF5A1F]"
                    style={{ width: `${Math.min(100, split.pct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-white/[0.06] space-y-2">
            <h3 className="text-xs font-medium text-[#9499A6]">Performance Summary</h3>
            <p className="text-xs text-[#F5F6F8] leading-relaxed">{summaryText}</p>
            {game.notes && (
              <p className="text-xs text-[#9499A6] italic border-l-2 border-[#FF5A1F] pl-3 mt-2">
                {game.notes}
              </p>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-6">
          {/* XP Breakdown */}
          <div className="bg-[#181A1F] border border-white/10 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-[#FF5A1F]" />
                <h2 className="font-display text-sm font-semibold text-white">
                  XP Award Breakdown
                </h2>
              </div>
              <span className="font-mono-tabular text-lg font-bold text-[#FF5A1F]">
                +{game.xpEarned} XP
              </span>
            </div>

            {bd ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-white/[0.06]">
                {[
                  { label: 'Game Played Base', val: bd.base },
                  { label: 'Scoring (net TOV)', val: bd.scoring },
                  { label: 'Rebounding', val: bd.rebounding },
                  { label: 'Playmaking', val: bd.playmaking },
                  { label: 'Defense (STL/BLK)', val: bd.defense },
                  { label: 'Win Bonus', val: bd.winBonus },
                  { label: 'Milestones', val: bd.milestones },
                  { label: 'Career Records', val: bd.records },
                ].map((item) => (
                  <div key={item.label} className="bg-[#121316] border border-white/[0.06] rounded-md p-3">
                    <div className="text-[11px] text-[#696F7D]">{item.label}</div>
                    <div className="font-mono-tabular text-sm font-semibold text-white mt-0.5">
                      +{item.val}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#9499A6]">
                Total XP awarded for this matchup: +{game.xpEarned} XP.
              </p>
            )}
          </div>

          {/* Personal Records & Milestones */}
          <div className="bg-[#181A1F] border border-white/10 rounded-lg p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-[#FF5A1F]" />
              <h2 className="font-display text-sm font-semibold text-white">
                Personal Records & Milestones
              </h2>
            </div>

            {recordsAchieved.length === 0 ? (
              <p className="text-xs text-[#696F7D]">
                No new career highs or milestone badges triggered in this game.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {recordsAchieved.map((rec) => (
                  <div
                    key={rec}
                    className="bg-[#121316] border border-[#FF5A1F]/30 rounded-md px-3.5 py-2.5 text-xs text-white font-medium"
                  >
                    {rec}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <GameEntryModal
        open={editOpen}
        initialMode="manual"
        editingGame={game}
        onClose={() => setEditOpen(false)}
      />
    </div>
  );
}
