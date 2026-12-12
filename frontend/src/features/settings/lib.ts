import { z } from 'zod';

/** What the user types to confirm deleting their account. */
export const DELETE_CONFIRMATION = 'DELETE';

export const profileSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(80, 'Use 80 characters or fewer.'),
});
export type ProfileValues = z.infer<typeof profileSchema>;

export const categoryFormSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(40, 'Use 40 characters or fewer.'),
  icon: z.string().min(1),
});
export type CategoryFormValues = z.infer<typeof categoryFormSchema>;

/** Better Auth's id for email-and-password sign-in. */
const PASSWORD_PROVIDER = 'credential';

export const hasPasswordSignIn = (providers: readonly string[]): boolean =>
  providers.includes(PASSWORD_PROVIDER);

const PROVIDER_NAMES: Record<string, string> = { credential: 'Email and password', google: 'Google' };

export const providerName = (provider: string): string =>
  PROVIDER_NAMES[provider] ?? provider.charAt(0).toUpperCase() + provider.slice(1);

interface Archivable {
  archivedAt: string | null;
}

/** Active ones first (in their saved order), archived ones separately. */
export const splitArchived = <T extends Archivable>(items: readonly T[]) => ({
  active: items.filter((item) => !item.archivedAt),
  archived: items.filter((item) => item.archivedAt),
});

/** The confirmation only counts when typed exactly (spaces around it are forgiven). */
export const isDeleteConfirmed = (typed: string): boolean => typed.trim() === DELETE_CONFIRMATION;

/** "Connected as @ali" / "Connected as Ali" / "Connected". */
export const telegramAccountLabel = (link: { username: string | null; firstName: string | null }) => {
  if (link.username) return `Connected as @${link.username}`;
  if (link.firstName) return `Connected as ${link.firstName}`;
  return 'Connected';
};

/** "Linked on 12 Dec 2026", in the user's timezone. */
export const linkedSince = (moment: string, timezone: string): string =>
  `Linked on ${new Date(moment).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: timezone,
  })}`;
