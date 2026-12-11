import type { Category } from '../types/domain.types';
import { isoOrNull } from './common.presenter';

export const presentCategory = ({ userId: _userId, ...category }: Category) => ({
  ...category,
  archivedAt: isoOrNull(category.archivedAt),
  createdAt: category.createdAt.toISOString(),
  updatedAt: category.updatedAt.toISOString(),
});
