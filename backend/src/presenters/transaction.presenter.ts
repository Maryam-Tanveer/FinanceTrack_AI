import type { Transaction } from '../types/domain.types';
import { isoOrNull } from './common.presenter';

export const presentTransaction = ({ userId: _userId, ...transaction }: Transaction) => ({
  ...transaction,
  occurredAt: transaction.occurredAt.toISOString(),
  deletedAt: isoOrNull(transaction.deletedAt),
  createdAt: transaction.createdAt.toISOString(),
  updatedAt: transaction.updatedAt.toISOString(),
});
