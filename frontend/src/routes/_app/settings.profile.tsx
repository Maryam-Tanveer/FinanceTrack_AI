import { createFileRoute } from '@tanstack/react-router';
import { ProfileSettings } from '@/features/settings/components/ProfileSettings';

export const Route = createFileRoute('/_app/settings/profile')({
  head: () => ({ meta: [{ title: 'Profile · Settings · FinTrack' }] }),
  component: ProfileSettings,
});
