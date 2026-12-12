/**
 * Tenant isolation, end to end: user B must not be able to read, change or reference anything
 * that belongs to user A, through any endpoint.
 *
 * Runs against a live server: `E2E_BASE_URL=http://localhost:8787/api npm run test:e2e`.
 * The server must allow the test origin (http://localhost:5173 unless E2E_ORIGIN is set).
 * Every `/{id}` endpoint in the OpenAPI spec is probed automatically, so new endpoints are covered
 * as soon as they exist (one without a known request body fails here until it gets one below).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { anonymous, type ApiClient, BASE_URL, signUp, TEST_PASSWORD } from './client';

type Json = Record<string, unknown>;
type Resource =
  | 'accounts'
  | 'categories'
  | 'transactions'
  | 'persons'
  | 'budgets'
  | 'goals'
  | 'bills'
  | 'reminders'
  | 'groups'
  | 'kametis';

/** Records inside a group, for nested paths like `/groups/{id}/expenses/{expenseId}`. */
type GroupPart = 'memberId' | 'otherMemberId' | 'expenseId' | 'settlementId' | 'inviteId';
/** Records inside a kameti, for paths like `/kametis/{id}/payments/{paymentId}`. */
type KametiPart = 'memberId' | 'otherMemberId' | 'paymentId' | 'inviteId' | 'round';

interface Owned {
  ids: Record<Resource, string>;
  group: Record<GroupPart, string>;
  kameti: Record<KametiPart, string>;
  /** Every id user A owns, to check that none of them shows up anywhere for user B. */
  all: string[];
}

const today = new Date().toISOString().slice(0, 10);
const nextMonth = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);

/** Valid request bodies for B's probes, so a 404 can't be a validation error in disguise. */
const probeBody = (path: string, method: string, own: Owned): Json | undefined => {
  if (method === 'get' || method === 'delete') return undefined;
  if (path.includes('/members')) return { displayName: 'Changed by someone else' };
  if (path.includes('/expenses')) return expenseBody(own);
  if (path.includes('/settlements')) return settlementBody(own);
  if (path.endsWith('/order')) return { memberIds: [own.kameti.memberId, own.kameti.otherMemberId] };
  if (path.endsWith('/payments')) return { memberId: own.kameti.memberId, round: 2 };
  if (path.endsWith('/payout')) return { received: true };
  if (path.endsWith('/confirm')) return undefined;
  if (path.endsWith('/invites')) return undefined;
  if (path.endsWith('/contributions')) return { amount: 100 };
  if (path.endsWith('/pay')) return { accountId: own.ids.accounts };
  if (path.endsWith('/restore')) return undefined;
  if (path.startsWith('/transactions')) return { note: 'changed by someone else' };
  if (path.startsWith('/budgets')) return { amount: 100 };
  if (path.startsWith('/reminders')) return { text: 'changed by someone else' };
  return { name: 'Changed by someone else' };
};

type Members = { group: Pick<Owned['group'], 'memberId' | 'otherMemberId'> };

const expenseBody = (own: Members): Json => ({
  description: 'Dinner',
  amount: 3_000,
  paidByMemberId: own.group.memberId,
  splitMethod: 'EQUAL',
  split: [{ memberId: own.group.memberId }, { memberId: own.group.otherMemberId }],
});

const settlementBody = (own: Members): Json => ({
  fromMemberId: own.group.otherMemberId,
  toMemberId: own.group.memberId,
  amount: 500,
});

/** Fills `path`'s placeholders with the given user's ids. */
const fillPath = (path: string, owned: Owned) => {
  const resource = path.split('/')[1] as Resource;
  const parts: Partial<Record<string, string>> = resource === 'kametis' ? owned.kameti : owned.group;
  return path
    .replace('{id}', owned.ids[resource] ?? 'x')
    .replace(/\{(\w+)\}/g, (_, name: string) => parts[name] ?? 'x');
};

interface GroupDetail {
  id: string;
  myMemberId: string;
  members: { id: string; isYou: boolean }[];
}

