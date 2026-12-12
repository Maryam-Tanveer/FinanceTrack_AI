/**
 * Shared groups, end to end: invite links, claiming a place, who may change what, balances and
 * "who pays whom", leaving, and what happens to a group when its owner deletes their account.
 *
 * Runs against a live server: `E2E_BASE_URL=http://localhost:8787/api npm run test:e2e`.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { type ApiClient, BASE_URL, signUp, TEST_PASSWORD } from './client';

interface Member {
  id: string;
  displayName: string;
  role: string;
  isYou: boolean;
  hasAccount: boolean;
  balance: number;
  leftAt: string | null;
}

interface Group {
  id: string;
  myRole: string;
  myMemberId: string;
  totalSpent: number;
  members: Member[];
  transfers: { fromMemberId: string; toMemberId: string; amount: number }[];
}

const ok = async <T>(promise: Promise<{ status: number; body: unknown }>, status = 200): Promise<T> => {
  const response = await promise;
  expect(response.status, JSON.stringify(response.body)).toBe(status);
  return (response.body as { data: T }).data;
};

/** The value, or a failed test saying what was missing. */
const found = <T>(value: T | undefined, what: string): T => {
  if (value === undefined) throw new Error(`${what} not found`);
  return value;
};

const byName = (group: Group, name: string) => {
  const member = group.members.find((item) => item.displayName === name);
  if (!member) throw new Error(`${name} is not in ${JSON.stringify(group.members)}`);
  return member;
};

