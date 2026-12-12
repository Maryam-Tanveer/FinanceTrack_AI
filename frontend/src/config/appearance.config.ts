/**
 * Appearance presets offered in Settings → Appearance. The CSS for each lives in
 * styles/theme.css; the backend keeps the same keys (ACCENT_PRESETS, CORNER_PRESETS).
 * Adding an accent: two lines in theme.css plus one entry here.
 */
export const THEME_MODES = [
  { value: 'LIGHT', label: 'Light' },
  { value: 'DARK', label: 'Dark' },
  { value: 'SYSTEM', label: 'System' },
] as const;

export const ACCENTS = [
  { value: 'evergreen', label: 'Evergreen' },
  { value: 'ocean', label: 'Ocean' },
  { value: 'indigo', label: 'Indigo' },
  { value: 'amber', label: 'Amber' },
  { value: 'rose', label: 'Rose' },
  { value: 'graphite', label: 'Graphite' },
] as const;

export const CORNERS = [
  { value: 'sharp', label: 'Sharp' },
  { value: 'default', label: 'Default' },
  { value: 'round', label: 'Round' },
] as const;

export type ThemeMode = (typeof THEME_MODES)[number]['value'];
export type Accent = (typeof ACCENTS)[number]['value'];
export type Corners = (typeof CORNERS)[number]['value'];

export interface Appearance {
  mode: ThemeMode;
  accent: Accent;
  corners: Corners;
}

export const DEFAULT_APPEARANCE: Appearance = { mode: 'SYSTEM', accent: 'evergreen', corners: 'default' };
