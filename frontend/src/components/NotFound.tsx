import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';

export const NotFound = () => (
  <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 px-4 text-center">
    <div>
      <p className="text-13 font-medium text-muted-foreground">404</p>
      <h1 className="mt-1 text-xl font-semibold">Page not found</h1>
      <p className="mt-1 text-sm text-muted-foreground">The link may be broken, or the page was moved.</p>
    </div>
    <Button asChild variant="outline">
      <Link to="/">Go home</Link>
    </Button>
  </div>
);
