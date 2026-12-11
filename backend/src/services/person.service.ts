import { ConflictError, NotFoundError } from '../errors/app.error';
import type { Db } from '../lib/prisma';
import {
  countPersonTransactions,
  createPerson as insertPerson,
  deletePerson as removePerson,
  findPerson,
  findPersonByName,
  listPersons as findPersons,
  type PersonInput,
  sumPersonFlows,
  updatePerson as savePerson,
} from '../models/person.model';
import type { Person, PersonWithBalance } from '../types/domain.types';
import { computePersonBalances, type DebtTotals, debtTotals } from '../utils/ledger.util';
import { normalizeAliases } from '../utils/person.util';

const withBalances = async (db: Db, userId: string, persons: Person[]): Promise<PersonWithBalance[]> => {
  if (persons.length === 0) return [];
  const balances = computePersonBalances(
    await sumPersonFlows(
      db,
      userId,
      persons.map((person) => person.id),
    ),
  );
  return persons.map((person) => ({ ...person, balances: balances.get(person.id) ?? {} }));
};

const getOwnedPerson = async (db: Db, userId: string, id: string): Promise<Person> => {
  const person = await findPerson(db, userId, id);
  if (!person) throw new NotFoundError('Person');
  return person;
};

const assertNameAvailable = async (db: Db, userId: string, name: string, exceptId?: string) => {
  const existing = await findPersonByName(db, userId, name);
  if (existing && existing.id !== exceptId)
    throw new ConflictError(`You already have someone named "${name}".`);
};

export const listPersons = async (
  db: Db,
  userId: string,
  options: { includeArchived: boolean },
): Promise<{ persons: PersonWithBalance[]; totals: DebtTotals }> => {
  const persons = await withBalances(db, userId, await findPersons(db, userId, options));
  return { persons, totals: debtTotals(persons.map((person) => person.balances)) };
};

export const getPerson = async (db: Db, userId: string, id: string): Promise<PersonWithBalance> => {
  const [person] = await withBalances(db, userId, [await getOwnedPerson(db, userId, id)]);
  return person;
};

export interface CreatePersonInput {
  name: string;
  aliases?: string[];
  phone?: string | null;
  note?: string | null;
}

export const createPerson = async (
  db: Db,
  userId: string,
  input: CreatePersonInput,
): Promise<PersonWithBalance> => {
  await assertNameAvailable(db, userId, input.name);
  const person = await insertPerson(db, userId, {
    ...input,
    aliases: normalizeAliases(input.name, input.aliases ?? []),
  });
  return { ...person, balances: {} };
};

export interface UpdatePersonInput extends Partial<CreatePersonInput> {
  archived?: boolean;
}

export const updatePerson = async (
  db: Db,
  userId: string,
  id: string,
  { archived, aliases, ...changes }: UpdatePersonInput,
): Promise<PersonWithBalance> => {
  const person = await getOwnedPerson(db, userId, id);
  if (changes.name && changes.name.toLowerCase() !== person.name.toLowerCase()) {
    await assertNameAvailable(db, userId, changes.name, id);
  }
  const name = changes.name ?? person.name;
  const update: Partial<PersonInput> = {
    ...changes,
    // Renaming can turn an alias into a copy of the name, so aliases are re-checked either way.
    ...(aliases !== undefined || changes.name
      ? { aliases: normalizeAliases(name, aliases ?? person.aliases) }
      : {}),
    ...(archived === undefined ? {} : { archivedAt: archived ? (person.archivedAt ?? new Date()) : null }),
  };

  await savePerson(db, id, update);
  return getPerson(db, userId, id);
};

/** Only people without transactions can be deleted; others should be archived. */
export const deletePerson = async (db: Db, userId: string, id: string): Promise<void> => {
  const person = await getOwnedPerson(db, userId, id);
  if ((await countPersonTransactions(db, userId, id)) > 0) {
    throw new ConflictError(`"${person.name}" has transactions and can't be deleted. Archive them instead.`);
  }
  await removePerson(db, id);
};
