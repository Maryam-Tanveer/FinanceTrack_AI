import { ACCENT_PRESETS, CORNER_PRESETS } from '../config/constants';
import type { UserSettingsRecord } from '../models/user-settings.model';
import type { UserProfile } from '../services/user.service';
import { isoOrNull } from './common.presenter';

/** The value if it is one of the options, otherwise the first option (the default). */
const oneOf = <T extends string>(options: readonly T[], value: string): T =>
  options.find((option) => option === value) ?? options[0];

export const presentSettings = ({
  userId: _userId,
  createdAt: _createdAt,
  updatedAt: _updatedAt,
  lastDigestAt: _lastDigestAt,
  ...settings
}: UserSettingsRecord) => ({
  ...settings,
  accentColor: oneOf(ACCENT_PRESETS, settings.accentColor),
  cornerStyle: oneOf(CORNER_PRESETS, settings.cornerStyle),
  onboardingCompletedAt: isoOrNull(settings.onboardingCompletedAt),
});

export const presentMe = ({ settings, ...user }: UserProfile) => ({
  ...user,
  createdAt: user.createdAt.toISOString(),
  settings: presentSettings(settings),
});
