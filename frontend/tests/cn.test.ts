import { describe, expect, it } from 'vitest';
import { cn } from '@/lib/cn';

describe('cn', () => {
  it('keeps a text color next to the custom text-13 size', () => {
    expect(cn('text-primary-foreground', 'text-13')).toBe('text-primary-foreground text-13');
  });

  it('still lets a later size or color win', () => {
    expect(cn('text-sm', 'text-13')).toBe('text-13');
    expect(cn('text-13', 'text-xs')).toBe('text-xs');
    expect(cn('text-muted-foreground', 'text-destructive')).toBe('text-destructive');
  });
});
