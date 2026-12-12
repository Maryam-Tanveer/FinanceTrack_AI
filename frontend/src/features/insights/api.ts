import { queryOptions, useMutation, useQuery } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';
import type { Schemas } from '@/lib/api-types';

export const insightKeys = { all: ['insights'] as const };

export const insightsQueryOptions = queryOptions({
  queryKey: insightKeys.all,
  queryFn: async () => (await unwrap(api.GET('/insights'))).data,
});

export const useInsights = () => useQuery(insightsQueryOptions);

/** One question to the assistant; the conversation itself lives in the page, not the cache. */
export const useAskInsight = () =>
  useMutation({
    mutationFn: async (body: Schemas['AskInsight']) =>
      (await unwrap(api.POST('/insights/ask', { body }))).data.answer,
  });
