import { createFileRoute } from '@tanstack/react-router';
import { PreferencesSettings } from '@/features/settings/components/PreferencesSettings';

export const Route = createFileRoute('/_app/settings/preferences')({
  head: () => ({ meta: [{ title: 'Preferences · Settings · FinTrack' }] }),
  component: PreferencesSettings,
});
