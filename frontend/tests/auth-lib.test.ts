import { describe, expect, it } from 'vitest';
import { authErrorMessage, resetPasswordSchema, safeRedirect, signUpSchema } from '@/features/auth/lib';

describe('safeRedirect', () => {
  it('keeps in-app paths', () => {
    expect(safeRedirect('/transactions?type=EXPENSE')).toBe('/transactions?type=EXPENSE');
  });

  it.each(['https://evil.example', '//evil.example', '/\\evil.example', 'javascript:alert(1)', undefined])(
    'falls back for %j',
    (target) => {
      expect(safeRedirect(target)).toBe('/dashboard');
    },
  );
});

describe('auth messages and schemas', () => {
  it('maps Better Auth codes and rate limits to copy', () => {
    expect(authErrorMessage({ code: 'INVALID_EMAIL_OR_PASSWORD' })).toBe(
      'That email and password do not match.',
    );
    expect(authErrorMessage({ status: 429 })).toMatch(/Too many attempts/);
    expect(authErrorMessage({ code: 'SOMETHING_NEW' })).toBe('Something went wrong. Please try again.');
  });

  it('normalizes the email and requires 8+ characters', () => {
    const result = signUpSchema.safeParse({
      name: 'Maryam',
      email: ' Maryam@Example.COM ',
      password: 'short',
    });
    expect(result.success).toBe(false);
    const ok = signUpSchema.parse({ name: 'Maryam', email: ' Maryam@Example.COM ', password: 'long enough' });
    expect(ok.email).toBe('maryam@example.com');
  });

  it('requires matching passwords on reset', () => {
    expect(resetPasswordSchema.safeParse({ password: 'password1', confirm: 'password2' }).success).toBe(
      false,
    );
    expect(resetPasswordSchema.safeParse({ password: 'password1', confirm: 'password1' }).success).toBe(true);
  });
});
