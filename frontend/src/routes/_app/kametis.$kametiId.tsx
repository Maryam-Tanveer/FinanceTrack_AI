import { createFileRoute } from '@tanstack/react-router';
import { KametiPage } from '@/features/kameti/components/KametiPage';

export const Route = createFileRoute('/_app/kametis/$kametiId')({
  head: () => ({ meta: [{ title: 'Kameti · FinTrack' }] }),
  component: KametiPage,
});
