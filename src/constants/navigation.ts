import {
  Activity,
  Award,
  BarChart3,
  Briefcase,
  Building2,
  ClipboardList,
  Compass,
  DollarSign,
  FileSignature,
  FolderKanban,
  GraduationCap,
  History,
  LayoutDashboard,
  LucideIcon,
  MessageSquare,
  Play,
  School,
  Settings,
  Shield,
  Sliders,
  Trophy,
  UserCircle,
  UserPlus,
  Users,
} from 'lucide-react';
import { NavSectionId } from '../types/career';

export interface NavItemConfig {
  id: NavSectionId;
  label: string;
  icon: LucideIcon;
  implemented: boolean;
  phaseLabel?: string;
  description: string;
}

export interface NavGroupConfig {
  group: string;
  items: NavItemConfig[];
}

export const NAVIGATION_GROUPS: NavGroupConfig[] = [
  {
    group: 'MAIN',
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard',
        icon: LayoutDashboard,
        implemented: true,
        description: 'Executive player overview, active season metrics, recent box scores, and quick actions.',
      },
      {
        id: 'my-careers',
        label: 'My Careers',
        icon: FolderKanban,
        implemented: true,
        description: 'Create, switch, rename, and archive independent basketball career saves.',
      },
      {
        id: 'create-player',
        label: 'Create Player',
        icon: UserPlus,
        implemented: true,
        description: 'Prospect builder with physical measurables, position archetype, and starting stage.',
      },
      {
        id: 'play',
        label: 'Play',
        icon: Play,
        implemented: false,
        phaseLabel: 'Phase 2 · Game Engine',
        description: 'Log or import NBA 2K Player Lock box scores, calculate game grades, and award XP.',
      },
      {
        id: 'development',
        label: 'Development',
        icon: Sliders,
        implemented: false,
        phaseLabel: 'Phase 2 · Progression',
        description: 'Spend earned XP on attribute tiers, physical conditioning, and signature badges.',
      },
      {
        id: 'statistics',
        label: 'Statistics',
        icon: BarChart3,
        implemented: false,
        phaseLabel: 'Phase 2 · Analytics',
        description: 'Advanced per-game splits, shooting charts, and efficiency trends across career stages.',
      },
    ],
  },
  {
    group: 'CAREER',
    items: [
      {
        id: 'high-school',
        label: 'High School',
        icon: School,
        implemented: false,
        phaseLabel: 'Phase 3 · Amateur',
        description: 'Prep varsity schedule, state tournament brackets, and national star ranking.',
      },
      {
        id: 'aau',
        label: 'AAU',
        icon: Activity,
        implemented: false,
        phaseLabel: 'Phase 3 · Amateur',
        description: 'Summer shoe-circuit showcase sessions, scout evaluations, and invitational camps.',
      },
      {
        id: 'college',
        label: 'College',
        icon: GraduationCap,
        implemented: false,
        phaseLabel: 'Phase 3 · Collegiate',
        description: 'NCAA conference play, March tournament runs, and NBA Draft stock projections.',
      },
      {
        id: 'recruiting',
        label: 'Recruiting',
        icon: Compass,
        implemented: false,
        phaseLabel: 'Phase 3 · Recruiting',
        description: 'Track collegiate program interest, official visits, and scholarship offers.',
      },
      {
        id: 'nba',
        label: 'NBA',
        icon: Trophy,
        implemented: false,
        phaseLabel: 'Phase 4 · Pro Career',
        description: 'Draft night, rookie rotation battles, All-Star voting, and championship pursuits.',
      },
    ],
  },
  {
    group: 'MANAGEMENT',
    items: [
      {
        id: 'contracts',
        label: 'Contracts',
        icon: FileSignature,
        implemented: false,
        phaseLabel: 'Phase 4 · Front Office',
        description: 'Review contract structures, player options, and free agency negotiations.',
      },
      {
        id: 'endorsements',
        label: 'Endorsements',
        icon: Award,
        implemented: false,
        phaseLabel: 'Phase 4 · Brand',
        description: 'Apparel partnerships, signature shoe lines, and performance incentives.',
      },
      {
        id: 'finances',
        label: 'Finances',
        icon: DollarSign,
        implemented: false,
        phaseLabel: 'Phase 4 · Wealth',
        description: 'Career earnings ledger, taxes, agent fees, and net worth tracking.',
      },
      {
        id: 'relationships',
        label: 'Relationships',
        icon: Users,
        implemented: false,
        phaseLabel: 'Phase 4 · Locker Room',
        description: 'Coach trust, front office alignment, teammate chemistry, and agent representation.',
      },
      {
        id: 'media',
        label: 'Media',
        icon: MessageSquare,
        implemented: false,
        phaseLabel: 'Phase 4 · Narrative',
        description: 'Press conferences, beat writer storylines, and national broadcast coverage.',
      },
    ],
  },
  {
    group: 'LEAGUE',
    items: [
      {
        id: 'teams',
        label: 'Teams',
        icon: Building2,
        implemented: false,
        phaseLabel: 'Phase 5 · League World',
        description: 'Roster depth charts, team ratings, and coaching schemes across your universe.',
      },
      {
        id: 'custom-leagues',
        label: 'Custom Leagues',
        icon: Briefcase,
        implemented: false,
        phaseLabel: 'Phase 5 · Universe',
        description: 'Configure custom divisions, sliders, and international pro federations.',
      },
      {
        id: 'standings',
        label: 'Standings',
        icon: ClipboardList,
        implemented: false,
        phaseLabel: 'Phase 5 · League World',
        description: 'Conference standings, playoff seeding, and tiebreaker breakdowns.',
      },
      {
        id: 'history',
        label: 'History',
        icon: History,
        implemented: false,
        phaseLabel: 'Phase 5 · Legacy',
        description: 'Season-by-season archives, award winners, and Hall of Fame resume.',
      },
    ],
  },
  {
    group: 'SETTINGS',
    items: [
      {
        id: 'profile',
        label: 'Profile',
        icon: UserCircle,
        implemented: true,
        description: 'Active player identity card, measurables editor, portrait upload, and attribute architecture.',
      },
      {
        id: 'settings',
        label: 'Settings',
        icon: Settings,
        implemented: true,
        description: 'Account preferences, simulation defaults, and authenticated session controls.',
      },
    ],
  },
];

export const ALL_NAV_ITEMS: NavItemConfig[] = NAVIGATION_GROUPS.flatMap((g) => g.items);

export function getNavItem(id: NavSectionId): NavItemConfig {
  return ALL_NAV_ITEMS.find((item) => item.id === id) || ALL_NAV_ITEMS[0];
}

export const SECURITY_ICON = Shield;
