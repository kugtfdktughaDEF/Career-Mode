import { ArrowRight, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function LoginScreen() {
  const { signInWithGoogle, authLoading, authError } = useAuth();

  return (
    <div className="min-h-screen bg-[#0B0C0E] text-[#F5F6F8] grid lg:grid-cols-12">
      <div className="lg:col-span-5 flex flex-col justify-between p-6 sm:p-10 lg:p-14 border-r border-white/[0.08] bg-[#0B0C0E]">
        <div className="flex items-center justify-between">
          <span className="font-display text-xl font-bold tracking-tight text-white">
            Career Mode
          </span>
          <span className="text-xs text-[#696F7D]">Basketball Career Simulator</span>
        </div>

        <div className="my-12 space-y-8 max-w-md">
          <div className="space-y-4">
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-white leading-tight [text-wrap:balance]">
              Manage every step from prep prospect to pro legacy.
            </h1>
            <p className="text-sm sm:text-base text-[#9499A6] leading-relaxed">
              Create independent basketball careers, track Player Lock performances, manage multi-stage progression, and store your career records securely in the cloud.
            </p>
          </div>

          <div className="space-y-4">
            {authError && (
              <div className="p-3.5 rounded-md bg-red-500/10 border border-red-500/30 text-xs text-red-200 leading-relaxed">
                {authError}
              </div>
            )}

            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              disabled={authLoading}
              className="w-full flex items-center justify-between px-5 py-3.5 rounded-md bg-[#FF5A1F] hover:bg-[#FF6E38] disabled:opacity-60 disabled:cursor-not-allowed text-white font-medium text-sm transition-colors"
            >
              <span className="flex items-center gap-3">
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                {authLoading ? 'Signing in...' : 'Continue with Google'}
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>

          <div className="pt-6 border-t border-white/[0.08] grid grid-cols-3 gap-4">
            <div>
              <div className="font-mono-tabular text-lg font-semibold text-white">4 Stages</div>
              <div className="text-xs text-[#696F7D]">HS · AAU · NCAA · NBA</div>
            </div>
            <div>
              <div className="font-mono-tabular text-lg font-semibold text-white">Multi-Save</div>
              <div className="text-xs text-[#696F7D]">Isolated Cloud Careers</div>
            </div>
            <div>
              <div className="font-mono-tabular text-lg font-semibold text-white">Player Lock</div>
              <div className="text-xs text-[#696F7D]">Box Score Ledger</div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#696F7D]">
          <ShieldCheck className="w-4 h-4 text-[#9499A6] shrink-0" />
          <span>Protected by Firebase Authentication & tenant-isolated Firestore rules.</span>
        </div>
      </div>

      <div className="hidden lg:block lg:col-span-7 relative overflow-hidden bg-[#121316]">
        <img
          src="/src/assets/images/arena_tunnel_backdrop_1796595802848.jpg"
          alt="Professional basketball arena hardwood floor before tip-off"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B0C0E] via-[#0B0C0E]/55 to-[#0B0C0E]/30" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C0E]/90 via-transparent to-transparent" />

        <div className="relative h-full flex flex-col justify-end p-12 max-w-xl">
          <div className="bg-[#121316]/90 backdrop-blur-sm border border-white/10 rounded-lg p-6 space-y-3">
            <div className="text-xs text-[#FF5A1F] font-medium">
              Career Progression Architecture
            </div>
            <p className="text-sm text-[#F5F6F8] leading-relaxed">
              Every game played in NBA 2K Player Lock feeds a persistent career ledger—tracking per-game splits, earned XP, scouting interest, contracts, and milestones across seasons.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
