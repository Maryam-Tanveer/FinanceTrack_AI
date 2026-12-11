import type { PersonWithBalance } from '../types/domain.types';
import { isoOrNull } from './common.presenter';

export const presentPerson = ({ userId: _userId, ...person }: PersonWithBalance) => ({
  ...person,
  archivedAt: isoOrNull(person.archivedAt),
  createdAt: person.createdAt.toISOString(),
  updatedAt: person.updatedAt.toISOString(),
});
