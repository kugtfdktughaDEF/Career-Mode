import React, { useEffect, useState } from 'react';
import { Check, LogOut, Save } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { DEFAULT_USER_PREFERENCES } from '../../services/userService';
import { MeasurementSystem, PlatformChoice, UserPreferences } from '../../types/career';

export function SettingsPage() {
  const { user, userProfile, saveUserSettings, signOutUser } = useAuth();

  const [displayName, setDisplayName] = useState('');
  const [prefs, setPrefs] = useState<UserPreferences>(DEFAULT_USER_PREFERENCES);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (userProfile) {
      setDisplayName(userProfile.displayName || '');
      setPrefs(userProfile.preferences || DEFAULT_USER_PREFERENCES);
    }
  }, [userProfile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(false);
    if (!displayName.trim()) {
      setError('Display name is required.');
      return;
    }

    setSaving(true);
    try {
      await saveUserSettings(displayName, prefs);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-white tracking-tight">
          Settings
        </h1>
        <p className="text-xs text-[#9499A6] mt-0.5">
          Manage your account profile, Player Lock simulation defaults, and active session.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-md bg-red-500/10 border border-red-500/30 text-xs text-red-200">
          {error}
        </div>
      )}

      <form
        onSubmit={(e) => void handleSave(e)}
        className="bg-[#181A1F] border border-white/10 rounded-lg p-5 sm:p-6 space-y-6"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <h2 className="font-display text-base font-semibold text-white">
            Account & Preferences
          </h2>
          {saved && (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
              <Check className="w-3.5 h-3.5" />
              Preferences Saved
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#9499A6] mb-1.5" htmlFor="displayName">
              Display Name
            </label>
            <input
              id="displayName"
              type="text"
              maxLength={120}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
            />
          </div>

          <div>
            <label className="block text-xs text-[#9499A6] mb-1.5">Google Account Email</label>
            <input
              type="text"
              value={user?.email || ''}
              disabled
              className="w-full bg-[#0B0C0E] border border-white/[0.06] rounded-md px-3 py-2 text-sm text-[#696F7D] cursor-not-allowed"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-white/[0.06]">
          <div>
            <label className="block text-xs text-[#9499A6] mb-1.5" htmlFor="defaultPlatform">
              Default NBA 2K Platform
            </label>
            <select
              id="defaultPlatform"
              value={prefs.defaultPlatform}
              onChange={(e) =>
                setPrefs({ ...prefs, defaultPlatform: e.target.value as PlatformChoice })
              }
              className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
            >
              <option value="PS5" className="bg-[#181A1F]">PS5</option>
              <option value="Xbox Series X" className="bg-[#181A1F]">Xbox Series X</option>
              <option value="PC" className="bg-[#181A1F]">PC</option>
              <option value="Switch" className="bg-[#181A1F]">Switch</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-[#9499A6] mb-1.5" htmlFor="quarterLength">
              Default Quarter Length (min)
            </label>
            <select
              id="quarterLength"
              value={prefs.defaultQuarterLength}
              onChange={(e) =>
                setPrefs({ ...prefs, defaultQuarterLength: Number(e.target.value) })
              }
              className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm font-mono-tabular text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
            >
              {[5, 6, 8, 10, 12].map((mins) => (
                <option key={mins} value={mins} className="bg-[#181A1F]">
                  {mins} minutes
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-[#9499A6] mb-1.5" htmlFor="measurementSystem">
              Measurement System
            </label>
            <select
              id="measurementSystem"
              value={prefs.measurementSystem}
              onChange={(e) =>
                setPrefs({ ...prefs, measurementSystem: e.target.value as MeasurementSystem })
              }
              className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
            >
              <option value="Imperial" className="bg-[#181A1F]">Imperial (ft / lbs)</option>
              <option value="Metric" className="bg-[#181A1F]">Metric (cm / kg)</option>
            </select>
          </div>
        </div>

        <label className="flex items-center justify-between gap-4 p-3.5 rounded-md bg-[#121316] border border-white/[0.08] cursor-pointer">
          <div>
            <div className="text-sm font-medium text-white">Compact Analytics Tables</div>
            <div className="text-xs text-[#9499A6]">
              Reduce vertical row padding in box score and standings tables.
            </div>
          </div>
          <input
            type="checkbox"
            checked={prefs.compactTables}
            onChange={(e) => setPrefs({ ...prefs, compactTables: e.target.checked })}
            className="w-4 h-4 accent-[#FF5A1F]"
          />
        </label>

        <div className="pt-4 border-t border-white/[0.08] flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#FF5A1F] hover:bg-[#FF6E38] disabled:opacity-60 text-white rounded-md transition-colors"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Session Management */}
      <div className="bg-[#181A1F] border border-white/10 rounded-lg p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-white">Session</h2>
          <p className="text-xs text-[#9499A6] mt-0.5">
            Signed in with Google Authentication. Your career saves remain synced in Firestore.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void signOutUser()}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#121316] hover:bg-red-500/15 text-[#F5F6F8] hover:text-red-200 border border-white/10 hover:border-red-500/30 rounded-md transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );
}
