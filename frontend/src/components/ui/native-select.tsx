import { ChevronDown } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

/** The browser's own select, styled. Best for long lists (timezones) and on phones. */
export const NativeSelect = ({ className, children, ...props }: ComponentProps<'select'>) => (
  <div className="relative">
    <select
      data-slot="native-select"
      className={cn(
        'flex h-9 w-full appearance-none rounded-md border border-input bg-transparent pr-9 pl-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:opacity-50 aria-invalid:border-destructive',
        className,
      )}
      {...props}
    >
      {children}
    </select>
    <ChevronDown
      aria-hidden
      className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
      strokeWidth={1.75}
    />
  </div>
);