/** A group with a second member (a name only), one expense, one payment and an invite link. */
const createGroup = async (api: ApiClient, owner: string) => {
  const created = await api.request('POST', '/groups', { name: `${owner} trip` });
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  const groupId = (created.body as { data: GroupDetail }).data.id;
  const added = await api.request('POST', `/groups/${groupId}/members`, { displayName: `${owner} cousin` });
  expect(added.status, JSON.stringify(added.body)).toBe(201);
  const detail = (added.body as { data: GroupDetail }).data;
  const group = {
    memberId: detail.myMemberId,
    otherMemberId: detail.members.find((member) => !member.isYou)?.id ?? '',
  };
  const post = async (path: string, body?: Json) => {
    const response = await api.request('POST', `/groups/${groupId}${path}`, body);
    expect(response.status, `${path}: ${JSON.stringify(response.body)}`).toBe(201);
    return (response.body as { data: { id: string } }).data.id;
  };
  const expenseId = await post('/expenses', expenseBody({ group }));
  const settlementId = await post('/settlements', settlementBody({ group }));
  const inviteId = await post('/invites');
  return { groupId, group: { ...group, expenseId, settlementId, inviteId } };
};

interface KametiDetail extends GroupDetail {
  payments: { id: string }[];
}

/** A kameti with a second member (a name only), one payment (so it has started) and an invite link. */
const createKameti = async (api: ApiClient, owner: string) => {
  const send = async (method: string, path: string, body?: Json) => {
    const response = await api.request(method, path, body);
    expect(response.status, `${path}: ${JSON.stringify(response.body)}`).toBe(201);
    return (response.body as { data: KametiDetail }).data;
  };
  const { id } = await send('POST', '/kametis', {
    name: `${owner} kameti`,
    contributionAmount: 500_000,
    frequency: 'MONTHLY',
    startDate: today,
  });
  const detail = await send('POST', `/kametis/${id}/members`, { displayName: `${owner} neighbour` });
  const memberId = detail.myMemberId;
  const paid = await send('POST', `/kametis/${id}/payments`, { memberId, round: 1 });
  const invite = await send('POST', `/kametis/${id}/invites`);
  return {
    kametiId: id,
    kameti: {
      memberId,
      otherMemberId: detail.members.find((member) => !member.isYou)?.id ?? '',
      paymentId: paid.payments[0]?.id ?? '',
      inviteId: invite.id,
      round: '1',
    },
  };
};

const createData = async (api: ApiClient, owner: string): Promise<Owned> => {
  const data = async (method: string, path: string, body: Json) => {
    const response = await api.request(method, path, body);
    expect(response.status, `${method} ${path}: ${JSON.stringify(response.body)}`).toBe(201);
    return (response.body as { data: { id: string } }).data.id;
  };
  const accounts = await data('POST', '/accounts', {
    name: `${owner} wallet`,
    type: 'CASH',
    openingBalance: 500_000,
  });
  const savings = await data('POST', '/accounts', {
    name: `${owner} savings`,
    type: 'BANK',
    openingBalance: 0,
  });
  const categories = await data('POST', '/categories', { name: `${owner} hobby`, type: 'EXPENSE' });
  const persons = await data('POST', '/persons', { name: `${owner} friend` });
  const transactions = await data('POST', '/transactions', {
    type: 'EXPENSE',
    amount: 12_345,
    accountId: accounts,
    categoryId: categories,
    note: `${owner} note`,
  });
  const loan = await data('POST', '/transactions', {
    type: 'LEND',
    amount: 5_000,
    accountId: accounts,
    personId: persons,
  });
  const transfer = await data('POST', '/transactions', {
    type: 'TRANSFER',
    amount: 1_000,
    accountId: accounts,
    toAccountId: savings,
  });
  const budgets = await data('POST', '/budgets', { categoryId: categories, amount: 100_000 });
  const goals = await data('POST', '/goals', { name: `${owner} goal`, targetAmount: 1_000_000 });
  const bills = await data('POST', '/bills', {
    name: `${owner} bill`,
    amount: 99_900,
    nextDueOn: nextMonth,
    accountId: accounts,
    categoryId: categories,
  });
  const reminders = await data('POST', '/reminders', {
    text: `${owner} reminder`,
    dueAt: new Date(Date.now() + 86_400_000).toISOString(),
  });
  const { groupId: groups, group } = await createGroup(api, owner);
  const { kametiId: kametis, kameti } = await createKameti(api, owner);
  const ids = {
    accounts,
    categories,
    transactions,
    persons,
    budgets,
    goals,
    bills,
    reminders,
    groups,
    kametis,
  };
  const { round: _round, ...kametiIds } = kameti;
  return {
    ids,
    group,
    kameti,
    all: [
      ...Object.values(ids),
      ...Object.values(group),
      ...Object.values(kametiIds),
      savings,
      loan,
      transfer,
    ],
  };
};

