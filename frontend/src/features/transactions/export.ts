import { api } from '@/lib/api';
import { saveDownload } from '@/lib/download';
import type { TransactionFilters } from './queries';

/** Downloads the transactions matching the filters as a CSV file (built by the server). */
export const downloadTransactionsCsv = async (filters: TransactionFilters): Promise<void> => {
  const { data, response } = await api.GET('/transactions/export', {
    params: { query: filters },
    parseAs: 'blob',
  });
  if (data) saveDownload(data, response, 'fintrack-transactions.csv');
};
