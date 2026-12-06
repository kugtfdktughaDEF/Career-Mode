import { useState } from 'react';
import { Archive, Check, FolderOpen, Pencil, Plus, RotateCcw, Search, X } from 'lucide-react';
import { useCareer } from '../../context/CareerContext';
import { NavSectionId } from '../../types/career';
import { PlayerPortrait } from '../ui/PlayerPortrait';

interface MyCareersPageProps {
  onNavigate: (id: NavSectionId) => void;
}

export function MyCareersPage({ onNavigate }: MyCareersPageProps) {
  const {
    careers,
    activeCareerId,
    loadingCareers,
    selectCareer,
    renameCareerSave,
    archiveCareerSave,
  } = useCareer();

  const [tab, setTab] = useState<'active' | 'archived'>('active');
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const filtered = careers.filter((c) => {
    const matchesTab = tab === 'archived' ? c.archived : !c.archived;
    if (!matchesTab) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    const playerName = `${c.playerSummary.firstName} ${c.playerSummary.lastName}`.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      playerName.includes(q) ||
      c.currentTeamName.toLowerCase().includes(q) ||
      c.currentStage.toLowerCase().includes(q)
    );
  });

  const activeCount = careers.filter((c) => !c.archived).length;
  const archivedCount = careers.filter((c) => c.archived).length;

  const handleOpen = async (careerId: string) => {
    setBusyId(careerId);
    setActionError(null);
    try {
      await selectCareer(careerId);
      onNavigate('dashboard');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to switch career.');
    } finally {
      setBusyId(null);
    }
  };

  const startRename = (careerId: string, currentName: string) => {
    setEditingId(careerId);
    setDraftName(currentName);
    setActionError(null);
  };

  const submitRename = async (careerId: string) => {
    const trimmed = draftName.trim();
    if (!trimmed) {
      setActionError('Career name cannot be empty.');
      return;
    }
    if (trimmed.length > 80) {
      setActionError('Career name cannot exceed 80 characters.');
      return;
    }

    setBusyId(careerId);
    setActionError(null);
    try {
      await renameCareerSave(careerId, trimmed);
      setEditingId(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to rename career.');
    } finally {
      setBusyId(null);
    }
  };

  const handleArchiveToggle = async (careerId: string, archive: boolean) => {
    setBusyId(careerId);
    setActionError(null);
    try {
      await archiveCareerSave(careerId, archive);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update career status.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-white tracking-tight">
            My Careers
          </h1>
          <p className="text-xs text-[#9499A6] mt-0.5">
            Create, open, rename, and archive independent basketball career saves.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('create-player')}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#FF5A1F] hover:bg-[#FF6E38] text-white rounded-md transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          New Career Save
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-[#181A1F] border border-white/10 rounded-md self-start">
          <button
            type="button"
            onClick={() => setTab('active')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
              tab === 'active'
                ? 'bg-[#FF5A1F] text-white'
                : 'text-[#9499A6] hover:text-white'
            }`}
          >
            Active ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setTab('archived')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
              tab === 'archived'
                ? 'bg-[#FF5A1F] text-white'
                : 'text-[#9499A6] hover:text-white'
            }`}
          >
            Archived ({archivedCount})
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#696F7D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by player, save name, or team..."
            className="w-full bg-[#181A1F] border border-white/10 rounded-md pl-9 pr-3 py-2 text-xs text-white placeholder:text-[#696F7D] focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
          />
        </div>
      </div>

      {actionError && (
        <div className="p-3.5 rounded-md bg-red-500/10 border border-red-500/30 text-xs text-red-200">
          {actionError}
        </div>
      )}

      {loadingCareers ? (
        <div className="space-y-3 animate-pulse">
          <div className="h-24 bg-[#181A1F] border border-white/10 rounded-lg" />
          <div className="h-24 bg-[#181A1F] border border-white/10 rounded-lg" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-[#181A1F] border border-white/10 rounded-lg p-10 text-center space-y-3">
          <p className="text-sm font-medium text-white">
            {tab === 'active' ? 'No active careers found' : 'No archived careers'}
          </p>
          <p className="text-xs text-[#9499A6] max-w-md mx-auto leading-relaxed">
            {tab === 'active'
              ? 'Start a new basketball career by creating a custom player prospect.'
              : 'Archived career saves appear here and can be restored at any time.'}
          </p>
          {tab === 'active' && (
            <button
              type="button"
              onClick={() => onNavigate('create-player')}
              className="mt-2 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#FF5A1F] hover:bg-[#FF6E38] text-white rounded-md transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Create Player
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((career) => {
            const isCurrent = career.id === activeCareerId;
            const isEditing = editingId === career.id;
            const isBusy = busyId === career.id;
            const p = career.playerSummary;
            const playerFull = `${p.firstName} ${p.lastName}`;

            return (
              <div
                key={career.id}
                className={`bg-[#181A1F] border rounded-lg p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors ${
                  isCurrent ? 'border-[#FF5A1F]/60' : 'border-white/10'
                }`}
              >
                <div className="flex items-start sm:items-center gap-4 min-w-0">
                  <PlayerPortrait
                    src={p.portraitUrl}
                    name={playerFull}
                    jerseyNumber={p.jerseyNumber}
                    size="md"
                  />

                  <div className="min-w-0 space-y-1 flex-1">
                    {isEditing ? (
                      <div className="flex items-center gap-2 flex-wrap">
                        <input
                          type="text"
                          value={draftName}
                          onChange={(e) => setDraftName(e.target.value)}
                          maxLength={80}
                          autoFocus
                          className="bg-[#121316] border border-white/20 rounded px-2.5 py-1 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
                        />
                        <button
                          type="button"
                          onClick={() => void submitRename(career.id)}
                          disabled={isBusy}
                          className="p-1.5 bg-[#FF5A1F] text-white rounded hover:bg-[#FF6E38]"
                          aria-label="Save career name"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="p-1.5 bg-[#121316] text-[#9499A6] hover:text-white border border-white/10 rounded"
                          aria-label="Cancel rename"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="font-display text-base font-semibold text-white truncate">
                          {career.name}
                        </h2>
                        {isCurrent && (
                          <span className="text-[11px] font-medium text-[#FF5A1F]">
                            Active Save
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex items-center gap-2 text-xs text-[#9499A6] flex-wrap">
                      <span className="text-[#F5F6F8]">
                        {playerFull} · #{p.jerseyNumber} {p.position}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{career.currentStage}</span>
                      <span aria-hidden="true">·</span>
                      <span>{career.currentTeamName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{career.currentSeasonLabel}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between lg:justify-end gap-4 pt-3 lg:pt-0 border-t lg:border-t-0 border-white/[0.06] shrink-0">
                  <div className="flex items-center gap-5 text-xs">
                    <div>
                      <div className="text-[11px] text-[#696F7D]">OVR</div>
                      <div className="font-mono-tabular font-semibold text-white">
                        {career.overallRating}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#696F7D]">XP</div>
                      <div className="font-mono-tabular font-semibold text-white">
                        {career.xpBalance.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#696F7D]">GP</div>
                      <div className="font-mono-tabular font-semibold text-white">
                        {career.careerStatsSummary.gamesPlayed}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleOpen(career.id)}
                      disabled={isBusy}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#121316] hover:bg-[#1F2229] text-white border border-white/10 rounded-md transition-colors"
                    >
                      <FolderOpen className="w-3.5 h-3.5 text-[#FF5A1F]" />
                      Open
                    </button>

                    <button
                      type="button"
                      onClick={() => startRename(career.id, career.name)}
                      disabled={isBusy}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#121316] hover:bg-[#1F2229] text-[#9499A6] hover:text-white border border-white/10 rounded-md transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Rename
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleArchiveToggle(career.id, !career.archived)}
                      disabled={isBusy}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#121316] hover:bg-[#1F2229] text-[#9499A6] hover:text-white border border-white/10 rounded-md transition-colors"
                    >
                      {career.archived ? (
                        <>
                          <RotateCcw className="w-3.5 h-3.5" />
                          Restore
                        </>
                      ) : (
                        <>
                          <Archive className="w-3.5 h-3.5" />
                          Archive
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
