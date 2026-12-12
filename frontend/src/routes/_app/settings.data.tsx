import { createFileRoute } from '@tanstack/react-router';
import { DataSettings } from '@/features/settings/components/DataSettings';

export const Route = createFileRoute('/_app/settings/data')({
  head: () => ({ meta: [{ title: 'Data and account · Settings · FinTrack' }] }),
  component: DataSettings,
});
