import type { CashflowSummary, CashflowTrend } from '../services/stats.service';
import type { DateRange } from '../utils/date.util';

const presentRange = <T extends DateRange>({ from, to, ...rest }: T) => ({
  ...rest,
  from: from.toISOString(),
  to: to.toISOString(),
});

export const presentSummary = ({ previous, ...summary }: CashflowSummary) => ({
  ...presentRange(summary),
  previous: presentRange(previous),
});

export const presentTrend = ({ buckets, ...trend }: CashflowTrend) => ({
  ...trend,
  buckets: buckets.map(presentRange),
});
