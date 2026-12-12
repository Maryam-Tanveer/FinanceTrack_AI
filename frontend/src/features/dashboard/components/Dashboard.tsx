import { useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { Segmented } from '@/components/ui/segmented';
import { useMe } from '@/features/auth/api';
import { UpcomingBillsCard } from '@/features/bills/components/UpcomingBillsCard';
import { PERIOD_OPTIONS, type DashboardPeriod } from '../lib';
import { AccountsCard } from './AccountsCard';
import { CashflowCard } from './CashflowCard';
import { CategoryBreakdown } from './CategoryBreakdown';
import { PeriodStats } from './PeriodStats';
import { RecentTransactions } from './RecentTransactions';

export const Dashboard = () => {
  const me = useMe();
  const [period, setPeriod] = useState<DashboardPeriod>('month');
  const { currency, timezone } = me.settings;
  const firstName = me.name.split(' ')[0] || me.name;

  return (
    <>
      <PageHeader
        title={`Hi, ${firstName}`}
        description="Your money at a glance."
        actions={
          <Segmented label="Period" options={PERIOD_OPTIONS} value={period} onValueChange={setPeriod} />
        }
      />
      <div className="grid gap-4">
        <PeriodStats period={period} currency={currency} />
        <div className="grid gap-4 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <CashflowCard period={period} currency={currency} />
          </div>
          <div className="lg:col-span-2">
            <CategoryBreakdown period={period} currency={currency} />
          </div>
        </div>
        <div className="grid gap-4 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <RecentTransactions timezone={timezone} />
          </div>
          <div className="grid content-start gap-4 lg:col-span-2">
            <AccountsCard />
            <UpcomingBillsCard currency={currency} timezone={timezone} />
          </div>
        </div>
      </div>
    </>
  );
};
