import { Bell, Database, Send, SlidersHorizontal, Tags, UserRound, type LucideIcon } from 'lucide-react';

export interface SettingsSection {
  to:
    | '/settings/profile'
    | '/settings/preferences'
    | '/settings/categories'
    | '/settings/telegram'
    | '/settings/notifications'
    | '/settings/data';
  label: string;
  icon: LucideIcon;
}

/** The Settings sub-pages, in order. */
export const SETTINGS_SECTIONS: readonly SettingsSection[] = [
  { to: '/settings/profile', label: 'Profile', icon: UserRound },
  { to: '/settings/preferences', label: 'Preferences', icon: SlidersHorizontal },
  { to: '/settings/categories', label: 'Categories', icon: Tags },
  { to: '/settings/telegram', label: 'Telegram', icon: Send },
  { to: '/settings/notifications', label: 'Notifications', icon: Bell },
  { to: '/settings/data', label: 'Data and account', icon: Database },
];
