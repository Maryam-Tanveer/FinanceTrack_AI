import { createFileRoute, redirect } from '@tanstack/react-router';

// The marketing site comes in Phase 5; until then the root opens the app (or sign-in).
export const Route = createFileRoute('/')({
  beforeLoad: () => {
    throw redirect({ to: '/dashboard' });
  },
});
