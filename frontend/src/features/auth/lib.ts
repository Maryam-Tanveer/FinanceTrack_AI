import { z } from 'zod';

export const MIN_PASSWORD_LENGTH = 8;

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.'));
const newPassword = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters.`)
  .max(128, 'Use 128 characters or fewer.');

export const signInSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.'),
});

export const signUpSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(80, 'Use 80 characters or fewer.'),
  email,
  password: newPassword,
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({ password: newPassword, confirm: z.string() })
  .refine((values) => values.password === values.confirm, {
    message: 'The passwords do not match.',
    path: ['confirm'],
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.'),
    newPassword,
    confirm: z.string(),
  })
  .refine((values) => values.newPassword === values.confirm, {
    message: 'The passwords do not match.',
    path: ['confirm'],
  })
  .refine((values) => values.newPassword !== values.currentPassword, {
    message: 'Choose a password different from the current one.',
    path: ['newPassword'],
  });

export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;
export type SignInValues = z.infer<typeof signInSchema>;
export type SignUpValues = z.infer<typeof signUpSchema>;
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

/** Better Auth error codes → copy for the user. */
const AUTH_MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'That email and password do not match.',
  EMAIL_NOT_VERIFIED: 'Verify your email first. We sent you a link when you signed up.',
  USER_ALREADY_EXISTS: 'An account with this email already exists. Sign in instead.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'An account with this email already exists. Sign in instead.',
  PASSWORD_TOO_SHORT: `Use at least ${MIN_PASSWORD_LENGTH} characters.`,
  INVALID_TOKEN: 'This link is invalid or has already been used.',
  TOKEN_EXPIRED: 'This link has expired. Request a new one.',
  INVALID_PASSWORD: 'That password is not right.',
  PASSWORD_TOO_LONG: 'Use 128 characters or fewer.',
  SESSION_EXPIRED: 'For your safety, sign out and sign in again, then try once more.',
  CREDENTIAL_ACCOUNT_NOT_FOUND: 'This account signs in with Google and has no password.',
};

export interface AuthErrorLike {
  code?: string;
  message?: string;
  status?: number;
}

export const authErrorMessage = (error: AuthErrorLike | null | undefined): string => {
  if (error?.status === 429) return 'Too many attempts. Wait a minute and try again.';
  return (error?.code && AUTH_MESSAGES[error.code]) || 'Something went wrong. Please try again.';
};

/**
 * Only same-app paths are allowed as a post-sign-in destination, so a crafted link
 * cannot send the user to another site.
 */
export const safeRedirect = (target: string | undefined, fallback = '/dashboard'): string =>
  target && target.startsWith('/') && !target.startsWith('//') && !target.startsWith('/\\')
    ? target
    : fallback;

/** An absolute URL in this app, for links the backend puts in emails or redirects to. */
export const appUrl = (path: string): string => new URL(path, window.location.origin).toString();
