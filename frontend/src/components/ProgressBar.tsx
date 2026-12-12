import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const fillVariants = cva(
  'h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none',
  {
    variants: {
      tone: {
        default: 'bg-primary',
        success: 'bg-success',
        warning: 'bg-warning',
        destructive: 'bg-destructive',
      },
    },
    defaultVariants: { tone: 'default' },
  },
);

interface ProgressBarProps extends VariantProps<typeof fillVariants> {
  /** 0 to 1; values outside are clamped. */
  value: number;
  /** What the bar measures, for screen readers, e.g. "Groceries budget used". */
  label: string;
  /** Spoken value, e.g. "Rs 9,000 of Rs 15,000". Defaults to the percentage. */
  valueText?: string;
  className?: string;
}

/** A thin bar for budget and goal progress. Color supports the text next to it, never replaces it. */
export const ProgressBar = ({ value, label, valueText, tone, className }: ProgressBarProps) => {
  const share = Math.min(1, Math.max(0, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(share * 100)}
      aria-valuetext={valueText}
      className={cn('h-1.5 overflow-hidden rounded-full bg-muted', className)}
    >
      <div
        className={fillVariants({ tone })}
        // Width is data (how much is used), not a spacing value.
        style={{ width: `${share * 100}%` }}
      />
    </div>
  );
};
