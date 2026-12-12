import { createFileRoute } from '@tanstack/react-router';
import { KametisPage } from '@/features/kameti/components/KametisPage';

export const Route = createFileRoute('/_app/kametis/')({
  head: () => ({ meta: [{ title: 'Kameti · FinTrack' }] }),
  component: KametisPage,
});
