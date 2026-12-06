import { ArrowLeft, CalendarClock, Layers } from 'lucide-react';
import { NavItemConfig } from '../../constants/navigation';
import { useCareer } from '../../context/CareerContext';
import { NavSectionId } from '../../types/career';

interface RoadmapPlaceholderProps {
  item: NavItemConfig;
  onNavigate: (id: NavSectionId) => void;
}

export function RoadmapPlaceholder({ item, onNavigate }: RoadmapPlaceholderProps) {
  const { workspace } = useCareer();
  const Icon = item.icon;
  const career = workspace?.career;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="bg-[#181A1F] border border-white/10 rounded-lg p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-6 border-b border-white/[0.08]">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-md bg-[#121316] border border-white/10 flex items-center justify-center text-[#FF5A1F] shrink-0">
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 text-xs text-[#9499A6] mb-1">
                <span>{item.phaseLabel || 'Scheduled Module'}</span>
                <span aria-hidden="true">·</span>
                <span>Roadmap Architecture Ready</span>
              </div>
              <h1 className="font-display text-2xl font-semibold text-white tracking-tight">
                {item.label}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#F5F6F8] bg-[#121316] hover:bg-[#1F2229] border border-white/10 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Dashboard
          </button>
        </div>

        <div className="pt-6 space-y-6">
          <p className="text-sm sm:text-base text-[#9499A6] leading-relaxed max-w-2xl">
            {item.description}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#121316] border border-white/[0.06] rounded-md p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[#F5F6F8]">
                <Layers className="w-4 h-4 text-[#FF5A1F]" />
                <span>Database Schema Prepared</span>
              </div>
              <p className="text-xs text-[#9499A6] leading-relaxed">
                Firestore subcollections and security rules for this module are provisioned and scoped to your authenticated career save.
              </p>
            </div>

            <div className="bg-[#121316] border border-white/[0.06] rounded-md p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[#F5F6F8]">
                <CalendarClock className="w-4 h-4 text-[#FF5A1F]" />
                <span>Active Career Context</span>
              </div>
              {career ? (
                <p className="text-xs text-[#9499A6] leading-relaxed">
                  Linked to <span className="text-white font-medium">{career.playerSummary.firstName} {career.playerSummary.lastName}</span> ({career.currentStage} · {career.currentTeamName}).
                </p>
              ) : (
                <p className="text-xs text-[#9499A6] leading-relaxed">
                  No active career selected yet. Create your first player to initialize career tracking.
                </p>
              )}
            </div>
          </div>

          {!career && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate('create-player')}
                className="px-4 py-2 text-sm font-medium bg-[#FF5A1F] hover:bg-[#FF6E38] text-white rounded-md transition-colors"
              >
                Create Your First Player
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
