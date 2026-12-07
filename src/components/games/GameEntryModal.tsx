import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Loader2,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCareer } from '../../context/CareerContext';
import { extractBoxScoreFromScreenshot } from '../../services/boxScoreRecognitionService';
import {
  ExtractedBoxScore,
  GameEntryInput,
  GameEntrySource,
  GameRecord,
} from '../../types/career';
import { generateSafeId } from '../../utils/careerHelpers';
import {
  computeGameMetrics,
  getBrokenRecordLabels,
  validateGameEntry,
} from '../../utils/statisticsEngine';
import { calculateGameXp } from '../../utils/xpEngine';

interface GameEntryModalProps {
  open: boolean;
  initialMode?: 'manual' | 'screenshot';
  editingGame?: GameRecord | null;
  onClose: () => void;
  onSaved?: (saved: GameRecord) => void;
}

interface FormDraft {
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
  teamScore: string;
  opponentScore: string;
  minutes: string;
  points: string;
  offRebounds: string;
  defRebounds: string;
  assists: string;
  steals: string;
  blocks: string;
  turnovers: string;
  fouls: string;
  fgm: string;
  fga: string;
  tpm: string;
  tpa: string;
  ftm: string;
  fta: string;
  notes: string;
}

const COMPETITION_PRESETS = [
  'Regular Season',
  'Playoffs',
  'Tournament',
  'Showcase',
  'Summer League',
  'Scrimmage',
];

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function numOrBlank(val: number | null | undefined): string {
  return val === null || val === undefined ? '' : String(val);
}

function parseIntField(raw: string): number {
  if (raw.trim() === '') return NaN;
  const n = Number(raw);
  return Number.isInteger(n) ? n : NaN;
}

