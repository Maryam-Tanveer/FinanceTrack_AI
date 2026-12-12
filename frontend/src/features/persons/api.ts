import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';
import type { Schemas } from '@/lib/api-types';
import { personKeys, personQueryOptions, personsQueryOptions } from './queries';

/** Everyone, archived included, plus what is owed each way. */
export const usePersons = () => useQuery(personsQueryOptions);

/** People who can be picked for a new entry. */
export const useActivePersons = () =>
  useQuery({
    ...personsQueryOptions,
    select: (result) => result.data.filter((person) => !person.archivedAt),
  });

export const usePerson = (id: string) => useQuery(personQueryOptions(id));

const usePersonMutation = <T, R>(mutationFn: (input: T) => Promise<R>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: personKeys.all }),
  });
};

export const useCreatePerson = () =>
  usePersonMutation(
    async (body: Schemas['CreatePerson']) => (await unwrap(api.POST('/persons', { body }))).data,
  );

export const useUpdatePerson = () =>
  usePersonMutation(
    async ({ id, body }: { id: string; body: Schemas['UpdatePerson'] }) =>
      (await unwrap(api.PATCH('/persons/{id}', { params: { path: { id } }, body }))).data,
  );

/**
 * Deleting only works for someone with no entries (the API answers 409 otherwise), so no balances
 * change. Only the list is refreshed: refetching the deleted person's page would just 404.
 */
export const useDeletePerson = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => unwrap(api.DELETE('/persons/{id}', { params: { path: { id } } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: personKeys.list() }),
  });
};

/** Drops a deleted person's cached page once nothing shows it any more. */
export const useForgetPerson = () => {
  const queryClient = useQueryClient();
  return (id: string) => queryClient.removeQueries({ queryKey: personKeys.detail(id) });
};
