import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Label } from './label';

export interface FieldControlProps {
  id: string;
  'aria-invalid': boolean;
  'aria-describedby'?: string;
}

interface FieldProps {
  label: string;
  /** Validation message; also marks the control invalid. */
  error?: string;
  hint?: ReactNode;
  /** Shown on the label's right, e.g. a "Forgot password?" link. */
  aside?: ReactNode;
  className?: string;
  /** Receives the props that connect the control to its label and messages. */
  children: (control: FieldControlProps) => ReactNode;
}

/** A labelled form control with its hint and error message wired up for screen readers. */
export const Field = ({ label, error, hint, aside, className, children }: FieldProps) => {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? hint;
  return (
    <div className={cn('grid content-start gap-2', className)}>
      <div className="flex items-center justify-between">
        <Label htmlFor={id}>{label}</Label>
        {aside}
      </div>
      {children({
        id,
        'aria-invalid': Boolean(error),
        'aria-describedby': message ? messageId : undefined,
      })}
      {message ? (
        <p id={messageId} className={cn('text-xs', error ? 'text-destructive' : 'text-muted-foreground')}>
          {message}
        </p>
      ) : null}
    </div>
  );
};
