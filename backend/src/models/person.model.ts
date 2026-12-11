import type { Db } from '../lib/prisma';

export interface PersonSummary {
  id: string;
  name: string;
  archivedAt: Date | null;
}

export const findPerson = (db: Db, userId: string, id: string): Promise<PersonSummary | null> =>
  db.person.findFirst({ where: { id, userId }, select: { id: true, name: true, archivedAt: true } });