/** What user A can see; compared before and after B's attempts. */
const snapshot = async (api: ApiClient) => {
  const paths = [
    '/accounts',
    '/categories',
    '/transactions',
    '/persons',
    '/budgets',
    '/goals',
    '/bills',
    '/reminders',
    '/groups',
    '/kametis',
  ];
  const lists = await Promise.all(paths.map((path) => api.request('GET', path)));
  lists.forEach((response, index) => expect(response.status, paths[index]).toBe(200));
  return Object.fromEntries(paths.map((path, index) => [path, lists[index].body]));
};

describe.skipIf(!BASE_URL)('tenant isolation', () => {
  let alice: ApiClient;
  let bob: ApiClient;
  let aliceData: Owned;
  let bobData: Owned;
  let before: Awaited<ReturnType<typeof snapshot>>;
  let paths: Record<string, Record<string, unknown>>;

  beforeAll(async () => {
    [alice, bob] = await Promise.all([signUp('Alice'), signUp('Bob')]);
    aliceData = await createData(alice, 'Alice');
    bobData = await createData(bob, 'Bob');
    before = await snapshot(alice);
    paths = ((await bob.request('GET', '/openapi.json')).body as { paths: typeof paths }).paths;
  }, 300_000);

  it("gives 404 for every /{id} endpoint called with another user's id", async () => {
    const probed: string[] = [];
    for (const [path, operations] of Object.entries(paths)) {
      if (!path.includes('{id}')) continue;
      const resource = path.split('/')[1] as Resource;
      const id = aliceData.ids[resource];
      expect(id, `no test data for ${path}; add it to createData`).toBeTruthy();
      for (const method of Object.keys(operations)) {
        const response = await bob.request(
          method.toUpperCase(),
          fillPath(path, aliceData),
          probeBody(path, method, bobData),
        );
        expect(response.status, `${method.toUpperCase()} ${path}: ${JSON.stringify(response.body)}`).toBe(
          404,
        );
        probed.push(`${method} ${path}`);
      }
    }
    expect(probed.length).toBeGreaterThanOrEqual(52);
  }, 300_000);

  it("never lists or counts another user's data", async () => {
    const listPaths = [
      '/accounts',
      '/categories?includeArchived=true',
      '/transactions?includeDeleted=true',
      '/persons?includeArchived=true',
      '/budgets',
      '/goals',
      '/bills',
      '/reminders?includeSent=true',
      '/stats/summary?period=year',
      '/stats/trend?period=year',
      '/telegram/link',
      '/me/export',
      '/groups?includeArchived=true',
      '/kametis',
      '/insights',
    ];
    for (const path of listPaths) {
      const response = await bob.request('GET', path);
      expect(response.status, path).toBe(200);
      const text = JSON.stringify(response.body);
      for (const id of aliceData.all) expect(text, `${path} leaks ${id}`).not.toContain(id);
      expect(text, `${path} shows Alice's names`).not.toContain('Alice');
    }
    const summary = (await bob.request('GET', '/stats/summary?period=year')).body as {
      data: { expense: number };
    };
    expect(summary.data.expense).toBe(12_345); // Bob's own expense only
  });

  it("rejects references to another user's records", async () => {
    const own = bobData.ids;
    const other = aliceData.ids;
    const attempts: [string, string, Json][] = [
      ['POST', '/transactions', { type: 'EXPENSE', amount: 100, accountId: other.accounts }],
      [
        'POST',
        '/transactions',
        { type: 'EXPENSE', amount: 100, accountId: own.accounts, categoryId: other.categories },
      ],
      [
        'POST',
        '/transactions',
        { type: 'LEND', amount: 100, accountId: own.accounts, personId: other.persons },
      ],
      [
        'POST',
        '/transactions',
        { type: 'TRANSFER', amount: 100, accountId: own.accounts, toAccountId: other.accounts },
      ],
      ['PATCH', `/transactions/${own.transactions}`, { accountId: other.accounts }],
      ['PATCH', `/transactions/${own.transactions}`, { categoryId: other.categories }],
      ['POST', '/budgets', { categoryId: other.categories, amount: 100 }],
      ['POST', '/bills', { name: 'x', amount: 100, nextDueOn: today, accountId: other.accounts }],
      ['POST', '/bills', { name: 'y', amount: 100, nextDueOn: today, categoryId: other.categories }],
      ['POST', `/bills/${own.bills}/pay`, { accountId: other.accounts }],
      // Someone from another group can't pay for, share in or settle up in Bob's group.
      [
        'POST',
        `/groups/${own.groups}/expenses`,
        { ...expenseBody(bobData), paidByMemberId: aliceData.group.memberId },
      ],
      [
        'POST',
        `/groups/${own.groups}/expenses`,
        { ...expenseBody(bobData), split: [{ memberId: aliceData.group.otherMemberId }] },
      ],
      [
        'POST',
        `/groups/${own.groups}/settlements`,
        { ...settlementBody(bobData), toMemberId: aliceData.group.memberId },
      ],
      // Nor can anyone from another kameti be paid for or put in the payout order of Bob's.
      ['POST', `/kametis/${own.kametis}/payments`, { memberId: aliceData.kameti.memberId, round: 2 }],
      [
        'PUT',
        `/kametis/${own.kametis}/order`,
        { memberIds: [bobData.kameti.memberId, aliceData.kameti.otherMemberId] },
      ],
    ];
    for (const [method, path, body] of attempts) {
      const response = await bob.request(method, path, body);
      expect([400, 404], `${method} ${path} ${JSON.stringify(body)} → ${response.status}`).toContain(
        response.status,
      );
    }
  });

  it("puts the user's own data, and only that, in the backup", async () => {
    const backup = (await bob.request('GET', '/me/export')).body as Record<string, { id: string }[]>;
    for (const key of ['accounts', 'categories', 'transactions', 'people', 'budgets', 'goals', 'bills']) {
      expect(backup[key]?.length, key).toBeGreaterThan(0);
    }
    expect(backup.transactions.map((t) => t.id)).toContain(bobData.ids.transactions);
  });

  it("deletes an account with everything in it, and nothing of anyone else's", async () => {
    const carol = await signUp('Carol');
    await createData(carol, 'Carol');
    const wrong = await carol.request('POST', '/auth/delete-user', { password: 'not-my-password' });
    expect(wrong.status).toBe(400);
    const deleted = await carol.request('POST', '/auth/delete-user', { password: TEST_PASSWORD });
    expect(deleted.status, JSON.stringify(deleted.body)).toBe(200);
    expect((await carol.request('GET', '/me')).status).toBe(401);
  }, 180_000);

  it("leaves the other user's data exactly as it was", async () => {
    expect(await snapshot(alice)).toEqual(before);
  });

  it('requires a session everywhere except health, public config, docs and the Telegram webhook', async () => {
    const guest = anonymous();
    const open = new Set(['/health', '/config', '/openapi.json', '/docs']);
    for (const [path, operations] of Object.entries(paths)) {
      if (open.has(path) || path.startsWith('/auth')) continue;
      for (const method of Object.keys(operations)) {
        const response = await guest.request(
          method.toUpperCase(),
          fillPath(path, aliceData),
          probeBody(path, method, aliceData),
        );
        expect(response.status, `${method.toUpperCase()} ${path}`).toBe(401);
      }
    }
  });
});
