import { useMemo, useState } from 'react';
import { BarChart3, History, Plus, Trophy } from 'lucide-react';
import { useCareer } from '../../context/CareerContext';
import { NavSectionId } from '../../types/career';
import {
  computeAggregateStats,
  computePersonalRecords,
} from '../../utils/statisticsEngine';

interface StatisticsPageProps {
  onNavigate: (id: NavSectionId) => void;
  onSelectGame: (gameId: string) => void;
}

export function StatisticsPage({ onNavigate, onSelectGame }: StatisticsPageProps) {
  const { workspace, loadingWorkspace } = useCareer();
  const [splitMode, setSplitMode] = useState<'averages' | 'totals'>('averages');

  const games = workspace?.games || [];
  const seasons = workspace?.seasons || [];
  const xpTransactions = workspace?.xpTransactions || [];

  const careerAgg = useMemo(() => computeAggregateStats(games), [games]);
  const personalRecords = useMemo(() => computePersonalRecords(games), [games]);

  const seasonRows = useMemo(() => {
    return seasons.map((s) => {
      const sGames = games.filter((g) => g.seasonId === s.id);
      return {
        season: s,
        agg: computeAggregateStats(sGames),
      };
    });
  }, [seasons, games]);

  if (loadingWorkspace && !workspace) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-24 bg-[#181A1F] border border-white/10 rounded-lg" />
        <div className="h-64 bg-[#181A1F] border border-white/10 rounded-lg" />
      </div>
    );
  }

  if (!workspace) {
    return (
      <div className="bg-[#181A1F] border border-white/10 rounded-lg p-8 text-center space-y-4 max-w-xl mx-auto">
        <h1 className="font-display text-xl font-semibold text-white">No Active Career</h1>
        <p className="text-sm text-[#9499A6]">
          Create or select a career to view season splits, career totals, and XP history.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('create-player')}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#FF5A1F] hover:bg-[#FF6E38] text-white rounded-md"
        >
          <Plus className="w-4 h-4" />
          Create Player
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-[#9499A6]">
            {workspace.career.playerSummary.firstName} {workspace.career.playerSummary.lastName} ·{' '}
            {workspace.career.currentStage} Analytics
          </p>
          <h1 className="font-display text-2xl font-semibold text-white tracking-tight mt-0.5">
            Career Statistics & Splits
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex bg-[#181A1F] border border-white/10 rounded-md p-0.5">
            {(['averages', 'totals'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setSplitMode(m)}
                className={`px-3 py-1.5 text-xs font-medium rounded capitalize transition-colors ${
                  splitMode === m ? 'bg-[#FF5A1F] text-white' : 'text-[#9499A6] hover:text-white'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('play')}
            className="px-3.5 py-2 text-xs font-medium bg-[#181A1F] hover:bg-[#1F2229] text-white border border-white/10 rounded-md"
          >
            Open Game Center
          </button>
        </div>
      </div>

      {/* Season-by-Season & Career Splits Table */}
      <div className="bg-[#181A1F] border border-white/10 rounded-lg p-5 space-y-4">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-[#FF5A1F]" />
          <h2 className="font-display text-sm font-semibold text-white">
            {splitMode === 'averages' ? 'Per-Game Averages by Season' : 'Cumulative Totals by Season'}
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/[0.08] text-[#696F7D]">
                <th className="py-2.5 pr-3 font-medium">Season</th>
                <th className="py-2.5 pr-3 font-medium">Team</th>
                <th className="py-2.5 px-2 font-medium text-right">GP</th>
                <th className="py-2.5 px-2 font-medium text-right">GS</th>
                <th className="py-2.5 px-2 font-medium text-right">W-L</th>
                <th className="py-2.5 px-2 font-medium text-right">MIN</th>
                <th className="py-2.5 px-2 font-medium text-right">PTS</th>
                <th className="py-2.5 px-2 font-medium text-right">REB</th>
                <th className="py-2.5 px-2 font-medium text-right">AST</th>
                <th className="py-2.5 px-2 font-medium text-right">STL</th>
                <th className="py-2.5 px-2 font-medium text-right">BLK</th>
                <th className="py-2.5 px-2 font-medium text-right">FG%</th>
                <th className="py-2.5 px-2 font-medium text-right">3P%</th>
                <th className="py-2.5 px-2 font-medium text-right">FT%</th>
                <th className="py-2.5 pl-2 font-medium text-right">EFF</th>
              </tr>
            </thead>
            <tbody>
              {seasonRows.map(({ season, agg }) => (
                <tr key={season.id} className="border-b border-white/[0.05]">
                  <td className="py-3 pr-3 font-medium text-white whitespace-nowrap">
                    {season.label}
                  </td>
                  <td className="py-3 pr-3 text-[#9499A6] whitespace-nowrap">{season.teamName}</td>
                  <td className="py-3 px-2 font-mono-tabular text-right text-white">{agg.gamesPlayed}</td>
                  <td className="py-3 px-2 font-mono-tabular text-right text-[#9499A6]">{agg.gamesStarted}</td>
                  <td className="py-3 px-2 font-mono-tabular text-right text-[#9499A6]">
                    {agg.wins}-{agg.losses}
                  </td>
                  <td className="py-3 px-2 font-mono-tabular text-right text-[#9499A6]">
                    {splitMode === 'averages'
                      ? agg.gamesPlayed > 0
                        ? (agg.totals.minutes / agg.gamesPlayed).toFixed(1)
                        : '0.0'
                      : agg.totals.minutes}
                  </td>
                  <td className="py-3 px-2 font-mono-tabular text-right text-white font-semibold">
                    {splitMode === 'averages' ? agg.ppg.toFixed(1) : agg.totals.points}
                  </td>
                  <td className="py-3 px-2 font-mono-tabular text-right text-[#9499A6]">
                    {splitMode === 'averages' ? agg.rpg.toFixed(1) : agg.totals.rebounds}
                  </td>
                  <td className="py-3 px-2 font-mono-tabular text-right text-[#9499A6]">
                    {splitMode === 'averages' ? agg.apg.toFixed(1) : agg.totals.assists}
                  </td>
                  <td className="py-3 px-2 font-mono-tabular text-right text-[#9499A6]">
                    {splitMode === 'averages' ? agg.spg.toFixed(1) : agg.totals.steals}
                  </td>
                  <td className="py-3 px-2 font-mono-tabular text-right text-[#9499A6]">
                    {splitMode === 'averages' ? agg.bpg.toFixed(1) : agg.totals.blocks}
                  </td>
                  <td className="py-3 px-2 font-mono-tabular text-right text-[#9499A6]">
                    {agg.fgPct.toFixed(1)}%
                  </td>
                  <td className="py-3 px-2 font-mono-tabular text-right text-[#9499A6]">
                    {agg.threePct.toFixed(1)}%
                  </td>
                  <td className="py-3 px-2 font-mono-tabular text-right text-[#9499A6]">
                    {agg.ftPct.toFixed(1)}%
                  </td>
                  <td className="py-3 pl-2 font-mono-tabular text-right text-[#FF5A1F]">
                    {agg.avgEfficiency.toFixed(1)}
                  </td>
                </tr>
              ))}
              {/* Career Totals/Averages Summary Row */}
              <tr className="bg-[#121316] font-semibold">
                <td className="py-3 pr-3 text-[#FF5A1F]">Career</td>
                <td className="py-3 pr-3 text-[#9499A6]">All Stages</td>
                <td className="py-3 px-2 font-mono-tabular text-right text-white">
                  {careerAgg.gamesPlayed}
                </td>
                <td className="py-3 px-2 font-mono-tabular text-right text-[#9499A6]">
                  {careerAgg.gamesStarted}
                </td>
                <td className="py-3 px-2 font-mono-tabular text-right text-[#9499A6]">
                  {careerAgg.wins}-{careerAgg.losses}
                </td>
                <td className="py-3 px-2 font-mono-tabular text-right text-[#9499A6]">
                  {splitMode === 'averages'
                    ? careerAgg.gamesPlayed > 0
                      ? (careerAgg.totals.minutes / careerAgg.gamesPlayed).toFixed(1)
                      : '0.0'
                    : careerAgg.totals.minutes}
                </td>
                <td className="py-3 px-2 font-mono-tabular text-right text-white">
                  {splitMode === 'averages' ? careerAgg.ppg.toFixed(1) : careerAgg.totals.points}
                </td>
                <td className="py-3 px-2 font-mono-tabular text-right text-white">
                  {splitMode === 'averages' ? careerAgg.rpg.toFixed(1) : careerAgg.totals.rebounds}
                </td>
                <td className="py-3 px-2 font-mono-tabular text-right text-white">
                  {splitMode === 'averages' ? careerAgg.apg.toFixed(1) : careerAgg.totals.assists}
                </td>
                <td className="py-3 px-2 font-mono-tabular text-right text-white">
                  {splitMode === 'averages' ? careerAgg.spg.toFixed(1) : careerAgg.totals.steals}
                </td>
                <td className="py-3 px-2 font-mono-tabular text-right text-white">
                  {splitMode === 'averages' ? careerAgg.bpg.toFixed(1) : careerAgg.totals.blocks}
                </td>
                <td className="py-3 px-2 font-mono-tabular text-right text-white">
                  {careerAgg.fgPct.toFixed(1)}%
                </td>
                <td className="py-3 px-2 font-mono-tabular text-right text-white">
                  {careerAgg.threePct.toFixed(1)}%
                </td>
                <td className="py-3 px-2 font-mono-tabular text-right text-white">
                  {careerAgg.ftPct.toFixed(1)}%
                </td>
                <td className="py-3 pl-2 font-mono-tabular text-right text-[#FF5A1F]">
                  {careerAgg.avgEfficiency.toFixed(1)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Career Highs + XP Transaction Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-[#181A1F] border border-white/10 rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#FF5A1F]" />
            <h2 className="font-display text-sm font-semibold text-white">
              Single-Game Career Highs
            </h2>
          </div>

          <div className="divide-y divide-white/[0.06]">
            {[
              { label: 'Points', rec: personalRecords.points },
              { label: 'Rebounds', rec: personalRecords.rebounds },
              { label: 'Assists', rec: personalRecords.assists },
              { label: 'Steals', rec: personalRecords.steals },
              { label: 'Blocks', rec: personalRecords.blocks },
              { label: '3-Pointers Made', rec: personalRecords.tpm },
              { label: 'Efficiency Rating', rec: personalRecords.efficiency },
              { label: 'Single-Game XP', rec: personalRecords.xpEarned },
            ].map((row) => (
              <div key={row.label} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div>
                  <div className="text-white font-medium">{row.label}</div>
                  {row.rec.game ? (
                    <button
                      type="button"
                      onClick={() => onSelectGame(row.rec.game!.id)}
                      className="text-[11px] text-[#696F7D] hover:text-[#FF5A1F]"
                    >
                      vs {row.rec.game.opponent} ({row.rec.game.gameDate || 'Saved'})
                    </button>
                  ) : (
                    <div className="text-[11px] text-[#696F7D]">No games logged</div>
                  )}
                </div>
                <span className="font-mono-tabular text-base font-semibold text-white">
                  {row.rec.game ? row.rec.value : '—'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#181A1F] border border-white/10 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#FF5A1F]" />
              <h2 className="font-display text-sm font-semibold text-white">
                XP Ledger & Audit Trail
              </h2>
            </div>
            <span className="font-mono-tabular text-xs text-white">
              Balance: {workspace.career.xpBalance.toLocaleString()} XP
            </span>
          </div>

          {xpTransactions.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#696F7D]">No XP transactions recorded.</p>
          ) : (
            <div className="divide-y divide-white/[0.06] max-h-96 overflow-y-auto pr-1">
              {xpTransactions.map((tx) => (
                <div key={tx.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="text-white font-medium truncate">{tx.source}</div>
                    {tx.notes && (
                      <div className="text-[11px] text-[#696F7D] mt-0.5 truncate">{tx.notes}</div>
                    )}
                  </div>
                  <span
                    className={`font-mono-tabular font-semibold shrink-0 ${
                      tx.amount >= 0 ? 'text-[#FF5A1F]' : 'text-red-400'
                    }`}
                  >
                    {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} XP
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
