import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface EmptyStateProps {
  /** One sentence saying what will appear here. */
  title: string;
  description?: string;
  /** One action that fills the space. */
  action?: ReactNode;
  className?: string;
}

export const EmptyState = ({ title, description, action, className }: EmptyStateProps) => (
  <div className={cn('flex flex-col items-center justify-center gap-3 px-4 py-10 text-center', className)}>
    <div>
      <p className="text-sm font-medium">{title}</p>
      {description ? <p className="mt-1 text-13 text-muted-foreground">{description}</p> : null}
    </div>
    {action}
  </div>
);
