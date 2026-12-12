import { describe, expect, it } from 'vitest';
import { changePasswordSchema } from '@/features/auth/lib';
import {
  hasPasswordSignIn,
  isDeleteConfirmed,
  linkedSince,
  providerName,
  splitArchived,
  telegramAccountLabel,
} from '@/features/settings/lib';

describe('sign-in methods', () => {
  it('knows when the user has a password', () => {
    expect(hasPasswordSignIn(['credential', 'google'])).toBe(true);
    expect(hasPasswordSignIn(['google'])).toBe(false);
  });

  it('names providers for people', () => {
    expect(providerName('credential')).toBe('Email and password');
    expect(providerName('google')).toBe('Google');
    expect(providerName('github')).toBe('Github');
  });
});

describe('isDeleteConfirmed', () => {
  it('needs the exact word, forgiving spaces around it', () => {
    expect(isDeleteConfirmed(' DELETE ')).toBe(true);
    expect(isDeleteConfirmed('delete')).toBe(false);
    expect(isDeleteConfirmed('')).toBe(false);
  });
});

describe('splitArchived', () => {
  it('keeps order and separates archived items', () => {
    const items = [
      { id: 'a', archivedAt: null },
      { id: 'b', archivedAt: '2026-12-01T00:00:00.000Z' },
      { id: 'c', archivedAt: null },
    ];
    const { active, archived } = splitArchived(items);
    expect(active.map((item) => item.id)).toEqual(['a', 'c']);
    expect(archived.map((item) => item.id)).toEqual(['b']);
  });
});

describe('telegram labels', () => {
  it('prefers the @username, then the first name', () => {
    expect(telegramAccountLabel({ username: 'ali_k', firstName: 'Ali' })).toBe('Connected as @ali_k');
    expect(telegramAccountLabel({ username: null, firstName: 'Ali' })).toBe('Connected as Ali');
    expect(telegramAccountLabel({ username: null, firstName: null })).toBe('Connected');
  });

  it("dates the link in the user's timezone", () => {
    // 21:30 UTC on the 11th is already the 12th in Karachi.
    expect(linkedSince('2026-12-11T21:30:00.000Z', 'Asia/Karachi')).toBe('Linked on 12 Dec 2026');
  });
});

describe('changePasswordSchema', () => {
  const base = { currentPassword: 'old-password', newPassword: 'new-password-1', confirm: 'new-password-1' };

  it('accepts a matching new password', () => {
    expect(changePasswordSchema.safeParse(base).success).toBe(true);
  });

  it('rejects a mismatch, a short password and reusing the current one', () => {
    const issue = (values: typeof base) =>
      changePasswordSchema.safeParse(values).error?.issues[0]?.path.join('.');
    expect(issue({ ...base, confirm: 'other' })).toBe('confirm');
    expect(issue({ ...base, newPassword: 'short', confirm: 'short' })).toBe('newPassword');
    expect(issue({ ...base, newPassword: 'old-password', confirm: 'old-password' })).toBe('newPassword');
  });
});
