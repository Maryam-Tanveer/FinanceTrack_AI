import { createFileRoute } from '@tanstack/react-router';
import { AccountsPage } from '@/features/accounts/components/AccountsPage';

export const Route = createFileRoute('/_app/accounts')({
  head: () => ({ meta: [{ title: 'Accounts · FinTrack' }] }),
  component: AccountsPage,
});
