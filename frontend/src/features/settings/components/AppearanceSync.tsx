import { useEffect } from 'react';
import type { UserSettings } from '@/lib/api-types';
import { applyAppearance, watchSystemMode } from '@/lib/appearance';

/** Keeps <html> in step with the user's saved appearance (and the OS, in System mode). */
export const AppearanceSync = ({ settings }: { settings: UserSettings }) => {
  const { themeMode: mode, accentColor: accent, cornerStyle: corners } = settings;
  useEffect(() => {
    const appearance = { mode, accent, corners };
    applyAppearance(appearance);
    return watchSystemMode(appearance);
  }, [mode, accent, corners]);
  return null;
};
