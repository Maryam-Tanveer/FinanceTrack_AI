import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts';
import { useElementSize } from '@/hooks/use-element-size';
import { cn } from '@/lib/cn';
import { usePrefersReducedMotion } from '@/hooks/use-reduced-motion';
import { formatMoney } from '@/lib/money';
import { ChartLegend } from './ChartLegend';
import { CHART, NARROW_CHART_WIDTH, SWATCH } from './chart-tokens';
import { ChartTooltip } from './ChartTooltip';

export interface CashflowPoint {
  /** Axis label, e.g. "Dec". */
  label: string;
  /** Tooltip and table label, e.g. "December 2026". */
  longLabel: string;
  income: number;
  expense: number;
}

interface CashflowChartProps {
  data: CashflowPoint[];
  currency: string;
  /** Height class for the plot, e.g. "h-60". */
  className?: string;
}

const LEGEND = [
  { label: 'Income', swatch: SWATCH.income },
  { label: 'Spending', swatch: SWATCH.expense },
] as const;

/** Income next to spending per period. Amounts are paisa. */
export const CashflowChart = ({ data, currency, className }: CashflowChartProps) => {
  const [ref, { width, height }] = useElementSize<HTMLDivElement>();
  const reducedMotion = usePrefersReducedMotion();
  const isNarrow = width < NARROW_CHART_WIDTH;
  const money = (value: number) => formatMoney(value, currency);

  return (
    <figure className="grid gap-3">
      <ChartLegend items={LEGEND} />
      <div ref={ref} className={cn('h-60 w-full touch-pan-y', className)}>
        {width > 0 && height > 0 ? (
          <BarChart
            width={width}
            height={height}
            data={data}
            barGap={2}
            barCategoryGap={isNarrow ? '20%' : '30%'}
            margin={{ top: 4, right: 0, bottom: 0, left: 0 }}
            accessibilityLayer
          >
            <CartesianGrid vertical={false} stroke={CHART.grid} strokeWidth={1} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fill: CHART.axis, fontSize: 12 }}
              interval={isNarrow && data.length > 6 ? 1 : 0}
              tickMargin={8}
            />
            <YAxis
              width={56}
              tickLine={false}
              axisLine={false}
              tick={{ fill: CHART.axis, fontSize: 12 }}
              tickFormatter={(value: number) => formatMoney(value, currency, { compact: true })}
              tickCount={isNarrow ? 3 : 5}
            />
            <Tooltip
              cursor={{ fill: 'var(--muted)', opacity: 0.6 }}
              wrapperStyle={{ outline: 'none', pointerEvents: 'none' }}
              content={({ active, payload }) => {
                const point = payload?.[0]?.payload as CashflowPoint | undefined;
                if (!active || !point) return null;
                return (
                  <ChartTooltip
                    title={point.longLabel}
                    rows={[
                      { label: 'Income', swatch: SWATCH.income, value: money(point.income) },
                      { label: 'Spending', swatch: SWATCH.expense, value: money(point.expense) },
                      { label: 'Net', value: money(point.income - point.expense) },
                    ]}
                  />
                );
              }}
            />
            <Bar
              dataKey="income"
              name="Income"
              fill={CHART.income}
              radius={[4, 4, 0, 0]}
              maxBarSize={24}
              isAnimationActive={!reducedMotion}
            />
            <Bar
              dataKey="expense"
              name="Spending"
              fill={CHART.expense}
              radius={[4, 4, 0, 0]}
              maxBarSize={24}
              isAnimationActive={!reducedMotion}
            />
          </BarChart>
        ) : null}
      </div>
      {/* The same numbers as a table, for screen readers. */}
      <table className="sr-only">
        <caption>Income and spending by period</caption>
        <thead>
          <tr>
            <th scope="col">Period</th>
            <th scope="col">Income</th>
            <th scope="col">Spending</th>
          </tr>
        </thead>
        <tbody>
          {data.map((point) => (
            <tr key={point.longLabel}>
              <th scope="row">{point.longLabel}</th>
              <td>{money(point.income)}</td>
              <td>{money(point.expense)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
};
