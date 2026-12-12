import { ArrowLeftRight } from 'lucide-react';
import { Money } from '@/components/Money';
import { CategoryIcon } from '@/features/categories/CategoryIcon';
import type { Schemas } from '@/lib/api-types';
import { formatDay } from '@/lib/dates';
import { amountTone, signedAmount, transactionTitle, type Transaction } from '../lib';
import { TransactionActions } from './TransactionActions';

interface TransactionTableProps {
  transactions: Transaction[];
  accountsById: Map<string, Schemas['Account']>;
  categoriesById: Map<string, Schemas['Category']>;
  personsById?: Map<string, Schemas['Person']>;
  timezone: string;
  onEdit: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => void;
}

/**
 * Desktop table. Rows arrive newest first and paged by the server, so there is no
 * client-side sorting (it would only sort the loaded page).
 */
export const TransactionTable = ({
  transactions,
  accountsById,
  categoriesById,
  personsById,
  timezone,
  onEdit,
  onDelete,
}: TransactionTableProps) => (
  <table className="w-full text-sm">
    <thead>
      <tr className="border-b text-left text-xs text-muted-foreground">
        <th scope="col" className="w-28 px-5 py-2.5 font-medium">
          Date
        </th>
        <th scope="col" className="px-3 py-2.5 font-medium">
          Description
        </th>
        <th scope="col" className="px-3 py-2.5 font-medium">
          Category
        </th>
        <th scope="col" className="px-3 py-2.5 font-medium">
          Account
        </th>
        <th scope="col" className="px-3 py-2.5 text-right font-medium">
          Amount
        </th>
        <th scope="col" className="w-12 px-3 py-2.5">
          <span className="sr-only">Actions</span>
        </th>
      </tr>
    </thead>
    <tbody className="divide-y">
      {transactions.map((transaction) => {
        const category = transaction.categoryId ? categoriesById.get(transaction.categoryId) : undefined;
        const account = accountsById.get(transaction.accountId)?.name ?? 'Unknown account';
        const toAccount = transaction.toAccountId
          ? accountsById.get(transaction.toAccountId)?.name
          : undefined;
        const isTransfer = transaction.type === 'TRANSFER';
        const person = transaction.personId ? personsById?.get(transaction.personId)?.name : undefined;
        return (
          <tr key={transaction.id} className="group hover:bg-muted/40">
            <td className="px-5 py-2.5 whitespace-nowrap text-muted-foreground">
              {formatDay(transaction.occurredAt, timezone)}
            </td>
            <td className="max-w-72 px-3 py-2.5">
              {transaction.note ? (
                <span className="block truncate">{transaction.note}</span>
              ) : (
                <span className="text-muted-foreground">
                  <span aria-hidden>—</span>
                  <span className="sr-only">No note</span>
                </span>
              )}
            </td>
            <td className="px-3 py-2.5 text-muted-foreground">
              <span className="flex items-center gap-2">
                {isTransfer ? (
                  <ArrowLeftRight aria-hidden className="size-4" strokeWidth={1.75} />
                ) : (
                  <CategoryIcon icon={category?.icon} />
                )}
                {transactionTitle(transaction, { category: category?.name, person })}
              </span>
            </td>
            <td className="px-3 py-2.5 whitespace-nowrap text-muted-foreground">
              {toAccount ? `${account} → ${toAccount}` : account}
            </td>
            <td className="px-3 py-2.5 text-right">
              <Money
                amount={signedAmount(transaction)}
                currency={transaction.currency}
                tone={amountTone(transaction.type)}
                signed={transaction.type !== 'TRANSFER'}
              />
            </td>
            <td className="px-3 py-1.5 text-right">
              <TransactionActions onEdit={() => onEdit(transaction)} onDelete={() => onDelete(transaction)} />
            </td>
          </tr>
        );
      })}
    </tbody>
  </table>
);
