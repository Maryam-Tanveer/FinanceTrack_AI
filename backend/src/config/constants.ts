export const DEFAULT_CURRENCY = 'PKR';
export const DEFAULT_TIMEZONE = 'Asia/Karachi';
export const DEFAULT_FRONTEND_URL = 'http://localhost:5173';
/** AI requests per user per day when AI_DAILY_LIMIT is not set. */
export const DEFAULT_AI_DAILY_LIMIT = 50;

export interface DefaultCategory {
  name: string;
  type: 'EXPENSE' | 'INCOME';
  /** Lucide icon name. */
  icon: string;
}

/** Categories every new user starts with. Users can rename, archive or add their own. */
export const DEFAULT_CATEGORIES: readonly DefaultCategory[] = [
  { name: 'Food & Dining', type: 'EXPENSE', icon: 'utensils' },
  { name: 'Groceries', type: 'EXPENSE', icon: 'shopping-cart' },
  { name: 'Transport', type: 'EXPENSE', icon: 'car' },
  { name: 'Fuel', type: 'EXPENSE', icon: 'fuel' },
  { name: 'Bills & Utilities', type: 'EXPENSE', icon: 'receipt' },
  { name: 'Rent', type: 'EXPENSE', icon: 'house' },
  { name: 'Mobile & Internet', type: 'EXPENSE', icon: 'smartphone' },
  { name: 'Shopping', type: 'EXPENSE', icon: 'shopping-bag' },
  { name: 'Health', type: 'EXPENSE', icon: 'heart-pulse' },
  { name: 'Education', type: 'EXPENSE', icon: 'graduation-cap' },
  { name: 'Entertainment', type: 'EXPENSE', icon: 'clapperboard' },
  { name: 'Family & Gifts', type: 'EXPENSE', icon: 'gift' },
  { name: 'Charity', type: 'EXPENSE', icon: 'hand-heart' },
  { name: 'Travel', type: 'EXPENSE', icon: 'plane' },
  { name: 'Other', type: 'EXPENSE', icon: 'circle' },
  { name: 'Salary', type: 'INCOME', icon: 'briefcase' },
  { name: 'Freelance', type: 'INCOME', icon: 'laptop' },
  { name: 'Business', type: 'INCOME', icon: 'store' },
  { name: 'Gifts Received', type: 'INCOME', icon: 'gift' },
  { name: 'Refunds', type: 'INCOME', icon: 'rotate-ccw' },
  { name: 'Other Income', type: 'INCOME', icon: 'circle-plus' },
];

/**
 * Appearance presets the web app offers. Kept in step with the frontend's
 * `config/appearance.config.ts` (the projects share no code, so the list is duplicated on purpose).
 */
export const ACCENT_PRESETS = ['evergreen', 'ocean', 'indigo', 'amber', 'rose', 'graphite'] as const;
export const CORNER_PRESETS = ['default', 'sharp', 'round'] as const;
export const THEME_MODES = ['LIGHT', 'DARK', 'SYSTEM'] as const;
