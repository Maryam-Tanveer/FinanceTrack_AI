import { cn } from '@/lib/cn';

/** The FinTrack mark and wordmark. The mark uses the accent, so it follows the user's preset. */
export const Logo = ({ className, showName = true }: { className?: string; showName?: boolean }) => (
  <span className={cn('inline-flex items-center gap-2 font-semibold tracking-tight', className)}>
    <span
      aria-hidden
      className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground"
    >
      <svg viewBox="0 0 32 32" className="size-4" fill="none" stroke="currentColor" strokeWidth={3.5}>
        <path d="M10 24V8h13M10 16h9" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
    {showName ? <span className="text-base">FinTrack</span> : <span className="sr-only">FinTrack</span>}
  </span>
);
