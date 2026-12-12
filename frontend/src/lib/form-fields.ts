import { z } from 'zod';
import { parseMoneyInput } from './money';

/** An amount field (what the user typed, e.g. "1.5k") that must be a positive amount; outputs paisa. */
export const positiveMoney = (message = 'Enter an amount, like 1,250.') =>
  z.string().transform((value, context) => {
    const minor = parseMoneyInput(value);
    if (minor === null || minor <= 0) {
      context.addIssue({ code: 'custom', message });
      return z.NEVER;
    }
    return minor;
  });

/** An optional amount field: empty means 0; otherwise zero or more. Outputs paisa. */
export const optionalMoney = (message = 'Enter an amount, like 1,250, or leave it empty.') =>
  z.string().transform((value, context) => {
    if (!value.trim()) return 0;
    const minor = parseMoneyInput(value);
    if (minor === null || minor < 0) {
      context.addIssue({ code: 'custom', message });
      return z.NEVER;
    }
    return minor;
  });

/** A yyyy-MM-dd date input that may be left empty; outputs the date or null. */
export const optionalDate = z
  .string()
  .refine((value) => value === '' || /^\d{4}-\d{2}-\d{2}$/.test(value), 'Pick a date or leave it empty.')
  .transform((value) => value || null);

/** A select whose empty option means "none"; outputs the id or null. */
export const optionalId = z.string().transform((value) => value || null);
