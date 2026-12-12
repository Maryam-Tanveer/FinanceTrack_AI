import { useEffect, useState } from 'react';
import { Button, type ButtonProps } from '@/components/ui/button';
import { cn } from '@/lib/cn';

interface ConfirmButtonProps extends Omit<ButtonProps, 'onClick'> {
  /** Label after the first click, e.g. "Delete for good?". */
  confirmLabel: string;
  onConfirm: () => void;
  /** Destructive actions read red; others (handing over money, undoing a mark) keep the variant's color. */
  tone?: 'destructive' | 'neutral';
}

/**
 * A destructive action that needs a second click. The first click changes the label;
 * it resets after a few seconds so a stray click later does nothing.
 */
export const ConfirmButton = ({
  confirmLabel,
  onConfirm,
  children,
  className,
  tone = 'destructive',
  ...props
}: ConfirmButtonProps) => {
  const [isArmed, setIsArmed] = useState(false);
  useEffect(() => {
    if (!isArmed) return;
    const timer = window.setTimeout(() => setIsArmed(false), 4000);
    return () => window.clearTimeout(timer);
  }, [isArmed]);
  return (
    <Button
      variant="ghost"
      size="sm"
      {...props}
      className={cn(tone === 'destructive' && 'text-destructive hover:text-destructive', className)}
      onClick={() => {
        if (isArmed) {
          setIsArmed(false);
          onConfirm();
        } else {
          setIsArmed(true);
        }
      }}
    >
      {isArmed ? confirmLabel : children}
    </Button>
  );
};
