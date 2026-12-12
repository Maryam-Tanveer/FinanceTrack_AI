import { api } from '@/lib/api';
import type { TransactionFilters } from './queries';

/** Downloads the transactions matching the filters as a CSV file (built by the server). */
export const downloadTransactionsCsv = async (filters: TransactionFilters): Promise<void> => {
  const { data, response } = await api.GET('/transactions/export', {
    params: { query: filters },
    parseAs: 'blob',
  });
  if (!data) return;
  const name = /filename="([^"]+)"/.exec(response.headers.get('content-disposition') ?? '')?.[1];
  const url = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = url;
  link.download = name ?? 'fintrack-transactions.csv';
  link.click();
  // Revoked a moment later: some browsers start the download after click() returns.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};
