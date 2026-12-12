import { ToggleGroup } from 'radix-ui';
import { cn } from '@/lib/cn';

interface SegmentedProps<T extends string> {
  value: T;
  onValueChange: (value: T) => void;
  options: readonly { value: T; label: string }[];
  /** Names the group for screen readers. */
  label: string;
  className?: string;
}

/** A small set of mutually exclusive options (Expense / Income / Transfer, Week / Month). */
export const Segmented = <T extends string>({
  value,
  onValueChange,
  options,
  label,
  className,
}: SegmentedProps<T>) => (
  <ToggleGroup.Root
    type="single"
    value={value}
    aria-label={label}
    // An empty value means the active option was clicked again; keep it selected.
    onValueChange={(next) => {
      const option = options.find((item) => item.value === next);
      if (option) onValueChange(option.value);
    }}
    className={cn('inline-flex rounded-md bg-muted p-0.5', className)}
  >
    {options.map((option) => (
      <ToggleGroup.Item
        key={option.value}
        value={option.value}
        className="flex-1 rounded-sm px-3 py-1 text-13 font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-xs"
      >
        {option.label}
      </ToggleGroup.Item>
    ))}
  </ToggleGroup.Root>
);
