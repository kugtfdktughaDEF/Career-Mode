import React, { useMemo, useState } from 'react';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import { useCareer } from '../../context/CareerContext';
import {
  AttributeRecord,
  CareerStage,
  CreatePlayerInput,
  DevelopmentProfile,
  DominantHand,
  NavSectionId,
  Position,
  SecondaryPosition,
} from '../../types/career';
import {
  ARCHETYPE_OPTIONS,
  DOMINANT_HANDS,
  HEIGHT_OPTIONS,
  POSITIONS,
  SECONDARY_POSITIONS,
  STAGE_DEFAULTS,
  STAGE_ORDER,
  validateCreatePlayerInput,
  WINGSPAN_OPTIONS,
} from '../../utils/careerHelpers';
import { resolveArchetypeDefinition } from '../../utils/archetypeEngine';
import {
  buildAttributeSeedMap,
  DEVELOPMENT_PROFILE_LIST,
} from '../../utils/developmentEngine';
import { computeWeightedOvrFromMap } from '../../utils/overallEngine';
import { PlayerPortrait } from '../ui/PlayerPortrait';

interface CreatePlayerPageProps {
  onNavigate: (id: NavSectionId) => void;
}

const INITIAL_FORM: CreatePlayerInput = {
  careerName: '',
  firstName: '',
  lastName: '',
  jerseyNumber: 1,
  position: 'PG',
  secondaryPosition: 'SG',
  height: "6'4\"",
  weight: 195,
  wingspan: "6'8\"",
  dominantHand: 'Right',
  country: 'United States',
  dateOfBirth: '2008-05-14',
  highSchool: 'Oakridge Prep',
  archetype: ARCHETYPE_OPTIONS.PG[0],
  startingStage: 'High School',
  developmentProfile: 'normal_developer',
};

