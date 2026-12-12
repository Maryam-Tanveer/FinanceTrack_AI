import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { useAccounts } from '@/features/accounts/api';
import { useMe } from '@/features/auth/api';
import { useCategories } from '@/features/categories/api';
import { useActivePersons } from '@/features/persons/api';
import { errorMessage } from '@/lib/api-error';
import type { Schemas } from '@/lib/api-types';
import { useSaveDrafts } from '../api';
import { isRowReady, toRows, type DraftRow, type ParseResult, type QuickAddSource } from '../lib';
import { DraftCard } from './DraftCard';

interface DraftReviewProps {
  result: ParseResult;
  source: QuickAddSource;
  onBack: () => void;
  onDone: () => void;
}

const HEARD_LABEL: Record<QuickAddSource, string> = {
  WEB: 'You wrote',
  VOICE: 'Heard',
  RECEIPT: 'Read from the receipt',
};

/** Waits for accounts, categories and people, then shows the drafts. */
export const DraftReview = (props: DraftReviewProps) => {
  const accounts = useAccounts();
  const categories = useCategories();
  const persons = useActivePersons();

  if (accounts.isPending || categories.isPending || persons.isPending) {
    return (
      <div className="grid gap-3" aria-busy>
        <Skeleton className="h-28" />
        <Skeleton className="h-9" />
      </div>
    );
  }
  const activeAccounts = accounts.data?.data.filter((account) => !account.archivedAt) ?? [];
  if (activeAccounts.length === 0) {
    return (
      <div className="grid gap-4">
        <p className="text-sm text-muted-foreground">Add an account first, then record its transactions.</p>
        <Button asChild onClick={props.onDone}>
          <Link to="/accounts">Go to accounts</Link>
        </Button>
      </div>
    );
  }
  return (
    <DraftList
      {...props}
      accounts={activeAccounts}
      categories={categories.data ?? []}
      persons={persons.data ?? []}
    />
  );
};

interface DraftListProps extends DraftReviewProps {
  accounts: Schemas['Account'][];
  categories: Schemas['Category'][];
  persons: Schemas['Person'][];
}

const DraftList = ({ result, source, onBack, onDone, accounts, categories, persons }: DraftListProps) => {
  const me = useMe();
  const { timezone, currency } = me.settings;
  const saveDrafts = useSaveDrafts();
  const [rows, setRows] = useState<DraftRow[]>(() =>
    toRows(result.drafts, { timezone, defaultAccountId: accounts[0]?.id ?? '' }),
  );
  const [showIssues, setShowIssues] = useState(false);
  const included = rows.filter((row) => row.include);

  const save = async () => {
    setShowIssues(true);
    if (included.length === 0 || !included.every(isRowReady)) return;
    const { saved, error } = await saveDrafts.mutateAsync({ rows: included, source, timezone });
    if (saved.length) setRows((current) => current.filter((row) => !saved.includes(row.key)));
    if (error) {
      toast.error(errorMessage(error));
      return;
    }
    toast.success(saved.length === 1 ? 'Transaction added' : `${saved.length} transactions added`);
    onDone();
  };

  return (
    <div className="grid gap-4">
      {result.text && source !== 'WEB' ? (
        <figure className="grid gap-1 rounded-md bg-muted/50 px-3 py-2.5">
          <figcaption className="text-xs text-muted-foreground">{HEARD_LABEL[source]}</figcaption>
          <blockquote className="text-13">&ldquo;{result.text}&rdquo;</blockquote>
        </figure>
      ) : null}
      {result.aiLimitReached ? (
        <Alert>
          Today&apos;s AI allowance is used up, so this was read with basic rules. Check the details.
        </Alert>
      ) : result.source === 'rules' ? (
        <p className="text-xs text-muted-foreground">
          Read with basic rules. Check the details before saving.
        </p>
      ) : null}

      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No transaction found in that. Go back and add the amount, like &ldquo;500 lunch&rdquo;.
        </p>
      ) : (
        rows.map((row, index) => (
          <DraftCard
            key={row.key}
            row={row}
            index={index}
            total={rows.length}
            accounts={accounts}
            categories={categories}
            persons={persons}
            currency={currency}
            showIssues={showIssues}
            onChange={(next) =>
              setRows((current) => current.map((item) => (item.key === next.key ? next : item)))
            }
          />
        ))
      )}

      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onBack} disabled={saveDrafts.isPending}>
          Back
        </Button>
        <Button onClick={() => void save()} disabled={included.length === 0 || saveDrafts.isPending}>
          {saveDrafts.isPending ? <Spinner /> : null}
          {included.length > 1 ? `Save ${included.length}` : 'Save'}
        </Button>
      </div>
    </div>
  );
};
