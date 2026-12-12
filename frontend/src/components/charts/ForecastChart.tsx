import { Area, AreaChart, CartesianGrid, ReferenceLine, Tooltip, XAxis, YAxis } from 'recharts';
import { useElementSize } from '@/hooks/use-element-size';
import { usePrefersReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/money';
import { CHART, NARROW_CHART_WIDTH } from './chart-tokens';
import { ChartTooltip } from './ChartTooltip';

export interface ForecastPoint {
  /** Axis label, e.g. "5 Mar". */
  label: string;
  /** Tooltip and table label, e.g. "Fri 5 Mar". */
  longLabel: string;
  balance: number;
  /** Bills due that day, shown in the tooltip. */
  bills: { name: string; amount: number }[];
}

interface ForecastChartProps {
  data: ForecastPoint[];
  currency: string;
  className?: string;
}

/** The expected balance day by day for the next 30 days; one series, so no legend. */
export const ForecastChart = ({ data, currency, className }: ForecastChartProps) => {
  const [ref, { width, height }] = useElementSize<HTMLDivElement>();
  const reducedMotion = usePrefersReducedMotion();
  const isNarrow = width < NARROW_CHART_WIDTH;
  const money = (value: number) => formatMoney(value, currency);
  const goesNegative = data.some((point) => point.balance < 0);

  return (
    <figure className="grid gap-3">
      <div ref={ref} className={cn('h-56 w-full touch-pan-y', className)}>
        {width > 0 && height > 0 ? (
          <AreaChart
            width={width}
            height={height}
            data={data}
            margin={{ top: 4, right: 4, bottom: 0, left: 0 }}
            accessibilityLayer
          >
            <CartesianGrid vertical={false} stroke={CHART.grid} strokeWidth={1} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fill: CHART.axis, fontSize: 12 }}
              interval={isNarrow ? 9 : 4}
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
            {goesNegative ? <ReferenceLine y={0} stroke={CHART.axis} strokeDasharray="4 4" /> : null}
            <Tooltip
              cursor={{ stroke: CHART.axis, strokeWidth: 1 }}
              wrapperStyle={{ outline: 'none', pointerEvents: 'none' }}
              content={({ active, payload }) => {
                const point = payload?.[0]?.payload as ForecastPoint | undefined;
                if (!active || !point) return null;
                return (
                  <ChartTooltip
                    title={point.longLabel}
                    rows={[
                      { label: 'Expected balance', value: money(point.balance) },
                      ...point.bills.map((bill) => ({ label: bill.name, value: `−${money(bill.amount)}` })),
                    ]}
                  />
                );
              }}
            />
            <Area
              type="linear"
              dataKey="balance"
              name="Expected balance"
              stroke={CHART.primary}
              strokeWidth={2}
              fill={CHART.primary}
              fillOpacity={0.08}
              isAnimationActive={!reducedMotion}
              activeDot={{ r: 4, stroke: CHART.surface, strokeWidth: 2 }}
            />
          </AreaChart>
        ) : null}
      </div>
      <table className="sr-only">
        <caption>Expected balance for the next 30 days</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Expected balance</th>
            <th scope="col">Bills due</th>
          </tr>
        </thead>
        <tbody>
          {data.map((point) => (
            <tr key={point.longLabel}>
              <th scope="row">{point.longLabel}</th>
              <td>{money(point.balance)}</td>
              <td>{point.bills.map((bill) => `${bill.name} ${money(bill.amount)}`).join(', ')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
};
