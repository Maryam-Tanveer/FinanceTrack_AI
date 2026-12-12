import type { QueryClient } from '@tanstack/react-query';
import { createRootRouteWithContext, HeadContent, Outlet } from '@tanstack/react-router';
import { Toaster } from '@/components/ui/sonner';
import { RouteError } from '@/components/RouteError';
import { NotFound } from '@/components/NotFound';

export interface RouterContext {
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: () => (
    <>
      <HeadContent />
      <Outlet />
      <Toaster />
    </>
  ),
  errorComponent: RouteError,
  notFoundComponent: NotFound,
});
