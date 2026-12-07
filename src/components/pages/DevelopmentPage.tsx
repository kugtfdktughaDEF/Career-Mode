import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Award,
  CheckCircle2,
  Clock,
  Dumbbell,
  Flame,
  History,
  Lock,
  Plus,
  ShieldAlert,
  Sliders,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useCareer } from '../../context/CareerContext';
import {
  AttributeCategory,
  AttributeKey,
  AttributeRecord,
  BadgeCategory,
  BadgeTier,
  DevelopmentProfile,
  NavSectionId,
  ProgressionEventType,
  TrainingCategory,
} from '../../types/career';
import { resolveArchetypeDefinition } from '../../utils/archetypeEngine';
import {
  ATTRIBUTE_CATALOG,
  ATTRIBUTE_CATEGORY_ORDER,
  getAttributeDefinition,
  groupAttributesByCategory,
} from '../../utils/attributeEngine';
import {
  BADGE_CATALOG,
  BADGE_CATEGORY_ORDER,
  evaluateBadgeProgress,
  getRelatedBadgesForAttribute,
  resolveBadgeDefinition,
} from '../../utils/badgeEngine';
import {
  DEVELOPMENT_PROFILE_LIST,
  DEVELOPMENT_PROFILES,
  getAttributeUpgradeCost,
  getEffectiveDevelopmentMultiplier,
} from '../../utils/developmentEngine';
import {
  canRunTrainingSession,
  computeTrainingOutcome,
  TRAINING_CATEGORY_ORDER,
  TRAINING_DRILLS,
  TRAINING_LIMITS,
} from '../../utils/trainingEngine';

interface DevelopmentPageProps {
  onNavigate: (id: NavSectionId) => void;
}

type DevTab = 'attributes' | 'badges' | 'training' | 'history';

const TIER_STYLES: Record<BadgeTier, string> = {
  Locked: 'bg-[#121316] text-[#696F7D] border-white/10',
  Bronze: 'bg-amber-900/20 text-amber-400 border-amber-500/30',
  Silver: 'bg-slate-400/15 text-slate-200 border-slate-400/30',
  Gold: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/35',
  'Hall of Fame': 'bg-purple-500/15 text-purple-300 border-purple-400/35',
  Legend: 'bg-[#FF5A1F]/20 text-[#FF5A1F] border-[#FF5A1F]/50',
};

