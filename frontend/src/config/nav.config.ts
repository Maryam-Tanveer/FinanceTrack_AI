import {
  ArrowLeftRight,
  CalendarClock,
  HandCoins,
  LayoutDashboard,
  Lightbulb,
  PiggyBank,
  Settings,
  Target,
  Users,
  UsersRound,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  to:
    | '/dashboard'
    | '/insights'
    | '/transactions'
    | '/accounts'
    | '/budgets'
    | '/goals'
    | '/bills'
    | '/people'
    | '/groups'
    | '/kametis'
    | '/settings';
  label: string;
  icon: LucideIcon;
  /** Shown on the phone tab bar; the rest sit under "More". */
  onTabBar: boolean;
}

/** Main navigation, in order. Screens from later phases are added here as they ship. */
export const NAV_ITEMS: readonly NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, onTabBar: true },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight, onTabBar: true },
  { to: '/insights', label: 'Insights', icon: Lightbulb, onTabBar: false },
  { to: '/accounts', label: 'Accounts', icon: Wallet, onTabBar: false },
  { to: '/budgets', label: 'Budgets', icon: PiggyBank, onTabBar: true },
  { to: '/goals', label: 'Goals', icon: Target, onTabBar: false },
  { to: '/bills', label: 'Bills', icon: CalendarClock, onTabBar: false },
  { to: '/people', label: 'People', icon: Users, onTabBar: false },
  { to: '/groups', label: 'Groups', icon: UsersRound, onTabBar: false },
  { to: '/kametis', label: 'Kameti', icon: HandCoins, onTabBar: false },
  { to: '/settings', label: 'Settings', icon: Settings, onTabBar: false },
];