export function GameEntryModal({
  open,
  initialMode = 'manual',
  editingGame = null,
  onClose,
  onSaved,
}: GameEntryModalProps) {
  const { user } = useAuth();
  const { workspace, logGame, editGame } = useCareer();

  const [mode, setMode] = useState<'manual' | 'screenshot'>(initialMode);
  const [entrySource, setEntrySource] = useState<GameEntrySource>('manual');
  const [preallocatedId, setPreallocatedId] = useState<string>(() => generateSafeId('gm'));

  const [draft, setDraft] = useState<FormDraft>(() => ({
    gameDate: todayIso(),
    opponent: '',
    teamId: '',
    teamName: '',
    competition: 'Regular Season',
    seasonId: '',
    seasonLabel: '',
    homeAway: 'Home',
    started: true,
    result: 'W',
    teamScore: '',
    opponentScore: '',
    minutes: '',
    points: '',
    offRebounds: '0',
    defRebounds: '',
    assists: '',
    steals: '',
    blocks: '',
    turnovers: '',
    fouls: '',
    fgm: '',
    fga: '',
    tpm: '',
    tpa: '',
    ftm: '',
    fta: '',
    notes: '',
  }));

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Screenshot OCR state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extractedMeta, setExtractedMeta] = useState<ExtractedBoxScore | null>(null);
  const [needsReviewFields, setNeedsReviewFields] = useState<Set<string>>(new Set());

  const wasOpenRef = useRef(false);
  const prevEditingIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      prevEditingIdRef.current = null;
      return;
    }
    if (!workspace) return;

    const currentEditingId = editingGame?.id ?? null;
    if (wasOpenRef.current && prevEditingIdRef.current === currentEditingId) {
      return;
    }
    wasOpenRef.current = true;
    prevEditingIdRef.current = currentEditingId;

    const defaultSeason = workspace.currentSeason || workspace.seasons[0];
    const defaultTeam = workspace.currentTeam || workspace.teams[0];

    setErrors({});
    setSubmitError(null);
    setExtractError(null);
    setExtractedMeta(null);
    setNeedsReviewFields(new Set());
    setScreenshotFile(null);

    if (editingGame) {
      setMode('manual');
      setEntrySource(editingGame.entrySource || 'manual');
      setPreallocatedId(editingGame.id);
      const offReb = editingGame.offRebounds ?? 0;
      const defReb = editingGame.defRebounds ?? Math.max(0, editingGame.rebounds - offReb);

      setDraft({
        gameDate: editingGame.gameDate || todayIso(),
        opponent: editingGame.opponent,
        teamId: editingGame.teamId || defaultTeam?.id || '',
        teamName: editingGame.teamName || defaultTeam?.name || workspace.career.currentTeamName,
        competition: editingGame.competition || 'Regular Season',
        seasonId: editingGame.seasonId || defaultSeason?.id || '',
        seasonLabel: editingGame.seasonLabel || defaultSeason?.label || workspace.career.currentSeasonLabel,
        homeAway: editingGame.homeAway || 'Home',
        started: editingGame.started !== false,
        result: editingGame.result,
        teamScore: String(editingGame.teamScore),
        opponentScore: String(editingGame.opponentScore),
        minutes: String(editingGame.minutes),
        points: String(editingGame.points),
        offRebounds: String(offReb),
        defRebounds: String(defReb),
        assists: String(editingGame.assists),
        steals: String(editingGame.steals ?? 0),
        blocks: String(editingGame.blocks ?? 0),
        turnovers: String(editingGame.turnovers ?? 0),
        fouls: String(editingGame.fouls ?? 0),
        fgm: String(editingGame.fgm ?? 0),
        fga: String(editingGame.fga ?? 0),
        tpm: String(editingGame.tpm ?? 0),
        tpa: String(editingGame.tpa ?? 0),
        ftm: String(editingGame.ftm ?? 0),
        fta: String(editingGame.fta ?? 0),
        notes: editingGame.notes || '',
      });
    } else {
      setMode(initialMode);
      setEntrySource(initialMode === 'screenshot' ? 'screenshot' : 'manual');
      setPreallocatedId(generateSafeId('gm'));
      setDraft({
        gameDate: todayIso(),
        opponent: '',
        teamId: defaultTeam?.id || '',
        teamName: defaultTeam?.name || workspace.career.currentTeamName,
        competition: 'Regular Season',
        seasonId: defaultSeason?.id || '',
        seasonLabel: defaultSeason?.label || workspace.career.currentSeasonLabel,
        homeAway: 'Home',
        started: true,
        result: 'W',
        teamScore: '',
        opponentScore: '',
        minutes: '',
        points: '',
        offRebounds: '0',
        defRebounds: '0',
        assists: '0',
        steals: '0',
        blocks: '0',
        turnovers: '0',
        fouls: '0',
        fgm: '0',
        fga: '0',
        tpm: '0',
        tpa: '0',
        ftm: '0',
        fta: '0',
        notes: '',
      });
    }
  }, [open, initialMode, editingGame, workspace]);

  useEffect(() => {
    if (!screenshotFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(screenshotFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [screenshotFile]);

  const numericInput: GameEntryInput | null = useMemo(() => {
    if (!workspace) return null;
    const safeInt = (v: string, fallback = 0) => {
      const parsed = parseIntField(v);
      return Number.isNaN(parsed) ? fallback : parsed;
    };

    return {
      gameDate: draft.gameDate,
      opponent: draft.opponent,
      teamId: draft.teamId,
      teamName: draft.teamName,
      competition: draft.competition,
      seasonId: draft.seasonId,
      seasonLabel: draft.seasonLabel,
      homeAway: draft.homeAway,
      started: draft.started,
      result: draft.result,
      teamScore: safeInt(draft.teamScore),
      opponentScore: safeInt(draft.opponentScore),
      minutes: safeInt(draft.minutes),
      points: safeInt(draft.points),
      offRebounds: safeInt(draft.offRebounds),
      defRebounds: safeInt(draft.defRebounds),
      assists: safeInt(draft.assists),
      steals: safeInt(draft.steals),
      blocks: safeInt(draft.blocks),
      turnovers: safeInt(draft.turnovers),
      fouls: safeInt(draft.fouls),
      fgm: safeInt(draft.fgm),
      fga: safeInt(draft.fga),
      tpm: safeInt(draft.tpm),
      tpa: safeInt(draft.tpa),
      ftm: safeInt(draft.ftm),
      fta: safeInt(draft.fta),
      entrySource,
      notes: draft.notes,
    };
  }, [draft, entrySource, workspace]);

  const livePreview = useMemo(() => {
    if (!numericInput || !workspace) return null;
    const derived = computeGameMetrics(numericInput);
    const otherGames = editingGame
      ? workspace.games.filter((g) => g.id !== editingGame.id)
      : workspace.games;

    const tempGame: GameRecord = {
      id: preallocatedId,
      careerId: workspace.career.id,
      ownerId: workspace.career.ownerId,
      seasonId: numericInput.seasonId,
      opponent: numericInput.opponent || 'Opponent',
      result: numericInput.result,
      teamScore: numericInput.teamScore,
      opponentScore: numericInput.opponentScore,
      minutes: numericInput.minutes,
      points: numericInput.points,
      rebounds: derived.rebounds,
      assists: numericInput.assists,
      steals: numericInput.steals,
      blocks: numericInput.blocks,
      efficiency: derived.efficiency,
      xpEarned: 0,
    };
    const broken = getBrokenRecordLabels(tempGame, otherGames);
    const xp = calculateGameXp(
      {
        minutes: numericInput.minutes,
        points: numericInput.points,
        rebounds: derived.rebounds,
        assists: numericInput.assists,
        steals: numericInput.steals,
        blocks: numericInput.blocks,
        turnovers: numericInput.turnovers,
        result: numericInput.result,
        doubleDouble: derived.doubleDouble,
        tripleDouble: derived.tripleDouble,
      },
      {
        isFirstGame: otherGames.length === 0,
        brokenRecordCount: broken.length,
      },
    );
    return { derived, xp, broken };
  }, [numericInput, workspace, editingGame, preallocatedId]);

  if (!open || !workspace) return null;

  const updateField = <K extends keyof FormDraft>(key: K, value: FormDraft[K]) => {
    setDraft((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'teamScore' || key === 'opponentScore') {
        const ts = parseIntField(key === 'teamScore' ? String(value) : next.teamScore);
        const os = parseIntField(key === 'opponentScore' ? String(value) : next.opponentScore);
        if (!Number.isNaN(ts) && !Number.isNaN(os) && ts !== os) {
          next.result = ts > os ? 'W' : 'L';
        }
      }
      return next;
    });
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
    setNeedsReviewFields((prev) => {
      if (!prev.has(key)) return prev;
      const copy = new Set(prev);
      copy.delete(key);
      return copy;
    });
  };

  const handleSyncPointsFromShots = () => {
    const fgm = parseIntField(draft.fgm) || 0;
    const tpm = parseIntField(draft.tpm) || 0;
    const ftm = parseIntField(draft.ftm) || 0;
    const calc = Math.max(0, (fgm - tpm) * 2 + tpm * 3 + ftm);
    updateField('points', String(calc));
  };

  const handleAnalyzeScreenshot = async () => {
    if (!user || !screenshotFile) return;
    setExtracting(true);
    setExtractError(null);

    try {
      const playerFullName = `${workspace.career.playerSummary.firstName} ${workspace.career.playerSummary.lastName}`;
      const extracted = await extractBoxScoreFromScreenshot(user, screenshotFile, playerFullName);
      setExtractedMeta(extracted);
      setEntrySource('screenshot');

      const missingSet = new Set<string>();
      const checkBlank = (fieldKey: string, val: unknown) => {
        if (val === null || val === undefined || val === '') {
          missingSet.add(fieldKey);
        }
      };

      checkBlank('opponent', extracted.opponent);
      checkBlank('teamScore', extracted.teamScore);
      checkBlank('opponentScore', extracted.opponentScore);
      checkBlank('minutes', extracted.minutes);
      checkBlank('points', extracted.points);
      checkBlank('assists', extracted.assists);
      checkBlank('steals', extracted.steals);
      checkBlank('blocks', extracted.blocks);
      checkBlank('turnovers', extracted.turnovers);
      checkBlank('fouls', extracted.fouls);
      checkBlank('fgm', extracted.fgm);
      checkBlank('fga', extracted.fga);
      checkBlank('tpm', extracted.tpm);
      checkBlank('tpa', extracted.tpa);
      checkBlank('ftm', extracted.ftm);
      checkBlank('fta', extracted.fta);

      let offRebStr = numOrBlank(extracted.offRebounds);
      let defRebStr = numOrBlank(extracted.defRebounds);
      if (
        extracted.offRebounds === null &&
        extracted.defRebounds === null &&
        extracted.totalRebounds !== null
      ) {
        offRebStr = '0';
        defRebStr = String(extracted.totalRebounds);
        missingSet.add('offRebounds');
      } else {
        checkBlank('offRebounds', extracted.offRebounds);
        checkBlank('defRebounds', extracted.defRebounds);
      }

      const inferredResult: 'W' | 'L' =
        extracted.result ||
        (extracted.teamScore !== null &&
        extracted.opponentScore !== null &&
        extracted.teamScore < extracted.opponentScore
          ? 'L'
          : 'W');

      setDraft((prev) => ({
        ...prev,
        gameDate: extracted.gameDate || prev.gameDate,
        opponent: extracted.opponent || '',
        teamName: extracted.teamName || prev.teamName,
        competition: extracted.competition || prev.competition,
        homeAway: extracted.homeAway || prev.homeAway,
        result: inferredResult,
        teamScore: numOrBlank(extracted.teamScore),
        opponentScore: numOrBlank(extracted.opponentScore),
        minutes: numOrBlank(extracted.minutes),
        points: numOrBlank(extracted.points),
        offRebounds: offRebStr,
        defRebounds: defRebStr,
        assists: numOrBlank(extracted.assists),
        steals: numOrBlank(extracted.steals),
        blocks: numOrBlank(extracted.blocks),
        turnovers: numOrBlank(extracted.turnovers),
        fouls: numOrBlank(extracted.fouls),
        fgm: numOrBlank(extracted.fgm),
        fga: numOrBlank(extracted.fga),
        tpm: numOrBlank(extracted.tpm),
        tpa: numOrBlank(extracted.tpa),
        ftm: numOrBlank(extracted.ftm),
        fta: numOrBlank(extracted.fta),
        notes: extracted.notes || prev.notes,
      }));

      setNeedsReviewFields(missingSet);
      setErrors({});
    } catch (err) {
      setExtractError(
        err instanceof Error ? err.message : 'Unable to extract box score from screenshot.',
      );
    } finally {
      setExtracting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const requiredNumeric: [keyof FormDraft, string][] = [
      ['teamScore', 'Team score'],
      ['opponentScore', 'Opponent score'],
      ['minutes', 'Minutes'],
      ['points', 'Points'],
      ['offRebounds', 'Offensive rebounds'],
      ['defRebounds', 'Defensive rebounds'],
      ['assists', 'Assists'],
      ['steals', 'Steals'],
      ['blocks', 'Blocks'],
      ['turnovers', 'Turnovers'],
      ['fouls', 'Fouls'],
      ['fgm', 'FGM'],
      ['fga', 'FGA'],
      ['tpm', '3PM'],
      ['tpa', '3PA'],
      ['ftm', 'FTM'],
      ['fta', 'FTA'],
    ];

    const missingErrors: Record<string, string> = {};
    for (const [key, label] of requiredNumeric) {
      const parsed = parseIntField(String(draft[key]));
      if (Number.isNaN(parsed)) {
        missingErrors[key] = `${label} is required (enter 0 if none).`;
      }
    }

    const input: GameEntryInput = {
      gameDate: draft.gameDate.trim(),
      opponent: draft.opponent.trim(),
      teamId: draft.teamId,
      teamName: draft.teamName.trim(),
      competition: draft.competition.trim(),
      seasonId: draft.seasonId,
      seasonLabel: draft.seasonLabel.trim(),
      homeAway: draft.homeAway,
      started: draft.started,
      result: draft.result,
      teamScore: parseIntField(draft.teamScore),
      opponentScore: parseIntField(draft.opponentScore),
      minutes: parseIntField(draft.minutes),
      points: parseIntField(draft.points),
      offRebounds: parseIntField(draft.offRebounds),
      defRebounds: parseIntField(draft.defRebounds),
      assists: parseIntField(draft.assists),
      steals: parseIntField(draft.steals),
      blocks: parseIntField(draft.blocks),
      turnovers: parseIntField(draft.turnovers),
      fouls: parseIntField(draft.fouls),
      fgm: parseIntField(draft.fgm),
      fga: parseIntField(draft.fga),
      tpm: parseIntField(draft.tpm),
      tpa: parseIntField(draft.tpa),
      ftm: parseIntField(draft.ftm),
      fta: parseIntField(draft.fta),
      entrySource,
      notes: draft.notes.trim(),
    };

    const validationErrors = { ...validateGameEntry(input), ...missingErrors };
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setSubmitError('Please review the highlighted fields before saving.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const saved = editingGame
        ? await editGame(editingGame, input)
        : await logGame(input, preallocatedId);
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to save game.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = (key: string) =>
    `w-full bg-[#121316] border rounded-md px-3 py-2 text-sm text-white font-mono-tabular focus:outline-none transition-colors ${
      errors[key]
        ? 'border-red-500/80 focus:border-red-400'
        : needsReviewFields.has(key)
          ? 'border-[#FF5A1F]/70 focus:border-[#FF5A1F]'
          : 'border-white/10 focus:border-[#FF5A1F]'
    }`;

  const textInputClass = (key: string) =>
    `w-full bg-[#121316] border rounded-md px-3 py-2 text-sm text-white focus:outline-none transition-colors ${
      errors[key]
        ? 'border-red-500/80 focus:border-red-400'
        : needsReviewFields.has(key)
          ? 'border-[#FF5A1F]/70 focus:border-[#FF5A1F]'
          : 'border-white/10 focus:border-[#FF5A1F]'
    }`;

  const ptsMismatch = (() => {
    const fgm = parseIntField(draft.fgm);
    const tpm = parseIntField(draft.tpm);
    const ftm = parseIntField(draft.ftm);
    const pts = parseIntField(draft.points);
    if ([fgm, tpm, ftm, pts].some((n) => Number.isNaN(n))) return null;
    if (fgm === 0 && tpm === 0 && ftm === 0) return null;
    const expected = (fgm - tpm) * 2 + tpm * 3 + ftm;
    return pts !== expected ? expected : null;
  })();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-entry-modal-title"
    >
      <div className="w-full max-w-5xl bg-[#181A1F] border border-white/10 rounded-lg shadow-2xl my-auto max-h-[92vh] flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 shrink-0">
          <div>
            <h2 id="game-entry-modal-title" className="font-display text-lg font-semibold text-white">
              {editingGame ? `Edit Game vs ${editingGame.opponent}` : 'Log Player Lock Game'}
            </h2>
            <p className="text-xs text-[#9499A6] mt-0.5">
              {workspace.career.playerSummary.firstName} {workspace.career.playerSummary.lastName} ·{' '}
              {workspace.career.currentTeamName}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {!editingGame && (
              <div className="inline-flex bg-[#121316] border border-white/10 rounded-md p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setMode('manual');
                    setEntrySource('manual');
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                    mode === 'manual' ? 'bg-[#FF5A1F] text-white' : 'text-[#9499A6] hover:text-white'
                  }`}
                >
                  Manual Entry
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('screenshot');
                    setEntrySource('screenshot');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                    mode === 'screenshot' ? 'bg-[#FF5A1F] text-white' : 'text-[#9499A6] hover:text-white'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" />
                  Screenshot AI
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="p-2 text-[#9499A6] hover:text-white rounded-md hover:bg-white/[0.06] transition-colors"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-6 flex-1">
          {/* Screenshot Recognition Panel */}
          {mode === 'screenshot' && !editingGame && (
            <div className="bg-[#121316] border border-white/10 rounded-lg p-4 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-sm font-medium text-white">
                    <Sparkles className="w-4 h-4 text-[#FF5A1F]" />
                    NBA 2K Box Score Screenshot Recognition
                  </div>
                  <p className="text-xs text-[#9499A6] mt-0.5">
                    Upload a box score or player stats screenshot. Missing or unclear values remain blank for manual review before saving.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setScreenshotFile(f);
                      setExtractError(null);
                      setExtractedMeta(null);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium bg-[#181A1F] hover:bg-[#1F2229] text-white border border-white/10 rounded-md transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#9499A6]" />
                    {screenshotFile ? 'Change Image' : 'Select Screenshot'}
                  </button>
                  <button
                    type="button"
                    onClick={handleAnalyzeScreenshot}
                    disabled={!screenshotFile || extracting}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#FF5A1F] hover:bg-[#FF6E38] disabled:opacity-45 text-white rounded-md transition-colors"
                  >
                    {extracting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Extracting...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        Extract Stats
                      </>
                    )}
                  </button>
                </div>
              </div>

              {previewUrl && (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                  <div className="md:col-span-6 bg-[#0B0C0E] border border-white/10 rounded-md overflow-hidden">
                    <img
                      src={previewUrl}
                      alt="Uploaded NBA 2K box score preview"
                      className="w-full max-h-64 object-contain"
                    />
                  </div>
                  <div className="md:col-span-6 space-y-2.5 text-xs">
                    {extractedMeta ? (
                      <div className="bg-[#181A1F] border border-emerald-500/30 rounded-md p-3.5 space-y-2">
                        <div className="flex items-center gap-2 text-emerald-300 font-medium">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          Review Extracted Values Below
                        </div>
                        <p className="text-[#9499A6] leading-relaxed">
                          {extractedMeta.playerNameFound
                            ? `Detected player row: "${extractedMeta.playerNameFound}".`
                            : 'Player name was not clearly visible; matched primary box score row.'}{' '}
                          Fields highlighted in orange were unclear or missing in the screenshot and must be verified before saving.
                        </p>
                        <div className="text-[11px] text-[#696F7D]">
                          Not saved yet — confirm all numbers below and click Save Game.
                        </div>
                      </div>
                    ) : (
                      <div className="bg-[#181A1F] border border-white/10 rounded-md p-3.5 text-[#9499A6]">
                        Screenshot loaded ({screenshotFile?.name}). Click{' '}
                        <span className="text-white font-medium">Extract Stats</span> to populate visible box score fields.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {extractError && (
                <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-xs text-red-200">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{extractError}</span>
                </div>
              )}
            </div>
          )}

          {/* Section 1: Game Information */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9499A6]">
              Game Information
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div>
                <label className="block text-[11px] text-[#9499A6] mb-1">Game Date</label>
                <input
                  type="date"
                  value={draft.gameDate}
                  onChange={(e) => updateField('gameDate', e.target.value)}
                  className={textInputClass('gameDate')}
                />
                {errors.gameDate && <p className="text-[11px] text-red-400 mt-1">{errors.gameDate}</p>}
              </div>

              <div>
                <label className="block text-[11px] text-[#9499A6] mb-1">Opponent</label>
                <input
                  type="text"
                  placeholder="e.g. Oak Hill Academy"
                  maxLength={80}
                  value={draft.opponent}
                  onChange={(e) => updateField('opponent', e.target.value)}
                  className={textInputClass('opponent')}
                />
                {errors.opponent && <p className="text-[11px] text-red-400 mt-1">{errors.opponent}</p>}
              </div>

              <div>
                <label className="block text-[11px] text-[#9499A6] mb-1">Your Team</label>
                {workspace.teams.length > 1 ? (
                  <select
                    value={draft.teamId}
                    onChange={(e) => {
                      const t = workspace.teams.find((tm) => tm.id === e.target.value);
                      updateField('teamId', e.target.value);
                      if (t) updateField('teamName', t.name);
                    }}
                    className={textInputClass('teamName')}
                  >
                    {workspace.teams.map((tm) => (
                      <option key={tm.id} value={tm.id}>
                        {tm.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    maxLength={80}
                    value={draft.teamName}
                    onChange={(e) => updateField('teamName', e.target.value)}
                    className={textInputClass('teamName')}
                  />
                )}
                {errors.teamName && <p className="text-[11px] text-red-400 mt-1">{errors.teamName}</p>}
              </div>

              <div>
                <label className="block text-[11px] text-[#9499A6] mb-1">Season</label>
                <select
                  value={draft.seasonId}
                  onChange={(e) => {
                    const s = workspace.seasons.find((ssn) => ssn.id === e.target.value);
                    updateField('seasonId', e.target.value);
                    if (s) updateField('seasonLabel', s.label);
                  }}
                  className={textInputClass('seasonId')}
                >
                  {workspace.seasons.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label} ({s.stage})
                    </option>
                  ))}
                </select>
                {errors.seasonId && <p className="text-[11px] text-red-400 mt-1">{errors.seasonId}</p>}
              </div>

              <div>
                <label className="block text-[11px] text-[#9499A6] mb-1">Competition</label>
                <input
                  list="competition-presets"
                  maxLength={40}
                  value={draft.competition}
                  onChange={(e) => updateField('competition', e.target.value)}
                  className={textInputClass('competition')}
                />
                <datalist id="competition-presets">
                  {COMPETITION_PRESETS.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
                {errors.competition && <p className="text-[11px] text-red-400 mt-1">{errors.competition}</p>}
              </div>

              <div>
                <label className="block text-[11px] text-[#9499A6] mb-1">Location & Role</label>
                <div className="flex items-center gap-2">
                  <div className="grid grid-cols-2 flex-1 bg-[#121316] border border-white/10 rounded-md p-0.5">
                    {(['Home', 'Away'] as const).map((loc) => (
                      <button
                        key={loc}
                        type="button"
                        onClick={() => updateField('homeAway', loc)}
                        className={`py-1.5 text-xs font-medium rounded transition-colors ${
                          draft.homeAway === loc
                            ? 'bg-[#262932] text-white'
                            : 'text-[#696F7D] hover:text-white'
                        }`}
                      >
                        {loc}
                      </button>
                    ))}
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-xs text-[#F5F6F8] cursor-pointer px-2">
                    <input
                      type="checkbox"
                      checked={draft.started}
                      onChange={(e) => updateField('started', e.target.checked)}
                      className="accent-[#FF5A1F]"
                    />
                    Started
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                <div>
                  <label className="block text-[11px] text-[#9499A6] mb-1">Team Score</label>
                  <input
                    type="number"
                    min={0}
                    max={250}
                    placeholder="—"
                    value={draft.teamScore}
                    onChange={(e) => updateField('teamScore', e.target.value)}
                    className={inputClass('teamScore')}
                  />
                  {errors.teamScore && <p className="text-[11px] text-red-400 mt-1">{errors.teamScore}</p>}
                </div>
                <div>
                  <label className="block text-[11px] text-[#9499A6] mb-1">Opp Score</label>
                  <input
                    type="number"
                    min={0}
                    max={250}
                    placeholder="—"
                    value={draft.opponentScore}
                    onChange={(e) => updateField('opponentScore', e.target.value)}
                    className={inputClass('opponentScore')}
                  />
                  {errors.opponentScore && <p className="text-[11px] text-red-400 mt-1">{errors.opponentScore}</p>}
                </div>
                <div>
                  <label className="block text-[11px] text-[#9499A6] mb-1">Result</label>
                  <div className="grid grid-cols-2 bg-[#121316] border border-white/10 rounded-md p-0.5 h-[38px]">
                    {(['W', 'L'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => updateField('result', r)}
                        className={`text-xs font-semibold rounded transition-colors ${
                          draft.result === r
                            ? r === 'W'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-red-500/20 text-red-300'
                            : 'text-[#696F7D] hover:text-white'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                  {errors.result && <p className="text-[11px] text-red-400 mt-1">{errors.result}</p>}
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Box Score & Shooting */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9499A6]">
                Player Box Score
              </h3>
              {ptsMismatch !== null && (
                <button
                  type="button"
                  onClick={handleSyncPointsFromShots}
                  className="text-[11px] font-medium text-[#FF5A1F] hover:text-[#FF6E38]"
                >
                  Sync PTS to {ptsMismatch} (from FGM/3PM/FTM)
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-3">
              {(
                [
                  ['minutes', 'MIN', 70],
                  ['points', 'PTS', 150],
                  ['offRebounds', 'OREB', 30],
                  ['defRebounds', 'DREB', 40],
                  ['assists', 'AST', 50],
                  ['steals', 'STL', 25],
                  ['blocks', 'BLK', 25],
                  ['turnovers', 'TOV', 25],
                  ['fouls', 'PF', 6],
                ] as [keyof FormDraft, string, number][]
              ).map(([key, label, max]) => (
                <div key={key}>
                  <label className="block text-[11px] text-[#9499A6] mb-1">{label}</label>
                  <input
                    type="number"
                    min={0}
                    max={max}
                    placeholder="—"
                    value={String(draft[key])}
                    onChange={(e) => updateField(key, e.target.value)}
                    className={inputClass(key)}
                  />
                  {errors[key] && <p className="text-[10px] text-red-400 mt-1">{errors[key]}</p>}
                </div>
              ))}
            </div>

            {/* Shooting Splits Row */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-1">
              {(
                [
                  ['fgm', 'FGM', 80],
                  ['fga', 'FGA', 100],
                  ['tpm', '3PM', 40],
                  ['tpa', '3PA', 60],
                  ['ftm', 'FTM', 50],
                  ['fta', 'FTA', 60],
                ] as [keyof FormDraft, string, number][]
              ).map(([key, label, max]) => (
                <div key={key}>
                  <label className="block text-[11px] text-[#9499A6] mb-1">{label}</label>
                  <input
                    type="number"
                    min={0}
                    max={max}
                    placeholder="—"
                    value={String(draft[key])}
                    onChange={(e) => updateField(key, e.target.value)}
                    className={inputClass(key)}
                  />
                  {errors[key] && <p className="text-[10px] text-red-400 mt-1">{errors[key]}</p>}
                </div>
              ))}
            </div>

            <div>
              <label className="block text-[11px] text-[#9499A6] mb-1">Game Notes (Optional)</label>
              <input
                type="text"
                maxLength={240}
                placeholder="Matchup context, defensive assignment, or key play..."
                value={draft.notes}
                onChange={(e) => updateField('notes', e.target.value)}
                className={textInputClass('notes')}
              />
            </div>
          </div>

          {/* Live Calculated Metrics & XP Preview */}
          {livePreview && (
            <div className="bg-[#121316] border border-white/10 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-medium text-[#9499A6]">
                  Live Derived Analytics & XP Projection
                </span>
                <div className="flex items-center gap-3 text-xs">
                  {livePreview.derived.tripleDouble && (
                    <span className="text-[#FF5A1F] font-semibold">Triple-Double</span>
                  )}
                  {!livePreview.derived.tripleDouble && livePreview.derived.doubleDouble && (
                    <span className="text-[#FF5A1F] font-semibold">Double-Double</span>
                  )}
                  <span className="font-mono-tabular text-white font-semibold">
                    Projected +{livePreview.xp.total} XP
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 pt-2 border-t border-white/[0.06] text-xs">
                <div>
                  <div className="text-[11px] text-[#696F7D]">TOT REB</div>
                  <div className="font-mono-tabular text-sm font-semibold text-white">
                    {livePreview.derived.rebounds}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#696F7D]">FG%</div>
                  <div className="font-mono-tabular text-sm font-semibold text-white">
                    {livePreview.derived.fgPct.toFixed(1)}%
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#696F7D]">3P%</div>
                  <div className="font-mono-tabular text-sm font-semibold text-white">
                    {livePreview.derived.threePct.toFixed(1)}%
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#696F7D]">FT%</div>
                  <div className="font-mono-tabular text-sm font-semibold text-white">
                    {livePreview.derived.ftPct.toFixed(1)}%
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#696F7D]">PTS / MIN</div>
                  <div className="font-mono-tabular text-sm font-semibold text-white">
                    {livePreview.derived.pointsPerMinute.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#696F7D]">EFF</div>
                  <div className="font-mono-tabular text-sm font-semibold text-white">
                    {livePreview.derived.efficiency}
                  </div>
                </div>
              </div>

              {livePreview.broken.length > 0 && (
                <div className="text-[11px] text-[#FF5A1F] pt-1">
                  Personal records on pace: {livePreview.broken.join(' · ')}
                </div>
              )}
            </div>
          )}

          {submitError && (
            <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-xs text-red-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium bg-[#121316] hover:bg-[#1F2229] text-[#F5F6F8] border border-white/10 rounded-md transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-medium bg-[#FF5A1F] hover:bg-[#FF6E38] disabled:opacity-50 text-white rounded-md transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Saving Game...
                </>
              ) : editingGame ? (
                'Save Changes'
              ) : (
                'Confirm & Save Game'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
