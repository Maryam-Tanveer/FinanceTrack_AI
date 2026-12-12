import { createFileRoute } from '@tanstack/react-router';
import { PersonPage } from '@/features/persons/components/PersonPage';

export const Route = createFileRoute('/_app/people/$personId')({
  head: () => ({ meta: [{ title: 'Person · FinTrack' }] }),
  component: PersonPage,
});