export function DevelopmentPage({ onNavigate }: DevelopmentPageProps) {
  const {
    workspace,
    upgradeAttribute,
    runTrainingSession,
    updateDevelopmentSettings,
  } = useCareer();

  const [activeTab, setActiveTab] = useState<DevTab>('attributes');
  const [selectedAttrKey, setSelectedAttrKey] = useState<AttributeKey>('three_point');
  const [badgeCategoryFilter, setBadgeCategoryFilter] = useState<'All' | BadgeCategory>('All');
  const [badgeUnlockedOnly, setBadgeUnlockedOnly] = useState(false);
  const [trainingCategoryFilter, setTrainingCategoryFilter] = useState<'All' | TrainingCategory>('All');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'ovr' | 'attr' | 'badge' | 'training'>('all');

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const career = workspace?.career;
  const attributes = workspace?.attributes || [];
  const badges = workspace?.badges || [];
  const games = workspace?.games || [];
  const trainingSessions = workspace?.trainingSessions || [];
  const progressionHistory = workspace?.progressionHistory || [];
  const developmentObjectives = workspace?.developmentObjectives || [];

  const careerProfile = career?.developmentProfile || 'normal_developer';
  const careerAge = career?.age ?? 18;
  const careerCustomRate = career?.customDevRate ?? 1.0;

  const [profileDraft, setProfileDraft] = useState<DevelopmentProfile>(careerProfile);
  const [customRateDraft, setCustomRateDraft] = useState<string>(String(careerCustomRate));
  const [ageDraft, setAgeDraft] = useState<string>(String(careerAge));

  useEffect(() => {
    setProfileDraft(careerProfile);
    setCustomRateDraft(String(careerCustomRate));
    setAgeDraft(String(careerAge));
  }, [career?.id, careerProfile, careerCustomRate, careerAge]);

  const groupedAttributes = useMemo(() => groupAttributesByCategory(attributes), [attributes]);

  const categoryAverages = useMemo(() => {
    return ATTRIBUTE_CATEGORY_ORDER.map((cat: AttributeCategory) => {
      const list = groupedAttributes[cat];
      const avg =
        list.length > 0
          ? Math.round(list.reduce((s, a) => s + a.currentValue, 0) / list.length)
          : 60;
      const potAvg =
        list.length > 0
          ? Math.round(
              list.reduce((s, a) => s + (a.potentialValue ?? a.maxCap), 0) / list.length,
            )
          : 80;
      return { category: cat, avg, potAvg, count: list.length };
    });
  }, [groupedAttributes]);

  const selectedAttribute: AttributeRecord | undefined = useMemo(() => {
    return (
      attributes.find((a) => a.key === selectedAttrKey) ||
      attributes[0]
    );
  }, [attributes, selectedAttrKey]);

  const evaluatedBadges = useMemo(() => {
    if (!career) return [];
    const pos = career.playerSummary.position;
    const arch = career.playerSummary.archetype;
    const byKey = new Map(
      badges
        .map((b) => [resolveBadgeDefinition(b)?.key || b.key || b.name, b] as const)
        .filter((entry) => Boolean(entry[0])),
    );

    return BADGE_CATALOG.map((def) => {
      const evalRes = evaluateBadgeProgress({
        definition: def,
        attributes,
        games,
        position: pos,
        archetypeName: arch,
      });
      const stored = byKey.get(def.key);
      return {
        definition: def,
        stored,
        evaluation: evalRes,
      };
    });
  }, [career, badges, attributes, games]);

  const unlockedBadgesCount = useMemo(
    () => evaluatedBadges.filter((b) => b.evaluation.tier !== 'Locked').length,
    [evaluatedBadges],
  );

  const todaySessionsCount = useMemo(() => {
    const todayDate = new Date().toISOString().slice(0, 10);
    return trainingSessions.filter((s) => s.completedDate === todayDate).length;
  }, [trainingSessions]);

  if (!workspace || !career) {
    return (
      <div className="bg-[#181A1F] border border-white/10 rounded-lg p-10 text-center space-y-3">
        <h1 className="font-display text-xl font-semibold text-white">No Active Career</h1>
        <p className="text-xs text-[#9499A6]">
          Create or select a career save to access the Player Progression Engine.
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

  const pos = career.playerSummary.position;
  const archetypeName = career.playerSummary.archetype;
  const archetypeDef = resolveArchetypeDefinition(archetypeName, pos);
  const devProfile = career.developmentProfile || 'normal_developer';
  const devStage = career.developmentStage || 'Prospect';
  const availablePoints = career.progressionPoints ?? 0;
  const ovrDelta =
    career.previousOvr !== undefined ? career.overallRating - career.previousOvr : 0;
  const xpPct = Math.min(
    100,
    Math.round((career.progressionXpIntoLevel / Math.max(1, career.progressionXpForNextLevel)) * 100),
  );
  const devMultiplier = getEffectiveDevelopmentMultiplier({
    profile: devProfile,
    customDevRate: careerCustomRate,
    age: careerAge,
    developmentStage: devStage,
  });

  const handleUpgradeAttr = async (attrKey: AttributeKey) => {
    setFeedback(null);
    setBusyAction(`upgrade_${attrKey}`);
    try {
      const res = await upgradeAttribute(attrKey);
      const label = getAttributeDefinition(attrKey)?.label || attrKey;
      setFeedback({
        type: 'success',
        text: `${label} upgraded to ${res.newValue} (-${res.cost} pts). Overall Rating: ${res.newOvr} OVR.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to upgrade attribute.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunTraining = async (drillKey: string) => {
    setFeedback(null);
    setBusyAction(`drill_${drillKey}`);
    try {
      const session = await runTrainingSession(drillKey);
      setFeedback({
        type: 'success',
        text: `Completed ${session.sessionName}: +${session.xpReward} XP${session.attributeGain > 0 ? `, ${session.targetAttributeLabel} +${session.attributeGain}` : ''}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to complete training session.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const parsedAgeDraft = Number(ageDraft.trim());
  const parsedCustomRateDraft = Number(customRateDraft.trim());

  const handleSaveDevProfile = async () => {
    setFeedback(null);
    if (!Number.isInteger(parsedAgeDraft) || parsedAgeDraft < 14 || parsedAgeDraft > 44) {
      setFeedback({
        type: 'error',
        text: 'Player age must be a whole number between 14 and 44.',
      });
      return;
    }
    if (
      profileDraft === 'custom' &&
      (!Number.isFinite(parsedCustomRateDraft) ||
        parsedCustomRateDraft < 0.5 ||
        parsedCustomRateDraft > 1.5)
    ) {
      setFeedback({
        type: 'error',
        text: 'Custom development rate must be between 0.50x and 1.50x.',
      });
      return;
    }

    const effectiveRate =
      profileDraft === 'custom' ? parsedCustomRateDraft : careerCustomRate;

    setBusyAction('save_profile');
    try {
      await updateDevelopmentSettings({
        developmentProfile: profileDraft,
        customDevRate: effectiveRate,
        age: parsedAgeDraft,
      });
      setFeedback({
        type: 'success',
        text: `Updated development trajectory (${DEVELOPMENT_PROFILES[profileDraft].label}, Age ${parsedAgeDraft}).`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update development settings.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const filteredBadges = evaluatedBadges.filter((entry) => {
    if (badgeCategoryFilter !== 'All' && entry.definition.category !== badgeCategoryFilter) {
      return false;
    }
    if (badgeUnlockedOnly && entry.evaluation.tier === 'Locked') {
      return false;
    }
    return true;
  });

  const filteredDrills = TRAINING_DRILLS.filter((d) =>
    trainingCategoryFilter === 'All' ? true : d.category === trainingCategoryFilter,
  );

  const filteredHistory = progressionHistory.filter((item) => {
    if (historyFilter === 'all') return true;
    const type: ProgressionEventType = item.eventType;
    if (historyFilter === 'ovr') return type === 'ovr_change' || type === 'potential_change';
    if (historyFilter === 'attr') return type === 'attribute_upgrade' || type === 'attribute_decrease';
    if (historyFilter === 'badge') return type === 'badge_unlock' || type === 'badge_upgrade';
    return type === 'training_completed' || type === 'level_up' || type === 'objective_completed';
  });

  const selectedDef = selectedAttribute
    ? getAttributeDefinition(selectedAttribute.key)
    : ATTRIBUTE_CATALOG[0];
  const selectedRelatedBadges = selectedAttribute
    ? getRelatedBadgesForAttribute(selectedAttribute.key as AttributeKey)
    : [];
  const selectedRelatedDrills = selectedAttribute
    ? TRAINING_DRILLS.filter((d) => d.targetAttributeKey === selectedAttribute.key)
    : [];
  const selectedHistory = selectedAttribute?.history || [];
  const selectedRecentEvents = selectedAttribute
    ? progressionHistory
        .filter((h) => h.attributeKey === selectedAttribute.key)
        .slice(0, 5)
    : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#9499A6]">
            <span className="text-[#FF5A1F] font-medium">{career.currentStage}</span>
            <span>·</span>
            <span>{pos} · {archetypeName}</span>
            <span>·</span>
            <span>Age {careerAge} ({devStage})</span>
          </div>
          <h1 className="font-display text-2xl font-semibold text-white tracking-tight mt-0.5">
            Player Progression Engine
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('play')}
            className="px-3.5 py-2 text-xs font-medium bg-[#181A1F] hover:bg-[#1F2229] text-[#F5F6F8] border border-white/10 rounded-md transition-colors"
          >
            Log Game for XP
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('training')}
            className="px-3.5 py-2 text-xs font-medium bg-[#FF5A1F] hover:bg-[#FF6E38] text-white rounded-md transition-colors"
          >
            Training Facility ({Math.max(0, TRAINING_LIMITS.maxSessionsPerDay - todaySessionsCount)}/
            {TRAINING_LIMITS.maxSessionsPerDay})
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-md border flex items-start gap-2.5 text-xs ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
              : 'bg-red-500/10 border-red-500/30 text-red-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
          ) : (
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Executive Progression KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-[#181A1F] border border-white/10 rounded-lg p-4">
          <div className="text-[11px] text-[#696F7D] uppercase tracking-wider">Current OVR</div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-mono-tabular text-3xl font-bold text-white">
              {career.overallRating}
            </span>
            {ovrDelta !== 0 && (
              <span
                className={`text-xs font-mono-tabular font-semibold ${
                  ovrDelta > 0 ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {ovrDelta > 0 ? `+${ovrDelta}` : ovrDelta}
              </span>
            )}
          </div>
          <div className="text-[11px] text-[#9499A6] mt-1">
            Peak Career: <span className="text-white font-mono-tabular">{career.highestOvr ?? career.overallRating}</span>
          </div>
        </div>

        <div className="bg-[#181A1F] border border-white/10 rounded-lg p-4">
          <div className="text-[11px] text-[#696F7D] uppercase tracking-wider">Potential OVR</div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-mono-tabular text-3xl font-bold text-[#FF5A1F]">
              {career.potentialOvr ?? career.overallRating}
            </span>
            <span className="text-xs font-mono-tabular text-[#9499A6]">
              +{(career.potentialOvr ?? career.overallRating) - career.overallRating} headroom
            </span>
          </div>
          <div className="text-[11px] text-[#9499A6] mt-1 truncate">
            {DEVELOPMENT_PROFILES[devProfile].label} ({devMultiplier.toFixed(2)}x)
          </div>
        </div>

        <div className="bg-[#181A1F] border border-white/10 rounded-lg p-4">
          <div className="text-[11px] text-[#696F7D] uppercase tracking-wider">XP & Level</div>
          <div className="flex items-baseline justify-between mt-1">
            <span className="font-mono-tabular text-2xl font-bold text-white">
              LVL {career.progressionLevel}
            </span>
            <span className="font-mono-tabular text-xs text-[#9499A6]">
              {career.xpBalance.toLocaleString()} XP
            </span>
          </div>
          <div className="mt-2 h-1.5 bg-[#0B0C0E] rounded-sm overflow-hidden">
            <div className="h-full bg-[#FF5A1F]" style={{ width: `${xpPct}%` }} />
          </div>
        </div>

        <div className="bg-[#181A1F] border border-white/10 rounded-lg p-4">
          <div className="text-[11px] text-[#696F7D] uppercase tracking-wider">
            Progression Points
          </div>
          <div className="font-mono-tabular text-3xl font-bold text-white mt-1">
            {availablePoints}
          </div>
          <div className="text-[11px] text-[#9499A6] mt-1">
            Spent: <span className="text-white font-mono-tabular">{career.progressionPointsSpent ?? 0}</span> · +3/LVL
          </div>
        </div>

        <div className="bg-[#181A1F] border border-white/10 rounded-lg p-4 col-span-2 md:col-span-1">
          <div className="text-[11px] text-[#696F7D] uppercase tracking-wider">Badges Unlocked</div>
          <div className="font-mono-tabular text-3xl font-bold text-white mt-1">
            {unlockedBadgesCount}{' '}
            <span className="text-sm font-normal text-[#696F7D]">/ {BADGE_CATALOG.length}</span>
          </div>
          <div className="text-[11px] text-[#9499A6] mt-1">
            {trainingSessions.length} drills completed
          </div>
        </div>
      </div>

      {/* Section Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.08] pb-3">
        {[
          { id: 'attributes', label: `Attributes (${attributes.length})`, icon: Sliders },
          { id: 'badges', label: `Badges (${unlockedBadgesCount}/${BADGE_CATALOG.length})`, icon: Award },
          { id: 'training', label: 'Training Facility', icon: Dumbbell },
          { id: 'history', label: `Objectives & Timeline (${progressionHistory.length})`, icon: History },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as DevTab)}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md border transition-colors ${
                active
                  ? 'bg-[#FF5A1F] border-[#FF5A1F] text-white'
                  : 'bg-[#181A1F] border-white/10 text-[#9499A6] hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: ATTRIBUTES & INSPECTOR */}
      {activeTab === 'attributes' && (
        <div className="space-y-6">
          {/* Category Averages Overview Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {categoryAverages.map((cat) => (
              <div
                key={cat.category}
                className="bg-[#181A1F] border border-white/10 rounded-lg p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#9499A6] font-medium">{cat.category}</span>
                  <span className="font-mono-tabular text-white font-semibold">
                    {cat.avg} <span className="text-[#696F7D] font-normal">/ {cat.potAvg}</span>
                  </span>
                </div>
                <div className="h-1.5 bg-[#0B0C0E] rounded-sm overflow-hidden relative">
                  <div
                    className="h-full bg-white/15 absolute left-0 top-0"
                    style={{ width: `${cat.potAvg}%` }}
                  />
                  <div
                    className="h-full bg-[#FF5A1F] relative"
                    style={{ width: `${cat.avg}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Left 7 Cols: 22 Attributes Grouped by Category */}
            <div className="xl:col-span-7 space-y-5">
              {ATTRIBUTE_CATEGORY_ORDER.map((category) => {
                const list = groupedAttributes[category];
                return (
                  <div
                    key={category}
                    className="bg-[#181A1F] border border-white/10 rounded-lg overflow-hidden"
                  >
                    <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between bg-[#14161A]">
                      <h2 className="font-display text-sm font-semibold text-white">
                        {category}
                      </h2>
                      <span className="text-[11px] text-[#696F7D]">
                        Click any rating to inspect progression
                      </span>
                    </div>

                    <div className="divide-y divide-white/[0.06]">
                      {list.map((attr) => {
                        const key = attr.key as AttributeKey;
                        const pot = attr.potentialValue ?? attr.maxCap;
                        const ceiling = Math.min(pot, attr.maxCap, 99);
                        const atCap = attr.currentValue >= ceiling;
                        const cost = getAttributeUpgradeCost({
                          attributeKey: key,
                          currentValue: attr.currentValue,
                          potentialValue: pot,
                          maxCap: attr.maxCap,
                          position: pos,
                          archetypeName,
                          developmentProfile: devProfile,
                          developmentStage: devStage,
                        });
                        const canAfford = !atCap && availablePoints >= cost;
                        const isSelected = selectedAttribute?.key === attr.key;
                        const isRecommended = archetypeDef.recommendedAttributes.includes(key);
                        const upgradingThis = busyAction === `upgrade_${attr.key}`;

                        return (
                          <div
                            key={attr.id}
                            className={`px-4 py-3 flex items-center gap-4 transition-colors ${
                              isSelected ? 'bg-[#FF5A1F]/[0.07]' : 'hover:bg-white/[0.02]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedAttrKey(key)}
                              className="flex-1 min-w-0 text-left space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className={`text-xs font-medium truncate ${
                                      isSelected ? 'text-[#FF5A1F]' : 'text-white'
                                    }`}
                                  >
                                    {attr.label}
                                  </span>
                                  {isRecommended && (
                                    <span className="text-[10px] font-medium text-[#FF5A1F] bg-[#FF5A1F]/10 border border-[#FF5A1F]/25 px-1.5 py-0.5 rounded-sm shrink-0">
                                      Core
                                    </span>
                                  )}
                                </div>
                                <div className="font-mono-tabular text-xs shrink-0">
                                  <span className="text-white font-semibold">{attr.currentValue}</span>
                                  <span className="text-[#696F7D]"> / {ceiling} POT</span>
                                </div>
                              </div>

                              <div className="h-1.5 bg-[#0B0C0E] rounded-sm overflow-hidden relative">
                                <div
                                  className="h-full bg-white/15 absolute left-0 top-0"
                                  style={{ width: `${ceiling}%` }}
                                />
                                <div
                                  className="h-full bg-[#FF5A1F] relative transition-all duration-200"
                                  style={{ width: `${attr.currentValue}%` }}
                                />
                              </div>
                            </button>

                            <button
                              type="button"
                              disabled={!canAfford || busyAction !== null}
                              onClick={() => void handleUpgradeAttr(key)}
                              title={
                                atCap
                                  ? `Potential cap (${ceiling}) reached`
                                  : availablePoints < cost
                                    ? `Need ${cost} progression points`
                                    : `Upgrade ${attr.label} to ${attr.currentValue + 1}`
                              }
                              className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-mono-tabular font-medium rounded border transition-colors ${
                                atCap
                                  ? 'bg-[#121316] border-white/10 text-[#696F7D] cursor-not-allowed'
                                  : canAfford
                                    ? 'bg-[#FF5A1F] hover:bg-[#FF6E38] border-[#FF5A1F] text-white'
                                    : 'bg-[#121316] border-white/10 text-[#696F7D] cursor-not-allowed'
                              }`}
                            >
                              {atCap ? (
                                <>
                                  <Lock className="w-3 h-3" />
                                  MAX
                                </>
                              ) : (
                                <>
                                  <Plus className="w-3 h-3" />
                                  {upgradingThis ? '...' : `1 (${cost}pt)`}
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right 5 Cols: Interactive Attribute Inspector + Profile Config */}
            <div className="xl:col-span-5 space-y-5 xl:sticky xl:top-20">
              {selectedAttribute && (
                <div className="bg-[#181A1F] border border-white/10 rounded-lg p-5 space-y-5">
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/[0.08]">
                    <div>
                      <div className="text-[11px] text-[#FF5A1F] font-medium uppercase tracking-wider">
                        Attribute Inspector · {selectedAttribute.category}
                      </div>
                      <h3 className="font-display text-lg font-semibold text-white mt-0.5">
                        {selectedAttribute.label}
                      </h3>
                      <p className="text-xs text-[#9499A6] mt-1 leading-relaxed">
                        {selectedDef?.description}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono-tabular text-3xl font-bold text-white leading-none">
                        {selectedAttribute.currentValue}
                      </div>
                      <div className="text-[11px] font-mono-tabular text-[#696F7D] mt-1">
                        POT {selectedAttribute.potentialValue ?? selectedAttribute.maxCap}
                      </div>
                    </div>
                  </div>

                  {/* Rating Breakdown Metrics */}
                  <div className="grid grid-cols-4 gap-2 text-center bg-[#121316] border border-white/[0.06] rounded-md p-3">
                    <div>
                      <div className="text-[10px] text-[#696F7D] uppercase">Start</div>
                      <div className="font-mono-tabular text-sm font-semibold text-[#9499A6] mt-0.5">
                        {selectedAttribute.startingValue ?? selectedAttribute.currentValue}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#696F7D] uppercase">Current</div>
                      <div className="font-mono-tabular text-sm font-semibold text-white mt-0.5">
                        {selectedAttribute.currentValue}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#696F7D] uppercase">Potential</div>
                      <div className="font-mono-tabular text-sm font-semibold text-[#FF5A1F] mt-0.5">
                        {selectedAttribute.potentialValue ?? selectedAttribute.maxCap}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#696F7D] uppercase">Max Cap</div>
                      <div className="font-mono-tabular text-sm font-semibold text-white mt-0.5">
                        {selectedAttribute.maxCap}
                      </div>
                    </div>
                  </div>

                  {/* Attribute Progression SVG Chart */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#9499A6] font-medium flex items-center gap-1.5">
                        <TrendingUp className="w-3.5 h-3.5 text-[#FF5A1F]" />
                        Historical Progression
                      </span>
                      <span className="text-[11px] font-mono-tabular text-[#696F7D]">
                        {selectedHistory.length} checkpoints
                      </span>
                    </div>
                    <AttributeHistorySparkline
                      points={selectedHistory}
                      potential={selectedAttribute.potentialValue ?? selectedAttribute.maxCap}
                    />
                  </div>

                  {/* Related Badges */}
                  <div className="space-y-2 pt-2 border-t border-white/[0.08]">
                    <div className="text-xs font-medium text-white">Related Badges</div>
                    {selectedRelatedBadges.length === 0 ? (
                      <p className="text-xs text-[#696F7D]">No badges directly gated by this attribute.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {selectedRelatedBadges.map((bDef) => {
                          const matched = evaluatedBadges.find((e) => e.definition.key === bDef.key);
                          const tier = matched?.evaluation.tier || 'Locked';
                          return (
                            <div
                              key={bDef.key}
                              className="flex items-center justify-between gap-2 bg-[#121316] border border-white/[0.06] rounded px-3 py-2 text-xs"
                            >
                              <span className="text-[#F5F6F8] truncate">{bDef.name}</span>
                              <span
                                className={`text-[10px] font-medium px-2 py-0.5 rounded border ${TIER_STYLES[tier]}`}
                              >
                                {tier}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Direct Training Drills */}
                  <div className="space-y-2 pt-2 border-t border-white/[0.08]">
                    <div className="text-xs font-medium text-white">Targeted Training Drills</div>
                    {selectedRelatedDrills.length === 0 ? (
                      <p className="text-xs text-[#696F7D]">No direct drills assigned.</p>
                    ) : (
                      <div className="space-y-2">
                        {selectedRelatedDrills.map((drill) => {
                          const elig = canRunTrainingSession({
                            drillKey: drill.drillKey,
                            recentSessions: trainingSessions,
                            targetAttribute: selectedAttribute,
                          });
                          return (
                            <div
                              key={drill.drillKey}
                              className="bg-[#121316] border border-white/[0.06] rounded p-3 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-medium text-white truncate">
                                  {drill.sessionName}
                                </div>
                                <div className="text-[11px] text-[#9499A6] mt-0.5">
                                  {drill.difficulty} · +{drill.baseXpReward} XP · {elig.allowed ? 'Ready' : elig.reason}
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={!elig.allowed || busyAction !== null}
                                onClick={() => void handleRunTraining(drill.drillKey)}
                                className="shrink-0 px-2.5 py-1.5 text-[11px] font-medium bg-[#FF5A1F] hover:bg-[#FF6E38] disabled:bg-[#1F2229] disabled:text-[#696F7D] text-white rounded transition-colors"
                              >
                                {busyAction === `drill_${drill.drillKey}` ? '...' : 'Train'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Recent Improvements */}
                  {selectedRecentEvents.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-white/[0.08]">
                      <div className="text-xs font-medium text-white">Recent Improvements</div>
                      <div className="space-y-1">
                        {selectedRecentEvents.map((evt) => (
                          <div key={evt.id} className="flex items-center justify-between text-[11px]">
                            <span className="text-[#9499A6] truncate">{evt.source}</span>
                            <span className="font-mono-tabular text-white shrink-0">
                              {evt.previousValue} → {evt.newValue}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Development Profile & Archetype Blueprint */}
              <div className="bg-[#181A1F] border border-white/10 rounded-lg p-5 space-y-4">
                <div className="pb-2 border-b border-white/[0.08]">
                  <h3 className="font-display text-sm font-semibold text-white">
                    Development Trajectory & Profile
                  </h3>
                  <p className="text-[11px] text-[#9499A6] mt-0.5">
                    {archetypeDef.summary}
                  </p>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] text-[#9499A6] mb-1">
                      Development Profile
                    </label>
                    <select
                      value={profileDraft}
                      onChange={(e) => setProfileDraft(e.target.value as DevelopmentProfile)}
                      className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
                    >
                      {DEVELOPMENT_PROFILE_LIST.map((p) => (
                        <option key={p.id} value={p.id} className="bg-[#181A1F]">
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-[#9499A6] mb-1">
                        Player Age (14–44)
                      </label>
                      <input
                        type="number"
                        min={14}
                        max={44}
                        value={ageDraft}
                        onChange={(e) => setAgeDraft(e.target.value)}
                        className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-xs font-mono-tabular text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#9499A6] mb-1">
                        Custom Rate (0.5x–1.5x)
                      </label>
                      <input
                        type="number"
                        step={0.05}
                        min={0.5}
                        max={1.5}
                        disabled={profileDraft !== 'custom'}
                        value={customRateDraft}
                        onChange={(e) => setCustomRateDraft(e.target.value)}
                        className="w-full bg-[#121316] border border-white/10 rounded-md px-3 py-2 text-xs font-mono-tabular text-white disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={
                      busyAction !== null ||
                      (profileDraft === careerProfile &&
                        parsedAgeDraft === careerAge &&
                        (profileDraft !== 'custom' || parsedCustomRateDraft === careerCustomRate))
                    }
                    onClick={() => void handleSaveDevProfile()}
                    className="w-full py-2 text-xs font-medium bg-[#121316] hover:bg-[#1F2229] disabled:opacity-50 text-white border border-white/10 rounded-md transition-colors"
                  >
                    {busyAction === 'save_profile' ? 'Applying Profile...' : 'Apply Trajectory Profile'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 30 BADGES */}
      {activeTab === 'badges' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['All', ...BADGE_CATEGORY_ORDER] as const).map((cat) => {
                const active = badgeCategoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setBadgeCategoryFilter(cat)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                      active
                        ? 'bg-[#FF5A1F] border-[#FF5A1F] text-white'
                        : 'bg-[#181A1F] border-white/10 text-[#9499A6] hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[#9499A6] cursor-pointer">
              <input
                type="checkbox"
                checked={badgeUnlockedOnly}
                onChange={(e) => setBadgeUnlockedOnly(e.target.checked)}
                className="rounded border-white/20 bg-[#121316] accent-[#FF5A1F]"
              />
              Unlocked Only ({unlockedBadgesCount})
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredBadges.map(({ definition, evaluation }) => {
              const isLocked = evaluation.tier === 'Locked';
              return (
                <div
                  key={definition.key}
                  className="bg-[#181A1F] border border-white/10 rounded-lg p-4 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-[#696F7D]">
                          {definition.category} · Max {evaluation.maxTier}
                        </div>
                        <h3 className="font-display text-sm font-semibold text-white mt-0.5">
                          {definition.name}
                        </h3>
                      </div>
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded border shrink-0 ${
                          TIER_STYLES[evaluation.tier]
                        }`}
                      >
                        {evaluation.tier}
                      </span>
                    </div>

                    <p className="text-xs text-[#9499A6] leading-relaxed">
                      {definition.description}
                    </p>
                  </div>

                  <div className="space-y-2 pt-3 border-t border-white/[0.06]">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#9499A6]">
                        {evaluation.nextTier
                          ? `Progress toward ${evaluation.nextTier}`
                          : 'Maximum Build Tier Reached'}
                      </span>
                      <span className="font-mono-tabular text-white">
                        {evaluation.progressPct}%
                      </span>
                    </div>
                    <div className="h-1.5 bg-[#0B0C0E] rounded-sm overflow-hidden">
                      <div
                        className={`h-full ${isLocked ? 'bg-white/30' : 'bg-[#FF5A1F]'}`}
                        style={{ width: `${evaluation.progressPct}%` }}
                      />
                    </div>
                    {evaluation.missingRequirements.length > 0 && (
                      <div className="text-[11px] text-[#696F7D] leading-snug">
                        Needs: {evaluation.missingRequirements.join(' · ')}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: TRAINING FACILITY */}
      {activeTab === 'training' && (
        <div className="space-y-6">
          <div className="bg-[#181A1F] border border-white/10 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Flame className="w-5 h-5 text-[#FF5A1F] shrink-0" />
              <div>
                <div className="text-xs font-semibold text-white">
                  Daily Facility Workload: {todaySessionsCount} / {TRAINING_LIMITS.maxSessionsPerDay} Sessions Used
                </div>
                <div className="text-[11px] text-[#9499A6]">
                  Each drill enters a {TRAINING_LIMITS.sameDrillCooldownHours}-hour recovery cooldown after completion and respects attribute potential ceilings.
                </div>
              </div>
            </div>
            <div className="font-mono-tabular text-xs text-white bg-[#121316] border border-white/10 px-3 py-1.5 rounded-md shrink-0">
              Rate: {devMultiplier.toFixed(2)}x XP Multiplier
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['All', ...TRAINING_CATEGORY_ORDER] as const).map((cat) => {
              const active = trainingCategoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setTrainingCategoryFilter(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                    active
                      ? 'bg-[#FF5A1F] border-[#FF5A1F] text-white'
                      : 'bg-[#181A1F] border-white/10 text-[#9499A6] hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredDrills.map((drill) => {
              const targetAttr = attributes.find((a) => a.key === drill.targetAttributeKey);
              const elig = canRunTrainingSession({
                drillKey: drill.drillKey,
                recentSessions: trainingSessions,
                targetAttribute: targetAttr,
              });
              const previewOutcome = computeTrainingOutcome({
                drill,
                targetAttribute: targetAttr,
                devMultiplier,
              });
              const runningThis = busyAction === `drill_${drill.drillKey}`;

              return (
                <div
                  key={drill.drillKey}
                  className="bg-[#181A1F] border border-white/10 rounded-lg p-4 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-[#FF5A1F]">
                          {drill.category} · {drill.difficulty}
                        </div>
                        <h3 className="font-display text-sm font-semibold text-white mt-0.5">
                          {drill.sessionName}
                        </h3>
                      </div>
                      <span className="font-mono-tabular text-[11px] text-[#9499A6] shrink-0">
                        {drill.durationMinutes} min
                      </span>
                    </div>
                    <p className="text-xs text-[#9499A6] leading-relaxed">{drill.description}</p>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-white/[0.06]">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#9499A6]">
                        Target: <span className="text-white">{drill.targetAttributeLabel}</span>
                      </span>
                      <span className="font-mono-tabular text-white">
                        {targetAttr?.currentValue ?? 60}{' '}
                        <span className="text-[#696F7D]">
                          / {targetAttr?.potentialValue ?? targetAttr?.maxCap ?? 85}
                        </span>
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#9499A6]">
                      <span className="text-[#FF5A1F]">+{previewOutcome.xpReward} XP</span>
                      <span>
                        {previewOutcome.attributeGain > 0
                          ? `+${previewOutcome.attributeGain} Rating`
                          : 'Cap Reached (XP only)'}
                      </span>
                      {previewOutcome.pointsGain > 0 && (
                        <span className="text-emerald-400">+{previewOutcome.pointsGain} PTS</span>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={!elig.allowed || busyAction !== null}
                      onClick={() => void handleRunTraining(drill.drillKey)}
                      className={`w-full py-2 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-1.5 ${
                        elig.allowed
                          ? 'bg-[#FF5A1F] hover:bg-[#FF6E38] text-white'
                          : 'bg-[#121316] text-[#696F7D] border border-white/10 cursor-not-allowed'
                      }`}
                    >
                      {elig.cooldownRemainingMinutes > 0 && <Clock className="w-3.5 h-3.5" />}
                      {runningThis
                        ? 'Completing Drill...'
                        : elig.allowed
                          ? 'Complete Training Drill'
                          : elig.reason}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Completed Training Log */}
          <div className="bg-[#181A1F] border border-white/10 rounded-lg p-5 space-y-4">
            <h3 className="font-display text-sm font-semibold text-white">
              Recent Training Sessions
            </h3>
            {trainingSessions.length === 0 ? (
              <p className="text-xs text-[#696F7D] py-4">
                No drills logged yet. Complete a drill above to accelerate development.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-[#696F7D]">
                      <th className="py-2 font-medium">Date</th>
                      <th className="py-2 font-medium">Drill</th>
                      <th className="py-2 font-medium">Category</th>
                      <th className="py-2 font-medium">Target</th>
                      <th className="py-2 font-medium text-right">Rating Gain</th>
                      <th className="py-2 font-medium text-right">XP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trainingSessions.slice(0, 12).map((s) => (
                      <tr key={s.id} className="border-b border-white/[0.05] last:border-b-0">
                        <td className="py-2.5 font-mono-tabular text-[#9499A6]">{s.completedDate}</td>
                        <td className="py-2.5 text-white font-medium">{s.sessionName}</td>
                        <td className="py-2.5 text-[#9499A6]">{s.category}</td>
                        <td className="py-2.5 text-[#9499A6]">{s.targetAttributeLabel}</td>
                        <td className="py-2.5 font-mono-tabular text-right text-emerald-400">
                          {s.attributeGain > 0 ? `+${s.attributeGain}` : '0'}
                        </td>
                        <td className="py-2.5 font-mono-tabular text-right text-[#FF5A1F]">
                          +{s.xpReward}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: OBJECTIVES & PROGRESSION TIMELINE */}
      {activeTab === 'history' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Development Objectives */}
          <div className="xl:col-span-5 bg-[#181A1F] border border-white/10 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <h2 className="font-display text-sm font-semibold text-white flex items-center gap-2">
                <Target className="w-4 h-4 text-[#FF5A1F]" />
                Development Objectives
              </h2>
              <span className="text-[11px] font-mono-tabular text-[#9499A6]">
                {developmentObjectives.filter((o) => o.completed).length} / {developmentObjectives.length} Done
              </span>
            </div>

            <div className="space-y-3">
              {developmentObjectives.map((obj) => {
                const pct = Math.min(
                  100,
                  Math.round((obj.currentValue / Math.max(1, obj.targetValue)) * 100),
                );
                return (
                  <div
                    key={obj.id}
                    className={`p-3.5 rounded-md border space-y-2 ${
                      obj.completed
                        ? 'bg-emerald-500/[0.06] border-emerald-500/25'
                        : 'bg-[#121316] border-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-white">{obj.title}</div>
                        <div className="text-[11px] text-[#9499A6] mt-0.5">{obj.description}</div>
                      </div>
                      <span className="text-[11px] font-mono-tabular text-[#FF5A1F] shrink-0">
                        +{obj.xpReward} XP · +{obj.pointsReward}pt
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                        <span className={obj.completed ? 'text-emerald-400' : 'text-[#9499A6]'}>
                          {obj.completed ? `Completed ${obj.completedAtLabel || ''}` : 'In Progress'}
                        </span>
                        <span className="text-white">
                          {obj.currentValue} / {obj.targetValue}
                        </span>
                      </div>
                      <div className="h-1.5 bg-[#0B0C0E] rounded-sm overflow-hidden">
                        <div
                          className={`h-full ${obj.completed ? 'bg-emerald-400' : 'bg-[#FF5A1F]'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Permanent Progression History Timeline */}
          <div className="xl:col-span-7 bg-[#181A1F] border border-white/10 rounded-lg p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
              <h2 className="font-display text-sm font-semibold text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#FF5A1F]" />
                Progression History Timeline
              </h2>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'ovr', label: 'OVR' },
                  { id: 'attr', label: 'Attributes' },
                  { id: 'badge', label: 'Badges' },
                  { id: 'training', label: 'Training & Levels' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setHistoryFilter(f.id as typeof historyFilter)}
                    className={`px-2.5 py-1 text-[11px] rounded border transition-colors ${
                      historyFilter === f.id
                        ? 'bg-[#FF5A1F] border-[#FF5A1F] text-white'
                        : 'bg-[#121316] border-white/10 text-[#9499A6] hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredHistory.length === 0 ? (
              <p className="text-xs text-[#696F7D] py-8 text-center">
                No progression history events match this filter yet.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.06] max-h-[620px] overflow-y-auto pr-1">
                {filteredHistory.map((item) => (
                  <div key={item.id} className="py-3 flex items-start justify-between gap-4">
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs font-medium text-white">{item.title}</div>
                      <div className="text-[11px] text-[#9499A6]">
                        {item.source} · {item.eventDate}
                      </div>
                    </div>
                    <div className="text-right font-mono-tabular text-xs shrink-0">
                      <span className="text-[#696F7D]">{item.previousValue}</span>
                      <span className="text-[#696F7D] mx-1.5">→</span>
                      <span className="text-[#FF5A1F] font-semibold">{item.newValue}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function AttributeHistorySparkline({
  points,
  potential,
}: {
  points: Array<{ date: string; value: number; delta: number; source: string }>;
  potential: number;
}) {
  if (points.length === 0) {
    return (
      <div className="h-24 bg-[#121316] border border-white/[0.06] rounded-md flex items-center justify-center text-xs text-[#696F7D]">
        No historical snapshots recorded yet.
      </div>
    );
  }

  const normalized = points.length === 1 ? [points[0], points[0]] : points;
  const values = normalized.map((p) => p.value);
  const minVal = Math.max(25, Math.min(...values) - 4);
  const maxVal = Math.min(99, Math.max(potential, ...values) + 2);
  const span = Math.max(5, maxVal - minVal);

  const width = 320;
  const height = 84;
  const padX = 10;
  const padY = 10;

  const coords = normalized.map((p, idx) => {
    const x =
      padX + (idx / Math.max(1, normalized.length - 1)) * (width - padX * 2);
    const y =
      height - padY - ((p.value - minVal) / span) * (height - padY * 2);
    return { x, y, p };
  });

  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const potY = height - padY - ((potential - minVal) / span) * (height - padY * 2);

  return (
    <div className="bg-[#121316] border border-white/[0.06] rounded-md p-2.5">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-20 overflow-visible"
        role="img"
        aria-label="Attribute progression chart"
      >
        <line
          x1={padX}
          y1={potY}
          x2={width - padX}
          y2={potY}
          stroke="rgba(255,90,31,0.3)"
          strokeDasharray="4 4"
          strokeWidth={1}
        />
        <polyline
          fill="none"
          stroke="#FF5A1F"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          points={polyline}
        />
        {coords.map((c, idx) => (
          <circle
            key={`${c.p.date}-${idx}`}
            cx={c.x}
            cy={c.y}
            r={3}
            fill="#FF5A1F"
            stroke="#121316"
            strokeWidth={1.5}
          />
        ))}
      </svg>
      <div className="flex items-center justify-between text-[10px] font-mono-tabular text-[#696F7D] px-1">
        <span>{normalized[0].date} ({normalized[0].value})</span>
        <span>Ceiling: {potential}</span>
        <span>Latest: {normalized[normalized.length - 1].value}</span>
      </div>
    </div>
  );
}
