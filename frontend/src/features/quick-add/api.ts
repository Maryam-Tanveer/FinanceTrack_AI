import { useMutation, useQueryClient } from '@tanstack/react-query';
import { personKeys, personsQueryOptions } from '@/features/persons/queries';
import { invalidateMoney } from '@/features/transactions/api';
import { api, unwrap } from '@/lib/api';
import { newPeopleIn, toCreateBody, type DraftRow, type ParseResult, type QuickAddSource } from './lib';

export const useParseText = () =>
  useMutation({
    mutationFn: async (text: string): Promise<ParseResult> =>
      (await unwrap(api.POST('/ai/parse', { body: { text } }))).data,
  });

/**
 * Sends a file as multipart form data. The generated types describe the binary field as a
 * string, so the body carries only the name and the serializer sends the real file.
 */
const uploadBody = (file: Blob, fileName: string) => ({
  body: { file: fileName },
  bodySerializer: () => {
    const form = new FormData();
    form.append('file', file, fileName);
    return form;
  },
});

export const useParseVoice = () =>
  useMutation({
    mutationFn: async ({ file, fileName }: { file: Blob; fileName: string }): Promise<ParseResult> =>
      (await unwrap(api.POST('/ai/voice', uploadBody(file, fileName)))).data,
  });

export const useParseReceipt = () =>
  useMutation({
    mutationFn: async ({ file, fileName }: { file: Blob; fileName: string }): Promise<ParseResult> =>
      (await unwrap(api.POST('/ai/receipt', uploadBody(file, fileName)))).data,
  });

interface SaveDraftsInput {
  rows: DraftRow[];
  source: QuickAddSource;
  timezone: string;
}

export interface SaveDraftsResult {
  /** Keys of the rows saved, in order. */
  saved: string[];
  /** The first error, if saving stopped part way. */
  error?: unknown;
}

/**
 * Adds any new people the drafts name (reusing anyone with that name), then saves the drafts one
 * by one, in order.
 * Stops at the first failure and reports which rows were saved, so they are not saved twice.
 */
export const useSaveDrafts = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ rows, source, timezone }: SaveDraftsInput): Promise<SaveDraftsResult> => {
      const saved: string[] = [];
      try {
        const newPersonIds = new Map<string, string>();
        const names = newPeopleIn(rows);
        // Someone may already exist, e.g. added by an earlier attempt that failed later on.
        const people = names.length ? await queryClient.fetchQuery(personsQueryOptions) : [];
        for (const name of names) {
          const existing = people.find((person) => person.name.toLowerCase() === name.toLowerCase());
          const id = existing?.id ?? (await unwrap(api.POST('/persons', { body: { name } }))).data.id;
          newPersonIds.set(name.toLowerCase(), id);
        }
        for (const row of rows) {
          await unwrap(
            api.POST('/transactions', { body: toCreateBody(row, { timezone, source, newPersonIds }) }),
          );
          saved.push(row.key);
        }
        return { saved };
      } catch (error) {
        return { saved, error };
      }
    },
    onSettled: () =>
      Promise.all([
        invalidateMoney(queryClient),
        queryClient.invalidateQueries({ queryKey: personKeys.all }),
      ]),
  });
};
