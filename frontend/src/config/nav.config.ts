import { ArrowLeftRight, LayoutDashboard, Wallet, type LucideIcon } from 'lucide-react';

export interface NavItem {
  to: '/dashboard' | '/transactions' | '/accounts';
  label: string;
  icon: LucideIcon;
  /** Single-key shortcut shown in the command palette (g then key). */
  shortcut: string;
}

/** Main navigation, in order. Screens from later phases are added here as they ship. */
export const NAV_ITEMS: readonly NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, shortcut: 'd' },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight, shortcut: 't' },
  { to: '/accounts', label: 'Accounts', icon: Wallet, shortcut: 'a' },
];
