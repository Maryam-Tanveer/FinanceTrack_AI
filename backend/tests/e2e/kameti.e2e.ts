/**
 * Kameti, end to end: setting it up, the payout order, invite links, members marking their own
 * payments and the organizer confirming them, handing over each pot, what locks once money has
 * moved, and what happens when the organizer deletes their account.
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
  payoutRound: number;
  payoutReceivedAt: string | null;
  paidIn: number;
  takenOut: number;
}

interface Payment {
  id: string;
  memberId: string;
  round: number;
  amount: number;
  confirmedAt: string | null;
  canUndo: boolean;
}

interface Kameti {
  id: string;
  status: string;
  myRole: string;
  myMemberId: string;
  started: boolean;
  pot: number;
  totalRounds: number;
  currentRound: number;
  members: Member[];
  rounds: { round: number; dueDate: string; recipientMemberId: string | null; collected: number }[];
  payments: Payment[];
  invites: { id: string; code: string }[];
}

const ok = async <T>(promise: Promise<{ status: number; body: unknown }>, status = 200): Promise<T> => {
  const response = await promise;
  expect(response.status, JSON.stringify(response.body)).toBe(status);
  return (response.body as { data: T }).data;
};

const byName = (kameti: Kameti, name: string) => {
  const member = kameti.members.find((item) => item.displayName === name);
  if (!member) throw new Error(`${name} is not in ${JSON.stringify(kameti.members)}`);
  return member;
};

const CONTRIBUTION = 1_000_000; // Rs 10,000

describe.skipIf(!BASE_URL)('kameti', () => {
  let organizer: ApiClient;
  let friend: ApiClient;
  let stranger: ApiClient;
  let kameti: Kameti;
  let code: string;
  const path = () => `/kametis/${kameti.id}`;

  beforeAll(async () => {
    [organizer, friend, stranger] = await Promise.all([signUp('Amina'), signUp('Bilal'), signUp('Zara')]);
    kameti = await ok<Kameti>(
      organizer.request('POST', '/kametis', {
        name: 'Office kameti',
        contributionAmount: CONTRIBUTION,
        frequency: 'MONTHLY',
        startDate: '2027-01-31',
      }),
      201,
    );
    for (const displayName of ['Bilal', 'Sana']) {
      kameti = await ok<Kameti>(organizer.request('POST', `${path()}/members`, { displayName }), 201);
    }
    code = (await ok<{ code: string }>(organizer.request('POST', `${path()}/invites`), 201)).code;
  }, 120_000);

  it('makes the creator the organizer and gives everyone a turn', async () => {
    expect(kameti.myRole).toBe('ORGANIZER');
    expect(kameti.members.map((member) => [member.displayName, member.payoutRound])).toEqual([
      ['Amina', 1],
      ['Bilal', 2],
      ['Sana', 3],
    ]);
    expect(kameti.totalRounds).toBe(3);
    expect(kameti.pot).toBe(3 * CONTRIBUTION);
    expect(kameti.rounds.map((round) => round.dueDate)).toEqual(['2027-01-31', '2027-02-28', '2027-03-31']);
    const duplicate = await organizer.request('POST', `${path()}/members`, { displayName: ' sana ' });
    expect(duplicate.status).toBe(409);
  });

  it('lets the organizer set the payout order', async () => {
    const order = [byName(kameti, 'Sana').id, byName(kameti, 'Amina').id, byName(kameti, 'Bilal').id];
    kameti = await ok<Kameti>(organizer.request('PUT', `${path()}/order`, { memberIds: order }));
    expect(kameti.members.map((member) => member.displayName)).toEqual(['Sana', 'Amina', 'Bilal']);
    const partial = await organizer.request('PUT', `${path()}/order`, { memberIds: order.slice(0, 2) });
    expect(partial.status).toBe(400);
  });

  it('hides the kameti from outsiders', async () => {
    expect((await stranger.request('GET', path())).status).toBe(404);
    expect(
      (
        await stranger.request('POST', `${path()}/payments`, {
          memberId: kameti.myMemberId,
          round: 1,
        })
      ).status,
    ).toBe(404);
    const list = await ok<unknown[]>(stranger.request('GET', '/kametis'));
    expect(list).toHaveLength(0);
  });

  it('lets a friend claim their name through the invite', async () => {
    const preview = await ok<{ openPlaces: { displayName: string }[]; canJoinAsNew: boolean }>(
      friend.request('GET', `/kameti-invites/${code}`),
    );
    expect(preview.openPlaces.map((place) => place.displayName).sort()).toEqual(['Bilal', 'Sana']);
    expect(preview.canJoinAsNew).toBe(true);
    const joined = await ok<Kameti>(
      friend.request('POST', `/kameti-invites/${code}/accept`, { memberId: byName(kameti, 'Bilal').id }),
    );
    expect(joined.myRole).toBe('MEMBER');
    expect(byName(joined, 'Bilal')).toMatchObject({ isYou: true, hasAccount: true, payoutRound: 3 });
    // Members don't see invite links, and can't add people or change the order.
    expect(joined.invites).toEqual([]);
    expect((await friend.request('POST', `${path()}/members`, { displayName: 'Omar' })).status).toBe(403);
    expect((await friend.request('POST', `${path()}/invites`)).status).toBe(403);
  });

  it("lets a member mark their own payment, which waits for the organizer's confirmation", async () => {
    const bilal = byName(kameti, 'Bilal').id;
    let mine = await ok<Kameti>(
      friend.request('POST', `${path()}/payments`, { memberId: bilal, round: 1 }),
      201,
    );
    const payment = mine.payments.find((item) => item.memberId === bilal);
    expect(payment).toMatchObject({ round: 1, amount: CONTRIBUTION, confirmedAt: null, canUndo: true });
    expect(mine.rounds[0]?.collected).toBe(0);

    // Not someone else's, and not twice.
    const forSana = await friend.request('POST', `${path()}/payments`, {
      memberId: byName(kameti, 'Sana').id,
      round: 1,
    });
    expect(forSana.status).toBe(403);
    const twice = await friend.request('POST', `${path()}/payments`, { memberId: bilal, round: 1 });
    expect(twice.status).toBe(409);

    kameti = await ok<Kameti>(organizer.request('POST', `${path()}/payments/${payment?.id}/confirm`));
    expect(kameti.rounds[0]?.collected).toBe(CONTRIBUTION);
    mine = await ok<Kameti>(friend.request('GET', path()));
    // Once confirmed, only the organizer can undo it.
    expect(mine.payments.find((item) => item.id === payment?.id)?.canUndo).toBe(false);
    expect((await friend.request('DELETE', `${path()}/payments/${payment?.id}`)).status).toBe(403);
  });

  it('fixes the people, amount and dates once money has moved', async () => {
    for (const member of ['Amina', 'Sana']) {
      kameti = await ok<Kameti>(
        organizer.request('POST', `${path()}/payments`, { memberId: byName(kameti, member).id, round: 1 }),
        201,
      );
    }
    expect(kameti.started).toBe(true);
    expect(kameti.rounds[0]?.collected).toBe(3 * CONTRIBUTION);
    expect((await organizer.request('POST', `${path()}/members`, { displayName: 'Omar' })).status).toBe(409);
    expect((await organizer.request('PATCH', path(), { contributionAmount: 5_000 })).status).toBe(409);
    expect((await organizer.request('DELETE', `${path()}/members/${byName(kameti, 'Sana').id}`)).status).toBe(
      409,
    );
    const late = await stranger.request('GET', `/kameti-invites/${code}`);
    expect((late.body as { data: { canJoinAsNew: boolean } }).data.canJoinAsNew).toBe(false);
    expect((await stranger.request('POST', `/kameti-invites/${code}/accept`, {})).status).toBe(409);
    // Renaming is still fine.
    kameti = await ok<Kameti>(
      organizer.request('PATCH', `${path()}/members/${byName(kameti, 'Sana').id}`, { displayName: 'Sana B' }),
    );
    expect(byName(kameti, 'Sana B').payoutRound).toBe(1);
  });

  it('hands over the pot and keeps that turn fixed', async () => {
    expect((await friend.request('PUT', `${path()}/rounds/1/payout`, { received: true })).status).toBe(403);
    kameti = await ok<Kameti>(organizer.request('PUT', `${path()}/rounds/1/payout`, { received: true }));
    expect(kameti.currentRound).toBe(2);
    expect(byName(kameti, 'Sana B')).toMatchObject({ takenOut: 3 * CONTRIBUTION, paidIn: CONTRIBUTION });

    const sana = byName(kameti, 'Sana B').id;
    const amina = byName(kameti, 'Amina').id;
    const bilal = byName(kameti, 'Bilal').id;
    const moved = await organizer.request('PUT', `${path()}/order`, { memberIds: [amina, sana, bilal] });
    expect(moved.status).toBe(400);
    kameti = await ok<Kameti>(
      organizer.request('PUT', `${path()}/order`, { memberIds: [sana, bilal, amina] }),
    );
    expect(byName(kameti, 'Bilal').payoutRound).toBe(2);
  });

  it('only deletes a running kameti after it is cancelled', async () => {
    expect((await organizer.request('DELETE', path())).status).toBe(409);
    kameti = await ok<Kameti>(organizer.request('PATCH', path(), { cancelled: true }));
    expect(kameti.status).toBe('CANCELLED');
    expect(
      (await organizer.request('POST', `${path()}/payments`, { memberId: kameti.myMemberId, round: 2 }))
        .status,
    ).toBe(409);
    kameti = await ok<Kameti>(organizer.request('PATCH', path(), { cancelled: false }));
    expect(kameti.status).toBe('ACTIVE');
  });

  it('passes the kameti on when the organizer deletes their account, payments and all', async () => {
    const deleted = await organizer.request('POST', '/auth/delete-user', { password: TEST_PASSWORD });
    expect(deleted.status, JSON.stringify(deleted.body)).toBe(200);
    const now = await ok<Kameti>(friend.request('GET', path()));
    expect(now.myRole).toBe('ORGANIZER');
    expect(byName(now, 'Amina')).toMatchObject({ hasAccount: false, role: 'MEMBER' });
    expect(now.payments.filter((payment) => payment.confirmedAt)).toHaveLength(3);
    expect(now.rounds[0]?.collected).toBe(3 * CONTRIBUTION);
  });

  it('finishes once every pot is handed over', async () => {
    await ok(friend.request('PUT', `${path()}/rounds/2/payout`, { received: true }));
    let now = await ok<Kameti>(friend.request('PUT', `${path()}/rounds/3/payout`, { received: true }));
    expect(now.status).toBe('COMPLETED');
    now = await ok<Kameti>(friend.request('PUT', `${path()}/rounds/3/payout`, { received: false }));
    expect(now).toMatchObject({ status: 'ACTIVE', currentRound: 3 });
  });

  it('deletes a kameti that never started, and one with nobody else along with its organizer', async () => {
    const solo = await signUp('Nadia');
    const draft = await ok<Kameti>(
      solo.request('POST', '/kametis', {
        name: 'Draft',
        contributionAmount: 500_000,
        frequency: 'WEEKLY',
        startDate: '2027-02-01',
      }),
      201,
    );
    expect((await solo.request('DELETE', `/kametis/${draft.id}`)).status).toBe(204);
    await ok(
      solo.request('POST', '/kametis', {
        name: 'Mine',
        contributionAmount: 500_000,
        frequency: 'WEEKLY',
        startDate: '2027-02-01',
      }),
      201,
    );
    const deleted = await solo.request('POST', '/auth/delete-user', { password: TEST_PASSWORD });
    expect(deleted.status, JSON.stringify(deleted.body)).toBe(200);
  });
});
