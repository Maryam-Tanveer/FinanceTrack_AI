import { createFileRoute } from '@tanstack/react-router';
import { ImportPage } from '@/features/csv-import/components/ImportPage';

export const Route = createFileRoute('/_app/import')({
  head: () => ({ meta: [{ title: 'Import · FinTrack' }] }),
  component: ImportPage,
});
