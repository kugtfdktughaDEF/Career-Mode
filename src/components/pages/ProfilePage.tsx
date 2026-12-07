import React, { useEffect, useState } from 'react';
import { Check, Save, Upload } from 'lucide-react';
import { useCareer } from '../../context/CareerContext';
import {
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
  WINGSPAN_OPTIONS,
} from '../../utils/careerHelpers';
import { PlayerPortrait } from '../ui/PlayerPortrait';

interface ProfilePageProps {
  onNavigate: (id: NavSectionId) => void;
}

export function ProfilePage({ onNavigate }: ProfilePageProps) {
  const { workspace, savePlayerBio, uploadPortrait } = useCareer();
  const career = workspace?.career;
  const player = workspace?.player;
  const attributes = workspace?.attributes || [];
  const badges = workspace?.badges || [];

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [jerseyInput, setJerseyInput] = useState('1');
  const [position, setPosition] = useState<Position>('PG');
  const [secondaryPosition, setSecondaryPosition] = useState<SecondaryPosition>('None');
  const [height, setHeight] = useState("6'4\"");
  const [weightInput, setWeightInput] = useState('195');
  const [wingspan, setWingspan] = useState("6'8\"");
  const [dominantHand, setDominantHand] = useState<DominantHand>('Right');
  const [country, setCountry] = useState('United States');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [highSchool, setHighSchool] = useState('');
  const [archetype, setArchetype] = useState('');

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!player) return;
    setFirstName(player.firstName);
    setLastName(player.lastName);
    setJerseyInput(String(player.jerseyNumber));
    setPosition(player.position);
    setSecondaryPosition(player.secondaryPosition);
    setHeight(player.height);
    setWeightInput(String(player.weight));
    setWingspan(player.wingspan);
    setDominantHand(player.dominantHand);
    setCountry(player.country);
    setDateOfBirth(player.dateOfBirth);
    setHighSchool(player.highSchool);
    setArchetype(player.archetype);
  }, [player]);

  if (!career || !player) {
    return (
      <div className="bg-[#181A1F] border border-white/10 rounded-lg p-10 text-center space-y-3">
        <h1 className="font-display text-xl font-semibold text-white">No Active Player</h1>
        <p className="text-xs text-[#9499A6]">
          Select or create a career to inspect and update player measurables.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('create-player')}
          className="px-4 py-2 text-xs font-medium bg-[#FF5A1F] hover:bg-[#FF6E38] text-white rounded-md"
        >
          Create Player
        </button>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedFlag(false);

    const parsedJersey = jerseyInput.trim() === '' ? NaN : Number(jerseyInput);
    const parsedWeight = weightInput.trim() === '' ? NaN : Number(weightInput);

    if (!firstName.trim() || !lastName.trim()) {
      setError('First and last name are required.');
      return;
    }
    if (!Number.isInteger(parsedJersey) || parsedJersey < 0 || parsedJersey > 99) {
      setError('Jersey number must be a whole number between 0 and 99.');
      return;
    }
    if (!Number.isInteger(parsedWeight) || parsedWeight < 120 || parsedWeight > 400) {
      setError('Weight must be a whole number between 120 and 400 lbs.');
      return;
    }
    if (secondaryPosition === position) {
      setError('Secondary position must differ from primary position.');
      return;
    }
    if (country.trim().length < 2) {
      setError('Country must be at least 2 characters.');
      return;
    }
    if (dateOfBirth.trim().length < 4) {
      setError('Provide a valid date of birth.');
      return;
    }
    if (highSchool.trim().length < 2) {
      setError('High school name must be at least 2 characters.');
      return;
    }
    if (archetype.trim().length < 2) {
      setError('Select a valid player archetype.');
      return;
    }

    setSaving(true);
    try {
      await savePlayerBio(career.id, player, {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        jerseyNumber: parsedJersey,
        position,
        secondaryPosition,
        height,
        weight: parsedWeight,
        wingspan,
        dominantHand,
        country: country.trim(),
        dateOfBirth: dateOfBirth.trim(),
        highSchool: highSchool.trim(),
        archetype: archetype.trim(),
      });
      setSavedFlag(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save player profile.');
    } finally {
      setSaving(false);
    }
  };

  const handlePortraitChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      await uploadPortrait(career.id, player, file);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload portrait image.');
    } finally {
      setUploading(false);
    }
  };

  const fullName = `${player.firstName} ${player.lastName}`;
  const baseChoices = ARCHETYPE_OPTIONS[position];
  const archetypeChoices =
    archetype && !baseChoices.includes(archetype) ? [archetype, ...baseChoices] : baseChoices;
  const topAttributes = [...attributes]
    .sort((a, b) => b.currentValue - a.currentValue)
    .slice(0, 6);
  const unlockedBadges = badges.filter((b) => b.tier !== 'Locked');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-white tracking-tight">
            Player Profile
          </h1>
          <p className="text-xs text-[#9499A6] mt-0.5">
            Biographical record, physical measurables, and progression identity.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('development')}
          className="px-3.5 py-2 text-xs font-medium bg-[#FF5A1F] hover:bg-[#FF6E38] text-white rounded-md transition-colors self-start sm:self-auto"
        >
          Open Development Engine
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-md bg-red-500/10 border border-red-500/30 text-xs text-red-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Portrait & Architecture */}
        <div className="xl:col-span-4 space-y-6">
          <div className="bg-[#181A1F] border border-white/10 rounded-lg p-6 space-y-5">
            <div className="flex items-center gap-4">
              <PlayerPortrait
                src={player.portraitUrl}
                name={fullName}
                jerseyNumber={player.jerseyNumber}
                size="xl"
              />
              <div className="min-w-0 space-y-1">
                <div className="text-xs text-[#FF5A1F] font-medium">
                  {career.currentStage} · {career.overallRating} OVR
                </div>
                <h2 className="font-display text-xl font-semibold text-white truncate">
                  {fullName}
                </h2>
                <p className="text-xs text-[#9499A6]">
                  {player.position} · {career.currentTeamName}
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between gap-3">
              <span className="text-xs text-[#9499A6]">Player Portrait (max 2 MB)</span>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#121316] hover:bg-[#1F2229] text-white border border-white/10 rounded-md cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5 text-[#FF5A1F]" />
                <span>{uploading ? 'Uploading...' : 'Upload Photo'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => void handlePortraitChange(e)}
                  disabled={uploading}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          {/* Top Attribute Architecture */}
          <div className="bg-[#181A1F] border border-white/10 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
              <h3 className="font-display text-sm font-semibold text-white">
                Top Attributes ({attributes.length})
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('development')}
                className="text-[11px] font-medium text-[#FF5A1F] hover:text-[#FF6E38]"
              >
                Inspect All →
              </button>
            </div>
            <div className="space-y-3">
              {topAttributes.map((attr) => (
                <div key={attr.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#9499A6]">{attr.label}</span>
                    <span className="font-mono-tabular text-white">
                      {attr.currentValue}{' '}
                      <span className="text-[#696F7D]">/ {attr.potentialValue ?? attr.maxCap}</span>
                    </span>
                  </div>
                  <div className="h-1.5 bg-[#0B0C0E] rounded-sm overflow-hidden">
                    <div
                      className="h-full bg-[#FF5A1F]"
                      style={{ width: `${attr.currentValue}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Active Badges Summary */}
          <div className="bg-[#181A1F] border border-white/10 rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
              <h3 className="font-display text-sm font-semibold text-white">
                Badges ({unlockedBadges.length} / {badges.length})
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('development')}
                className="text-[11px] font-medium text-[#FF5A1F] hover:text-[#FF6E38]"
              >
                Badge Lab →
              </button>
            </div>
            <div className="divide-y divide-white/[0.06]">
              {(unlockedBadges.length > 0 ? unlockedBadges : badges).slice(0, 6).map((b) => (
                <div key={b.id} className="py-2 flex items-center justify-between text-xs">
                  <span className="text-[#F5F6F8]">{b.name}</span>
                  <span className={b.tier === 'Locked' ? 'text-[#696F7D]' : 'text-[#FF5A1F] font-medium'}>
                    {b.tier}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Editable Bio Form */}
        <form
          onSubmit={(e) => void handleSave(e)}
          className="xl:col-span-8 bg-[#181A1F] border border-white/10 rounded-lg p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
            <h2 className="font-display text-base font-semibold text-white">
              Biographical & Physical Details
            </h2>
            {savedFlag && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
                <Check className="w-3.5 h-3.5" />
                Saved to Firestore
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-[#9499A6] mb-1.5">First Name</label>
              <input
                type="text"
                maxLength={40}
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9499A6] mb-1.5">Last Name</label>
              <input
                type="text"
                maxLength={40}
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9499A6] mb-1.5">Jersey Number</label>
              <input
                type="number"
                min={0}
                max={99}
                value={jerseyInput}
                onChange={(e) => setJerseyInput(e.target.value)}
                className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm font-mono-tabular text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-[#9499A6] mb-1.5">Primary Position</label>
              <select
                value={position}
                onChange={(e) => {
                  const nextPos = e.target.value as Position;
                  setPosition(nextPos);
                  if (secondaryPosition === nextPos) {
                    setSecondaryPosition('None');
                  }
                  if (!ARCHETYPE_OPTIONS[nextPos].includes(archetype)) {
                    setArchetype(ARCHETYPE_OPTIONS[nextPos][0]);
                  }
                }}
                className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
              >
                {POSITIONS.map((pos) => (
                  <option key={pos.code} value={pos.code} className="bg-[#181A1F]">
                    {pos.code} — {pos.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#9499A6] mb-1.5">Secondary Position</label>
              <select
                value={secondaryPosition}
                onChange={(e) => setSecondaryPosition(e.target.value as SecondaryPosition)}
                className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
              >
                {SECONDARY_POSITIONS.map((sp) => (
                  <option key={sp} value={sp} disabled={sp === position} className="bg-[#181A1F]">
                    {sp}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#9499A6] mb-1.5">Archetype</label>
              <select
                value={archetype}
                onChange={(e) => setArchetype(e.target.value)}
                className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
              >
                {archetypeChoices.map((arch) => (
                  <option key={arch} value={arch} className="bg-[#181A1F]">
                    {arch}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs text-[#9499A6] mb-1.5">Height</label>
              <select
                value={height}
                onChange={(e) => setHeight(e.target.value)}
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
              <label className="block text-xs text-[#9499A6] mb-1.5">Weight (lbs)</label>
              <input
                type="number"
                min={120}
                max={400}
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm font-mono-tabular text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9499A6] mb-1.5">Wingspan</label>
              <select
                value={wingspan}
                onChange={(e) => setWingspan(e.target.value)}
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
              <label className="block text-xs text-[#9499A6] mb-1.5">Dominant Hand</label>
              <select
                value={dominantHand}
                onChange={(e) => setDominantHand(e.target.value as DominantHand)}
                className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
              >
                {DOMINANT_HANDS.map((h) => (
                  <option key={h} value={h} className="bg-[#181A1F]">
                    {h}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-[#9499A6] mb-1.5">Country</label>
              <input
                type="text"
                maxLength={64}
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9499A6] mb-1.5">Date of Birth</label>
              <input
                type="date"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm font-mono-tabular text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9499A6] mb-1.5">High School</label>
              <input
                type="text"
                maxLength={80}
                value={highSchool}
                onChange={(e) => setHighSchool(e.target.value)}
                className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-white/[0.08] flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#FF5A1F] hover:bg-[#FF6E38] disabled:opacity-60 text-white rounded-md transition-colors"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving Changes...' : 'Save Player Profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
