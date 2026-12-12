import { createFileRoute } from '@tanstack/react-router';
import { CategorySettings } from '@/features/settings/components/CategorySettings';

export const Route = createFileRoute('/_app/settings/categories')({
  head: () => ({ meta: [{ title: 'Categories · Settings · FinTrack' }] }),
  component: CategorySettings,
});