describe.skipIf(!BASE_URL)('shared groups', () => {
  let owner: ApiClient;
  let friend: ApiClient;
  let stranger: ApiClient;
  let group: Group;
  let code: string;

  beforeAll(async () => {
    [owner, friend, stranger] = await Promise.all([signUp('Hina'), signUp('Saad'), signUp('Zara')]);
    group = await ok<Group>(owner.request('POST', '/groups', { name: 'Hunza trip' }), 201);
    group = await ok<Group>(
      owner.request('POST', `/groups/${group.id}/members`, { displayName: 'Saad' }),
      201,
    );
    group = await ok<Group>(
      owner.request('POST', `/groups/${group.id}/members`, { displayName: 'Ahmed' }),
      201,
    );
    code = (await ok<{ code: string }>(owner.request('POST', `/groups/${group.id}/invites`), 201)).code;
  }, 60_000);

  it('makes the creator the owner, and refuses a second member with the same name', async () => {
    expect(group.myRole).toBe('OWNER');
    expect(group.members.map((member) => member.displayName).sort()).toEqual(['Ahmed', 'Hina', 'Saad']);
    const duplicate = await owner.request('POST', `/groups/${group.id}/members`, { displayName: ' saad ' });
    expect(duplicate.status).toBe(409);
  });

  it('lets a friend open the invite and claim the place made for them', async () => {
    const preview = await ok<{ openPlaces: { id: string; displayName: string }[]; alreadyMember: boolean }>(
      friend.request('GET', `/invites/${code}`),
    );
    expect(preview.alreadyMember).toBe(false);
    expect(preview.openPlaces.map((place) => place.displayName).sort()).toEqual(['Ahmed', 'Saad']);

    const saad = byName(group, 'Saad');
    const joined = await ok<Group>(friend.request('POST', `/invites/${code}/accept`, { memberId: saad.id }));
    expect(joined.myMemberId).toBe(saad.id);
    expect(joined.myRole).toBe('MEMBER');
    expect(byName(joined, 'Saad').isYou).toBe(true);
    expect(byName(joined, 'Hina').isYou).toBe(false);
    // Nobody sees anybody else's user id or email.
    expect(JSON.stringify(joined)).not.toMatch(/userId|email|@example\.com/);

    const taken = await stranger.request('POST', `/invites/${code}/accept`, { memberId: saad.id });
    expect(taken.status).toBe(409);
  });

  it('works out balances and the fewest payments to settle up', async () => {
    const hina = byName(group, 'Hina').id;
    const saad = byName(group, 'Saad').id;
    const ahmed = byName(group, 'Ahmed').id;
    // Hina pays Rs 9,000 for the hotel, split equally three ways.
    await ok(
      owner.request('POST', `/groups/${group.id}/expenses`, {
        description: 'Hotel',
        amount: 900_000,
        paidByMemberId: hina,
        splitMethod: 'EQUAL',
        split: [{ memberId: hina }, { memberId: saad }, { memberId: ahmed }],
      }),
      201,
    );
    // Saad pays Rs 3,000 for fuel: 2 shares for Hina (she drove twice), 1 for Saad.
    await ok(
      friend.request('POST', `/groups/${group.id}/expenses`, {
        description: 'Fuel',
        amount: 300_000,
        paidByMemberId: saad,
        splitMethod: 'SHARES',
        split: [
          { memberId: hina, value: 2 },
          { memberId: saad, value: 1 },
        ],
      }),
      201,
    );
    const now = await ok<Group>(friend.request('GET', `/groups/${group.id}`));
    expect(now.totalSpent).toBe(1_200_000);
    // Hina: +9,000 − 3,000 − 2,000 = +4,000. Saad: +3,000 − 3,000 − 1,000 = −1,000. Ahmed: −3,000.
    expect(byName(now, 'Hina').balance).toBe(400_000);
    expect(byName(now, 'Saad').balance).toBe(-100_000);
    expect(byName(now, 'Ahmed').balance).toBe(-300_000);
    expect(now.transfers).toEqual([
      { fromMemberId: ahmed, toMemberId: hina, amount: 300_000 },
      { fromMemberId: saad, toMemberId: hina, amount: 100_000 },
    ]);

    const list = await ok<{ id: string; myBalance: number; memberCount: number }[]>(
      friend.request('GET', '/groups'),
    );
    expect(list).toEqual([expect.objectContaining({ id: group.id, myBalance: -100_000, memberCount: 3 })]);
  });

  it('rejects a split that does not add up', async () => {
    const response = await owner.request('POST', `/groups/${group.id}/expenses`, {
      description: 'Jeep',
      amount: 10_000,
      paidByMemberId: byName(group, 'Hina').id,
      splitMethod: 'PERCENTAGE',
      split: [{ memberId: byName(group, 'Hina').id, value: 5000 }],
    });
    expect(response.status).toBe(400);
    expect(JSON.stringify(response.body)).toContain('100%');
  });

  it('lets only the person who added an expense, or a manager, change it', async () => {
    const activity = await ok<
      { kind: string; expense?: { id: string; description: string; canEdit: boolean } }[]
    >(friend.request('GET', `/groups/${group.id}/activity`));
    const hotel = found(activity.find((item) => item.expense?.description === 'Hotel')?.expense, 'Hotel');
    const fuel = found(activity.find((item) => item.expense?.description === 'Fuel')?.expense, 'Fuel');
    expect(hotel.canEdit).toBe(false);
    expect(fuel.canEdit).toBe(true);
    expect((await friend.request('DELETE', `/groups/${group.id}/expenses/${hotel.id}`)).status).toBe(403);
    // Members can't rename the group or change roles.
    expect((await friend.request('PATCH', `/groups/${group.id}`, { name: 'Mine now' })).status).toBe(403);
    const promote = await friend.request('PATCH', `/groups/${group.id}/members/${group.myMemberId}`, {
      role: 'MEMBER',
    });
    expect(promote.status).toBe(403);
  });

  it('records payments, and lets nobody leave while money is owed', async () => {
    const saad = byName(group, 'Saad').id;
    const hina = byName(group, 'Hina').id;
    expect((await friend.request('DELETE', `/groups/${group.id}/members/${saad}`)).status).toBe(409);
    await ok(
      friend.request('POST', `/groups/${group.id}/settlements`, {
        fromMemberId: saad,
        toMemberId: hina,
        amount: 100_000,
        note: 'JazzCash',
      }),
      201,
    );
    const now = await ok<Group>(friend.request('GET', `/groups/${group.id}`));
    expect(byName(now, 'Saad').balance).toBe(0);
    expect(byName(now, 'Hina').balance).toBe(300_000);
    expect(now.transfers).toHaveLength(1);
  });

  it('keeps an outsider out, even one who knows the ids', async () => {
    expect((await stranger.request('GET', `/groups/${group.id}`)).status).toBe(404);
    expect((await stranger.request('GET', `/groups/${group.id}/activity`)).status).toBe(404);
    expect(await ok(stranger.request('GET', '/groups'))).toEqual([]);
  });

  it('stops working once the invite is turned off', async () => {
    const detail = await ok<{ invites: { id: string; code: string }[] }>(
      owner.request('GET', `/groups/${group.id}`),
    );
    const invite = found(
      detail.invites.find((item) => item.code === code),
      'Invite',
    );
    expect((await owner.request('DELETE', `/groups/${group.id}/invites/${invite.id}`)).status).toBe(204);
    expect((await stranger.request('GET', `/invites/${code}`)).status).toBe(404);
    expect((await stranger.request('POST', `/invites/${code}/accept`, {})).status).toBe(404);
  });

  it('refuses to delete a group while money is owed', async () => {
    expect((await owner.request('DELETE', `/groups/${group.id}`)).status).toBe(409);
  });

  it("hands the group over when the owner deletes their account, keeping everyone's history", async () => {
    const deleted = await owner.request('POST', '/auth/delete-user', { password: TEST_PASSWORD });
    expect(deleted.status, JSON.stringify(deleted.body)).toBe(200);

    const now = await ok<Group>(friend.request('GET', `/groups/${group.id}`));
    expect(now.myRole).toBe('OWNER');
    expect(now.totalSpent).toBe(1_200_000);
    // Hina's place stays, without an account, so what Ahmed owes her still adds up.
    expect(byName(now, 'Hina')).toMatchObject({ hasAccount: false, role: 'MEMBER', balance: 300_000 });
    const activity = await ok<unknown[]>(friend.request('GET', `/groups/${group.id}/activity`));
    expect(activity).toHaveLength(3);
  });

  it('lets the owner delete a group once everyone is settled, history and all', async () => {
    const solo = await signUp('Nadia');
    let trip = await ok<Group>(solo.request('POST', '/groups', { name: 'Day out' }), 201);
    trip = await ok<Group>(solo.request('POST', `/groups/${trip.id}/members`, { displayName: 'Omar' }), 201);
    const omar = byName(trip, 'Omar').id;
    await ok(
      solo.request('POST', `/groups/${trip.id}/expenses`, {
        description: 'Lunch',
        amount: 2_000,
        paidByMemberId: trip.myMemberId,
        splitMethod: 'EQUAL',
        split: [{ memberId: trip.myMemberId }, { memberId: omar }],
      }),
      201,
    );
    await ok(
      solo.request('POST', `/groups/${trip.id}/settlements`, {
        fromMemberId: omar,
        toMemberId: trip.myMemberId,
        amount: 1_000,
      }),
      201,
    );
    expect((await solo.request('DELETE', `/groups/${trip.id}`)).status).toBe(204);
    expect((await solo.request('GET', `/groups/${trip.id}`)).status).toBe(404);
  });

  it('deletes a group with nobody else in it along with its owner', async () => {
    const loner = await signUp('Loner');
    const solo = await ok<Group>(loner.request('POST', '/groups', { name: 'Just me' }), 201);
    await ok(loner.request('POST', `/groups/${solo.id}/invites`), 201);
    const deleted = await loner.request('POST', '/auth/delete-user', { password: TEST_PASSWORD });
    expect(deleted.status, JSON.stringify(deleted.body)).toBe(200);
  });
});