export function CreatePlayerPage({ onNavigate }: CreatePlayerPageProps) {
  const { createCareer } = useCareer();
  const [form, setForm] = useState<CreatePlayerInput>(INITIAL_FORM);
  const [jerseyInput, setJerseyInput] = useState<string>(String(INITIAL_FORM.jerseyNumber));
  const [weightInput, setWeightInput] = useState<string>(String(INITIAL_FORM.weight));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const availableArchetypes = ARCHETYPE_OPTIONS[form.position];
  const stageDefaults = STAGE_DEFAULTS[form.startingStage];

  const previewBuild = useMemo(() => {
    const devProfile = form.developmentProfile || 'normal_developer';
    const seeds = buildAttributeSeedMap({
      position: form.position,
      archetypeName: form.archetype,
      startingStage: form.startingStage,
      developmentProfile: devProfile,
    });
    const curMap = Object.fromEntries(seeds.map((s) => [s.key, s.currentValue])) as Record<
      AttributeRecord['key'] & string,
      number
    >;
    const potMap = Object.fromEntries(seeds.map((s) => [s.key, s.potentialValue])) as Record<
      AttributeRecord['key'] & string,
      number
    >;
    const ovr = computeWeightedOvrFromMap(curMap, form.position, form.archetype);
    const potOvr = Math.max(ovr, computeWeightedOvrFromMap(potMap, form.position, form.archetype));
    const archDef = resolveArchetypeDefinition(form.archetype, form.position);
    const keySeeds = seeds.filter((s) => archDef.recommendedAttributes.includes(s.key));
    return { ovr, potOvr, archDef, keySeeds: keySeeds.slice(0, 6) };
  }, [form.position, form.archetype, form.startingStage, form.developmentProfile]);

  const handlePositionChange = (pos: Position) => {
    const nextArchetypes = ARCHETYPE_OPTIONS[pos];
    setForm((prev) => ({
      ...prev,
      position: pos,
      secondaryPosition: prev.secondaryPosition === pos ? 'None' : prev.secondaryPosition,
      archetype: nextArchetypes.includes(prev.archetype) ? prev.archetype : nextArchetypes[0],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const errors = validateCreatePlayerInput(form);
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      await createCareer(form);
      onNavigate('dashboard');
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to create career. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const previewName =
    form.firstName.trim() || form.lastName.trim()
      ? `${form.firstName.trim()} ${form.lastName.trim()}`.trim()
      : 'Prospect Name';

  const projectedTeam =
    form.startingStage === 'High School'
      ? form.highSchool.trim() || 'Prep Varsity'
      : form.startingStage === 'AAU'
        ? `${(form.highSchool.trim().split(' ')[0] || 'Metro')} Elite 17U`
        : form.startingStage === 'College'
          ? 'Uncommitted / Prospect Camp'
          : 'Free Agent / Summer Showcase';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-white tracking-tight">
          Create Player
        </h1>
        <p className="text-xs text-[#9499A6] mt-0.5">
          Configure prospect identity, measurables, archetype, and career entry stage.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Form Column */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          noValidate
          className="xl:col-span-8 bg-[#181A1F] border border-white/10 rounded-lg p-5 sm:p-6 space-y-6"
        >
          {submitError && (
            <div className="p-3.5 rounded-md bg-red-500/10 border border-red-500/30 flex items-start gap-2.5 text-xs text-red-200">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Section 1: Identity */}
          <div className="space-y-4">
            <h2 className="font-display text-sm font-semibold text-white pb-2 border-b border-white/[0.08]">
              01. Player & Save Identity
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-[#9499A6] mb-1.5" htmlFor="firstName">
                  First Name *
                </label>
                <input
                  id="firstName"
                  type="text"
                  maxLength={40}
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                  placeholder="Marcus"
                  className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm text-white placeholder:text-[#696F7D] focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
                />
                {fieldErrors.firstName && (
                  <p className="text-[11px] text-red-400 mt-1">{fieldErrors.firstName}</p>
                )}
              </div>

              <div>
                <label className="block text-xs text-[#9499A6] mb-1.5" htmlFor="lastName">
                  Last Name *
                </label>
                <input
                  id="lastName"
                  type="text"
                  maxLength={40}
                  value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                  placeholder="Vance"
                  className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm text-white placeholder:text-[#696F7D] focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
                />
                {fieldErrors.lastName && (
                  <p className="text-[11px] text-red-400 mt-1">{fieldErrors.lastName}</p>
                )}
              </div>

              <div>
                <label className="block text-xs text-[#9499A6] mb-1.5" htmlFor="jerseyNumber">
                  Jersey Number (0–99) *
                </label>
                <input
                  id="jerseyNumber"
                  type="number"
                  min={0}
                  max={99}
                  value={jerseyInput}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setJerseyInput(raw);
                    const parsed = raw.trim() === '' ? NaN : Number(raw);
                    setForm({ ...form, jerseyNumber: Number.isInteger(parsed) ? parsed : NaN });
                  }}
                  className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm font-mono-tabular text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
                />
                {fieldErrors.jerseyNumber && (
                  <p className="text-[11px] text-red-400 mt-1">{fieldErrors.jerseyNumber}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-[#9499A6] mb-1.5" htmlFor="careerName">
                  Career Save Title (Optional)
                </label>
                <input
                  id="careerName"
                  type="text"
                  maxLength={80}
                  value={form.careerName || ''}
                  onChange={(e) => setForm({ ...form, careerName: e.target.value })}
                  placeholder="Defaults to player name"
                  className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm text-white placeholder:text-[#696F7D] focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
                />
                {fieldErrors.careerName && (
                  <p className="text-[11px] text-red-400 mt-1">{fieldErrors.careerName}</p>
                )}
              </div>

              <div>
                <label className="block text-xs text-[#9499A6] mb-1.5" htmlFor="country">
                  Country *
                </label>
                <input
                  id="country"
                  type="text"
                  maxLength={64}
                  value={form.country}
                  onChange={(e) => setForm({ ...form, country: e.target.value })}
                  className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
                />
                {fieldErrors.country && (
                  <p className="text-[11px] text-red-400 mt-1">{fieldErrors.country}</p>
                )}
              </div>

              <div>
                <label className="block text-xs text-[#9499A6] mb-1.5" htmlFor="dateOfBirth">
                  Date of Birth *
                </label>
                <input
                  id="dateOfBirth"
                  type="date"
                  value={form.dateOfBirth}
                  onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                  className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm font-mono-tabular text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
                />
                {fieldErrors.dateOfBirth && (
                  <p className="text-[11px] text-red-400 mt-1">{fieldErrors.dateOfBirth}</p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#9499A6] mb-1.5" htmlFor="highSchool">
                High School *
              </label>
              <input
                id="highSchool"
                type="text"
                maxLength={80}
                value={form.highSchool}
                onChange={(e) => setForm({ ...form, highSchool: e.target.value })}
                placeholder="Oakridge Prep Academy"
                className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm text-white placeholder:text-[#696F7D] focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
              />
              {fieldErrors.highSchool && (
                <p className="text-[11px] text-red-400 mt-1">{fieldErrors.highSchool}</p>
              )}
            </div>
          </div>

          {/* Section 2: Position & Archetype */}
          <div className="space-y-4">
            <h2 className="font-display text-sm font-semibold text-white pb-2 border-b border-white/[0.08]">
              02. Position & Archetype
            </h2>

            <div className="space-y-2">
              <span className="block text-xs text-[#9499A6]">Primary Position *</span>
              <div className="grid grid-cols-5 gap-2">
                {POSITIONS.map((pos) => {
                  const active = form.position === pos.code;
                  return (
                    <button
                      key={pos.code}
                      type="button"
                      onClick={() => handlePositionChange(pos.code)}
                      className={`py-2.5 px-2 rounded-md border text-center transition-colors ${
                        active
                          ? 'bg-[#FF5A1F] border-[#FF5A1F] text-white'
                          : 'bg-[#121316] border-white/10 text-[#9499A6] hover:text-white'
                      }`}
                    >
                      <div className="font-mono-tabular text-sm font-semibold">{pos.code}</div>
                      <div className="text-[10px] opacity-80 truncate hidden sm:block">
                        {pos.label}
                      </div>
                    </button>
                  );
                })}
              </div>
              {fieldErrors.position && (
                <p className="text-[11px] text-red-400">{fieldErrors.position}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#9499A6] mb-1.5" htmlFor="secondaryPosition">
                  Secondary Position
                </label>
                <select
                  id="secondaryPosition"
                  value={form.secondaryPosition}
                  onChange={(e) =>
                    setForm({ ...form, secondaryPosition: e.target.value as SecondaryPosition })
                  }
                  className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
                >
                  {SECONDARY_POSITIONS.map((sp) => (
                    <option
                      key={sp}
                      value={sp}
                      disabled={sp === form.position}
                      className="bg-[#181A1F]"
                    >
                      {sp}
                    </option>
                  ))}
                </select>
                {fieldErrors.secondaryPosition && (
                  <p className="text-[11px] text-red-400 mt-1">{fieldErrors.secondaryPosition}</p>
                )}
              </div>

              <div>
                <label className="block text-xs text-[#9499A6] mb-1.5" htmlFor="archetype">
                  Player Archetype *
                </label>
                <select
                  id="archetype"
                  value={form.archetype}
                  onChange={(e) => setForm({ ...form, archetype: e.target.value })}
                  className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
                >
                  {availableArchetypes.map((arch) => (
                    <option key={arch} value={arch} className="bg-[#181A1F]">
                      {arch}
                    </option>
                  ))}
                </select>
                {fieldErrors.archetype && (
                  <p className="text-[11px] text-red-400 mt-1">{fieldErrors.archetype}</p>
                )}
              </div>
            </div>
          </div>

          {/* Section 3: Physical Measurables */}
          <div className="space-y-4">
            <h2 className="font-display text-sm font-semibold text-white pb-2 border-b border-white/[0.08]">
              03. Physical Measurables
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs text-[#9499A6] mb-1.5" htmlFor="height">
                  Height *
                </label>
                <select
                  id="height"
                  value={form.height}
                  onChange={(e) => setForm({ ...form, height: e.target.value })}
                  className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm font-mono-tabular text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
                >
                  {HEIGHT_OPTIONS.map((h) => (
                    <option key={h} value={h} className="bg-[#181A1F]">
                      {h}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#9499A6] mb-1.5" htmlFor="weight">
                  Weight (lbs) *
                </label>
                <input
                  id="weight"
                  type="number"
                  min={120}
                  max={400}
                  value={weightInput}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setWeightInput(raw);
                    const parsed = raw.trim() === '' ? NaN : Number(raw);
                    setForm({ ...form, weight: Number.isInteger(parsed) ? parsed : NaN });
                  }}
                  className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm font-mono-tabular text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
                />
                {fieldErrors.weight && (
                  <p className="text-[11px] text-red-400 mt-1">{fieldErrors.weight}</p>
                )}
              </div>

              <div>
                <label className="block text-xs text-[#9499A6] mb-1.5" htmlFor="wingspan">
                  Wingspan *
                </label>
                <select
                  id="wingspan"
                  value={form.wingspan}
                  onChange={(e) => setForm({ ...form, wingspan: e.target.value })}
                  className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm font-mono-tabular text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
                >
                  {WINGSPAN_OPTIONS.map((w) => (
                    <option key={w} value={w} className="bg-[#181A1F]">
                      {w}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#9499A6] mb-1.5" htmlFor="dominantHand">
                  Dominant Hand *
                </label>
                <select
                  id="dominantHand"
                  value={form.dominantHand}
                  onChange={(e) =>
                    setForm({ ...form, dominantHand: e.target.value as DominantHand })
                  }
                  className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
                >
                  {DOMINANT_HANDS.map((hand) => (
                    <option key={hand} value={hand} className="bg-[#181A1F]">
                      {hand}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Section 4: Career Starting Stage & Development Profile */}
          <div className="space-y-4">
            <h2 className="font-display text-sm font-semibold text-white pb-2 border-b border-white/[0.08]">
              04. Starting Stage & Development Profile
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {STAGE_ORDER.map((stage: CareerStage) => {
                const active = form.startingStage === stage;
                const cfg = STAGE_DEFAULTS[stage];
                return (
                  <button
                    key={stage}
                    type="button"
                    onClick={() => setForm({ ...form, startingStage: stage })}
                    className={`p-3.5 rounded-md border text-left transition-colors ${
                      active
                        ? 'bg-[#FF5A1F]/15 border-[#FF5A1F] text-white'
                        : 'bg-[#121316] border-white/10 text-[#9499A6] hover:text-white'
                    }`}
                  >
                    <div className="font-display text-sm font-semibold">{stage}</div>
                    <div className="text-[11px] font-mono-tabular text-[#9499A6] mt-1">
                      Tier Base ~{cfg.startingOverall} OVR
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2 pt-2">
              <label className="block text-xs text-[#9499A6]" htmlFor="developmentProfile">
                Development Trajectory Profile
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {DEVELOPMENT_PROFILE_LIST.filter((p) => p.id !== 'custom').map((prof) => {
                  const active = (form.developmentProfile || 'normal_developer') === prof.id;
                  return (
                    <button
                      key={prof.id}
                      type="button"
                      onClick={() =>
                        setForm({ ...form, developmentProfile: prof.id as DevelopmentProfile })
                      }
                      className={`p-3 rounded-md border text-left transition-colors ${
                        active
                          ? 'bg-[#FF5A1F]/15 border-[#FF5A1F] text-white'
                          : 'bg-[#121316] border-white/10 text-[#9499A6] hover:text-white'
                      }`}
                    >
                      <div className="text-xs font-semibold text-white">{prof.label}</div>
                      <div className="text-[11px] text-[#9499A6] mt-1 leading-snug">
                        {prof.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-white/[0.08] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="px-4 py-2.5 text-sm font-medium bg-[#121316] hover:bg-[#1F2229] text-[#9499A6] hover:text-white border border-white/10 rounded-md transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#FF5A1F] hover:bg-[#FF6E38] disabled:opacity-60 text-white rounded-md transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              {submitting ? 'Initializing Career...' : 'Create Career & Player'}
            </button>
          </div>
        </form>

        {/* Visual Player Profile Preview */}
        <aside className="xl:col-span-4 bg-[#181A1F] border border-white/10 rounded-lg overflow-hidden xl:sticky xl:top-20">
          <div className="relative h-28 bg-[#0B0C0E]">
            <img
              src="/src/assets/images/court_baseline_header_1796595803088.jpg"
              alt="Court header preview"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-55"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#181A1F] via-[#181A1F]/40 to-transparent" />
            <div className="absolute top-3 left-4 text-[11px] font-medium text-[#FF5A1F]">
              Scouting Profile Preview
            </div>
          </div>

          <div className="px-5 pb-6 -mt-10 relative space-y-5">
            <div className="flex items-end justify-between gap-4">
              <PlayerPortrait
                name={previewName}
                jerseyNumber={Number.isFinite(form.jerseyNumber) ? form.jerseyNumber : 0}
                size="lg"
              />
              <div className="text-right">
                <div className="text-[11px] text-[#696F7D]">Starting / Potential</div>
                <div className="font-mono-tabular text-2xl font-bold text-white leading-none mt-1">
                  {previewBuild.ovr}{' '}
                  <span className="text-sm font-medium text-[#FF5A1F]">
                    / {previewBuild.potOvr}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <h3 className="font-display text-xl font-semibold text-white truncate">
                {previewName}
              </h3>
              <p className="text-xs text-[#9499A6] mt-0.5">
                {form.position}
                {form.secondaryPosition !== 'None' ? ` / ${form.secondaryPosition}` : ''} ·{' '}
                {form.archetype}
              </p>
              <p className="text-[11px] text-[#696F7D] mt-1.5 leading-relaxed">
                {previewBuild.archDef.summary}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/[0.08] text-xs">
              <div>
                <div className="text-[11px] text-[#696F7D]">Height / Weight</div>
                <div className="font-mono-tabular text-white font-medium mt-0.5">
                  {form.height} · {Number.isFinite(form.weight) ? form.weight : 195} lbs
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#696F7D]">Wingspan / Hand</div>
                <div className="font-mono-tabular text-white font-medium mt-0.5">
                  {form.wingspan} · {form.dominantHand}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#696F7D]">Starting Stage</div>
                <div className="text-[#FF5A1F] font-medium mt-0.5">{form.startingStage}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#696F7D]">Initial Team</div>
                <div className="text-white font-medium mt-0.5 truncate">{projectedTeam}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#696F7D]">High School</div>
                <div className="text-white mt-0.5 truncate">
                  {form.highSchool.trim() || '—'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#696F7D]">Nationality</div>
                <div className="text-white mt-0.5 truncate">{form.country.trim() || '—'}</div>
              </div>
            </div>

            <div className="pt-3 border-t border-white/[0.08] space-y-2">
              <div className="flex items-center justify-between text-[11px] text-[#696F7D]">
                <span>Key Archetype Ratings</span>
                <span>CUR / POT</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 text-xs">
                {previewBuild.keySeeds.map((seed) => (
                  <div key={seed.key} className="flex items-center justify-between">
                    <span className="text-[#9499A6] truncate">{seed.label}</span>
                    <span className="font-mono-tabular text-white">
                      {seed.currentValue}{' '}
                      <span className="text-[#696F7D]">/ {seed.potentialValue}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
