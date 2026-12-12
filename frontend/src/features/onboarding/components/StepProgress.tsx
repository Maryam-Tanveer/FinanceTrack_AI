import { cn } from '@/lib/cn';

interface StepProgressProps {
  steps: readonly string[];
  current: number;
}

export const StepProgress = ({ steps, current }: StepProgressProps) => (
  <ol className="flex gap-2" aria-label="Setup progress">
    {steps.map((step, index) => (
      <li key={step} className="flex-1" aria-current={index === current ? 'step' : undefined}>
        <span className={cn('block h-1 rounded-full', index <= current ? 'bg-primary' : 'bg-muted')} />
        <span
          className={cn(
            'mt-2 block text-xs',
            index === current ? 'text-foreground' : 'text-muted-foreground',
          )}
        >
          {step}
        </span>
      </li>
    ))}
  </ol>
);
