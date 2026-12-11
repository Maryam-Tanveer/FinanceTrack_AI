import type { AccountWithBalance } from '../types/domain.types';
import { isoOrNull } from './common.presenter';

export const presentAccount = ({ userId: _userId, ...account }: AccountWithBalance) => ({
  ...account,
  archivedAt: isoOrNull(account.archivedAt),
  createdAt: account.createdAt.toISOString(),
  updatedAt: account.updatedAt.toISOString(),
});
