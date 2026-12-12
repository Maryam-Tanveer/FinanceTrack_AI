import { createFileRoute } from '@tanstack/react-router';
import { SettingsLayout } from '@/features/settings/components/SettingsLayout';

export const Route = createFileRoute('/_app/settings')({
  head: () => ({ meta: [{ title: 'Settings · FinTrack' }] }),
  component: SettingsLayout,
});
