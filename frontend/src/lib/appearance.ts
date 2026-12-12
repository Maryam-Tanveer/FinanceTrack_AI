import { DEFAULT_APPEARANCE, type Appearance } from '@/config/appearance.config';

/** Storage key read by the inline script in index.html; keep them in step. */
export const APPEARANCE_STORAGE_KEY = 'fintrack.appearance';

const DARK_QUERY = '(prefers-color-scheme: dark)';

export const isDarkMode = (mode: Appearance['mode'], systemDark: boolean): boolean =>
  mode === 'DARK' || (mode === 'SYSTEM' && systemDark);

/** Applies the appearance to <html> and remembers it for the next first paint. */
export const applyAppearance = (appearance: Appearance): void => {
  const root = document.documentElement;
  root.classList.toggle('dark', isDarkMode(appearance.mode, window.matchMedia(DARK_QUERY).matches));
  if (appearance.accent === DEFAULT_APPEARANCE.accent) delete root.dataset.accent;
  else root.dataset.accent = appearance.accent;
  if (appearance.corners === DEFAULT_APPEARANCE.corners) delete root.dataset.radius;
  else root.dataset.radius = appearance.corners;
  try {
    localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(appearance));
  } catch {
    // Storage can be blocked (private mode); the server copy still applies on the next load.
  }
};

/** Re-applies "System" mode when the OS switches between light and dark. Returns the unsubscribe. */
export const watchSystemMode = (appearance: Appearance): (() => void) => {
  const query = window.matchMedia(DARK_QUERY);
  const listener = () => applyAppearance(appearance);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
};
