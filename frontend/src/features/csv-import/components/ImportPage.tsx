import { Link } from '@tanstack/react-router';
import { ChevronLeft, FileUp } from 'lucide-react';
import { useMemo, useState, type ChangeEvent } from 'react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { NativeSelect } from '@/components/ui/native-select';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { useAccounts } from '@/features/accounts/api';
import { useMe } from '@/features/auth/api';
import { useCategories } from '@/features/categories/api';
import { errorMessage } from '@/lib/api-error';
import { useCheckImport, useSaveImport, type CheckedDraft } from '../api';
import {
  buildDrafts,
  initialOptions,
  mappingProblem,
  MAX_FILE_BYTES,
  MAX_IMPORT_ROWS,
  parseCsv,
  type ImportOptions,
} from '../lib';
import { ColumnsCard } from './ColumnsCard';
import { ReviewList } from './ReviewList';

interface LoadedFile {
  name: string;
  rows: string[][];
}

const plural = (count: number, word: string) =>
  `${count.toLocaleString('en')} ${word}${count === 1 ? '' : 's'}`;

export const ImportPage = () => {
  const me = useMe();
  const accounts = useAccounts();
  const categories = useCategories();
  const checkImport = useCheckImport();
  const saveImport = useSaveImport();
  const [file, setFile] = useState<LoadedFile | null>(null);
  const [options, setOptions] = useState<ImportOptions | null>(null);
  const [chosenAccountId, setChosenAccountId] = useState('');
  const [checked, setChecked] = useState<CheckedDraft[] | null>(null);
  const [included, setIncluded] = useState<ReadonlySet<number>>(new Set());
  const [done, setDone] = useState<{ created: number; accountId: string; accountName: string } | null>(null);

  const activeAccounts = accounts.data?.data.filter((account) => !account.archivedAt) ?? [];
  const accountId = chosenAccountId || activeAccounts[0]?.id || '';
  const account = activeAccounts.find((item) => item.id === accountId);
  const currency = account?.currency ?? me.settings.currency;
  const { drafts, skipped } = useMemo(
    () =>
      file && options ? buildDrafts(file.rows, options, categories.data ?? []) : { drafts: [], skipped: [] },
    [file, options, categories.data],
  );
  const problem = options ? mappingProblem(options) : null;

  const reset = () => {
    setFile(null);
    setOptions(null);
    setChecked(null);
    setDone(null);
  };

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];
    event.target.value = '';
    if (!picked) return;
    if (picked.size > MAX_FILE_BYTES) {
      toast.error('That file is over 5 MB. Export a shorter date range from your bank.');
      return;
    }
    const rows = parseCsv(await picked.text());
    if (rows.filter((row) => row.some(Boolean)).length < 2) {
      toast.error('No rows found. Choose a CSV file with a heading row and transactions.');
      return;
    }
    if (rows.length > MAX_IMPORT_ROWS + 50) {
      toast.error(
        `Import up to ${MAX_IMPORT_ROWS.toLocaleString('en')} rows at a time. Split the file by date.`,
      );
      return;
    }
    setFile({ name: picked.name, rows });
    setOptions(initialOptions(rows));
    setChecked(null);
    setDone(null);
  };

  const changeOptions = (next: ImportOptions) => {
    setOptions(next);
    setChecked(null);
  };

  const check = () =>
    checkImport.mutate(
      { accountId, drafts },
      {
        onSuccess: (result) => {
          setChecked(result);
          setIncluded(new Set(result.filter((draft) => !draft.duplicate).map((draft) => draft.line)));
        },
        onError: (error) => toast.error(errorMessage(error)),
      },
    );

  const save = async () => {
    if (!checked || !account) return;
    const chosen = checked.filter((draft) => included.has(draft.line));
    try {
      const created = await saveImport.mutateAsync({ accountId, drafts: chosen });
      setDone({ created, accountId, accountName: account.name });
      toast.success(`Imported ${plural(created, 'transaction')}`);
    } catch (error) {
      const created = (error as { created?: number }).created ?? 0;
      toast.error(
        created
          ? `${errorMessage(error)} ${plural(created, 'transaction')} were saved before this; remove them from the file before trying again.`
          : errorMessage(error),
      );
    }
  };

  const toggle = (line: number, include: boolean) =>
    setIncluded((current) => {
      const next = new Set(current);
      if (include) next.add(line);
      else next.delete(line);
      return next;
    });

  const setCategory = (line: number, categoryId: string | null) =>
    setChecked(
      (current) => current?.map((draft) => (draft.line === line ? { ...draft, categoryId } : draft)) ?? null,
    );

  const duplicates = checked?.filter((draft) => draft.duplicate).length ?? 0;

  return (
    <>
      <Link
        to="/transactions"
        className="mb-3 inline-flex items-center gap-1 text-13 text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft aria-hidden className="size-4" strokeWidth={1.75} />
        Transactions
      </Link>
      <PageHeader
        title="Import transactions"
        description="Bring in a CSV statement from your bank or wallet. You review every row before anything is saved."
      />

      {accounts.isPending || categories.isPending ? (
        <Skeleton className="h-40 rounded-lg" />
      ) : activeAccounts.length === 0 ? (
        <Card className="grid gap-3 p-5">
          <p className="text-sm text-muted-foreground">Add the account first, then import its statement.</p>
          <Button asChild className="justify-self-start">
            <Link to="/accounts">Go to accounts</Link>
          </Button>
        </Card>
      ) : done ? (
        <Card className="grid gap-4 p-5">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">
              Imported {plural(done.created, 'transaction')} into {done.accountName}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Balances, budgets and reports already include them. Imported rows can be edited or deleted like
              any other.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link to="/transactions" search={{ range: 'all', accountId: done.accountId }}>
                View transactions
              </Link>
            </Button>
            <Button variant="outline" onClick={reset}>
              Import another file
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid gap-6">
          <Card className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Into account" hint="The account the statement belongs to.">
              {(control) => (
                <NativeSelect
                  {...control}
                  value={accountId}
                  onChange={(event) => {
                    setChosenAccountId(event.target.value);
                    setChecked(null);
                  }}
                >
                  {activeAccounts.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
            <Field
              label="Statement file"
              hint={
                file ? `${file.name} · ${plural(drafts.length, 'row')} found` : 'A .csv file, up to 5 MB.'
              }
            >
              {(control) => (
                <label
                  htmlFor={control.id}
                  className="flex h-9 cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-3 text-sm hover:bg-muted/50 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring"
                >
                  <FileUp aria-hidden className="size-4 text-muted-foreground" strokeWidth={1.75} />
                  <span className="truncate">{file ? 'Choose another file' : 'Choose a CSV file'}</span>
                  <input
                    {...control}
                    type="file"
                    accept=".csv,text/csv"
                    className="sr-only"
                    onChange={(event) => void handleFile(event)}
                  />
                </label>
              )}
            </Field>
            {file ? null : (
              <p className="text-13 text-muted-foreground sm:col-span-2">
                Most banks and wallets let you download a statement as CSV (or Excel, which you can save as
                CSV). Files exported from FinTrack work too.
              </p>
            )}
          </Card>

          {file && options ? (
            <>
              <ColumnsCard
                headers={file.rows[options.headerRow] ?? []}
                options={options}
                onChange={changeOptions}
              />

              {checked ? null : (
                <Card className="grid gap-3 p-5">
                  <p className="text-sm">
                    {problem ??
                      (drafts.length
                        ? `${plural(drafts.length, 'row')} ready to check.`
                        : 'No rows could be read with these columns.')}
                  </p>
                  {skipped.length ? <SkippedLines skipped={skipped} /> : null}
                  <Button
                    className="justify-self-start"
                    disabled={Boolean(problem) || drafts.length === 0 || checkImport.isPending}
                    onClick={check}
                  >
                    {checkImport.isPending ? <Spinner /> : null}
                    Check {plural(drafts.length, 'row')}
                  </Button>
                </Card>
              )}

              {checked ? (
                <section aria-labelledby="review-heading" className="grid gap-3">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <h2 id="review-heading" className="text-sm font-medium">
                        Review
                      </h2>
                      <p className="mt-1 text-13 text-muted-foreground">
                        {included.size.toLocaleString('en')} of {checked.length.toLocaleString('en')}{' '}
                        selected.
                        {duplicates
                          ? ` ${plural(duplicates, 'row')} ${duplicates === 1 ? 'looks' : 'look'} already recorded and ${duplicates === 1 ? 'is' : 'are'} not ticked.`
                          : ''}{' '}
                        Categories are suggested from the description.
                      </p>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setIncluded(new Set(checked.map((draft) => draft.line)))}
                      >
                        Select all
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setIncluded(new Set())}>
                        Select none
                      </Button>
                    </div>
                  </div>
                  {skipped.length ? <SkippedLines skipped={skipped} /> : null}
                  <Card className="overflow-hidden">
                    <ReviewList
                      drafts={checked}
                      included={included}
                      categories={categories.data ?? []}
                      currency={currency}
                      timezone={me.settings.timezone}
                      onToggle={toggle}
                      onCategoryChange={setCategory}
                    />
                  </Card>
                  <div className="sticky bottom-0 -mx-1 flex justify-end bg-background/95 px-1 py-3 max-md:bottom-16">
                    <Button
                      disabled={included.size === 0 || saveImport.isPending}
                      onClick={() => void save()}
                    >
                      {saveImport.isPending ? <Spinner /> : null}
                      Import {plural(included.size, 'transaction')}
                    </Button>
                  </div>
                </section>
              ) : null}
            </>
          ) : null}
        </div>
      )}
    </>
  );
};

const SkippedLines = ({ skipped }: { skipped: { line: number; reason: string }[] }) => (
  <details className="text-13 text-muted-foreground">
    <summary className="cursor-pointer">
      {plural(skipped.length, 'line')} can&apos;t be imported and will be left out
    </summary>
    <ul className="mt-2 grid gap-1 pl-4">
      {skipped.slice(0, 50).map((item) => (
        <li key={item.line}>
          Row {item.line}: {item.reason}
        </li>
      ))}
      {skipped.length > 50 ? <li>and {plural(skipped.length - 50, 'more line')}</li> : null}
    </ul>
  </details>
);
