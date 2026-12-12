import { createFileRoute } from '@tanstack/react-router';
import { NotificationSettings } from '@/features/settings/components/NotificationSettings';

export const Route = createFileRoute('/_app/settings/notifications')({
  head: () => ({ meta: [{ title: 'Notifications · Settings · FinTrack' }] }),
  component: NotificationSettings,
});
