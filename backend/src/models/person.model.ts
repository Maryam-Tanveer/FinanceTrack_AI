import type { Db } from '../lib/prisma';
import type { Person } from '../types/domain.types';
import type { PersonFlowSum } from '../utils/ledger.util';
import { fromDbAmount } from '../utils/money.util';

export interface PersonInput {
  name: string;
  aliases: string[];
  phone: string | null;
  note: string | null;
  archivedAt: Date | null;
}

export const listPersons = (
  db: Db,
  userId: string,
  { includeArchived }: { includeArchived: boolean },
): Promise<Person[]> =>
  db.person.findMany({
    where: { userId, ...(includeArchived ? {} : { archivedAt: null }) },
    orderBy: [{ name: 'asc' }],
  });

export const findPerson = (db: Db, userId: string, id: string): Promise<Person | null> =>
  db.person.findFirst({ where: { id, userId } });

export const findPersonByName = (db: Db, userId: string, name: string): Promise<Person | null> =>
  db.person.findFirst({ where: { userId, name: { equals: name, mode: 'insensitive' } } });

export const createPerson = (db: Db, userId: string, input: Partial<PersonInput> & { name: string }) =>
  db.person.create({ data: { ...input, userId } });

export const updatePerson = (db: Db, id: string, input: Partial<PersonInput>): Promise<Person> =>
  db.person.update({ where: { id }, data: input });

export const deletePerson = async (db: Db, id: string): Promise<void> => {
  await db.person.delete({ where: { id } });
};

/** Counts every transaction linked to the person, including soft-deleted ones. */
export const countPersonTransactions = (db: Db, userId: string, personId: string): Promise<number> =>
  db.transaction.count({ where: { userId, personId } });

/** Totals per person, type and currency: the input for person balances. */
export const sumPersonFlows = async (
  db: Db,
  userId: string,
  personIds: string[],
): Promise<PersonFlowSum[]> => {
  const groups = await db.transaction.groupBy({
    by: ['personId', 'type', 'currency'],
    where: { userId, deletedAt: null, personId: { in: personIds } },
    _sum: { amount: true },
  });
  return groups.flatMap((group) =>
    group.personId
      ? [
          {
            personId: group.personId,
            type: group.type,
            currency: group.currency,
            amount: fromDbAmount(group._sum.amount ?? 0n),
          },
        ]
      : [],
  );
};
