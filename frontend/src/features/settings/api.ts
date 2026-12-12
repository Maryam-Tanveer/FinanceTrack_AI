import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authErrorMessage, type AuthErrorLike } from '@/features/auth/lib';
import { authKeys, refreshSession } from '@/features/auth/queries';
import { api, unwrap } from '@/lib/api';
import { ApiError } from '@/lib/api-error';
import { authClient } from '@/lib/auth-client';
import { saveDownload } from '@/lib/download';

/** Better Auth returns errors instead of throwing; this throws them as ApiErrors with readable copy. */
const orThrow = async <T>(call: Promise<{ data: T | null; error: AuthErrorLike | null }>): Promise<T> => {
  const { data, error } = await call;
  if (error) {
    throw new ApiError(error.status ?? 400, {
      error: { code: error.code ?? 'AUTH_ERROR', message: authErrorMessage(error) },
    });
  }
  return data as T;
};

export const settingsKeys = {
  signInMethods: ['auth', 'sign-in-methods'] as const,
  telegram: ['telegram-link'] as const,
};

/** How the user can sign in: "credential" (password) and/or "google". */
export const useSignInMethods = () =>
  useQuery({
    queryKey: settingsKeys.signInMethods,
    queryFn: async () => (await orThrow(authClient.listAccounts())).map((account) => account.providerId),
  });

export const useUpdateProfile = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: { name: string }) => orThrow(authClient.updateUser(values)),
    onSuccess: () => refreshSession(queryClient),
  });
};

export const useChangePassword = () =>
  useMutation({
    mutationFn: (values: { currentPassword: string; newPassword: string }) =>
      orThrow(authClient.changePassword({ ...values, revokeOtherSessions: true })),
  });

export const useSignOutOtherDevices = () =>
  useMutation({ mutationFn: () => orThrow(authClient.revokeOtherSessions()) });

/** Deletes the account and everything in it. Password users confirm with their password. */
export const useDeleteAccount = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (password: string | undefined) =>
      orThrow(authClient.deleteUser(password ? { password } : {})),
    onSuccess: () => {
      queryClient.clear();
      queryClient.setQueryData(authKeys.me, null);
    },
  });
};

/** Downloads every record the user has as one JSON file. */
export const useDownloadBackup = () =>
  useMutation({
    mutationFn: async () => {
      const { data, response } = await api.GET('/me/export', { parseAs: 'blob' });
      if (data) saveDownload(data, response, 'fintrack-backup.json');
    },
  });

/** Link status. While waiting for the user to tap Start in Telegram, it checks every few seconds. */
export const useTelegramLink = ({ isWaiting }: { isWaiting: boolean }) =>
  useQuery({
    queryKey: settingsKeys.telegram,
    queryFn: async () => (await unwrap(api.GET('/telegram/link'))).data,
    refetchInterval: (query) => (isWaiting && !query.state.data?.linked ? 3000 : false),
  });

export const useConnectTelegram = () =>
  useMutation({ mutationFn: async () => (await unwrap(api.POST('/telegram/link'))).data });

export const useDisconnectTelegram = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.DELETE('/telegram/link')),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: settingsKeys.telegram }),
  });
};
