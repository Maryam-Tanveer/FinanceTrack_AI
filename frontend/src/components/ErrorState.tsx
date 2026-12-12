import { Button } from '@/components/ui/button';
import { errorMessage } from '@/lib/api-error';
import { cn } from '@/lib/cn';

interface ErrorStateProps {
  error: unknown;
  onRetry: () => void;
  className?: string;
}

/** What went wrong and a retry, in place of data that failed to load. */
export const ErrorState = ({ error, onRetry, className }: ErrorStateProps) => (
  <div
    className={cn('flex flex-col items-center justify-center gap-3 px-4 py-10 text-center', className)}
    role="alert"
  >
    <div>
      <p className="text-sm font-medium">Could not load this</p>
      <p className="mt-1 text-13 text-muted-foreground">{errorMessage(error)}</p>
    </div>
    <Button variant="outline" size="sm" onClick={onRetry}>
      Try again
    </Button>
  </div>
);
