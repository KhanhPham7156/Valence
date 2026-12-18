import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';

import type {
  CreateAccountRequest,
  UpdateAccountRequest,
} from '@/types/domain';

import { accountsApi } from '../api/accountsApi';

export const accountKeys = {
  all: ['accounts'] as const,
  detail: (id: number) => ['accounts', id] as const,
};

async function invalidateAccountQueries(queryClient: QueryClient): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['accounts'] }),
    queryClient.invalidateQueries({ queryKey: ['analytics'] }),
    queryClient.invalidateQueries({ queryKey: ['transactions'] }),
  ]);
}

export function useAccountsQuery() {
  return useQuery({
    queryKey: accountKeys.all,
    queryFn: () => accountsApi.list(),
  });
}

export function useCreateAccountMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateAccountRequest) => accountsApi.create(payload),
    onSuccess: async () => {
      await invalidateAccountQueries(queryClient);
    },
  });
}

export function useUpdateAccountMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: UpdateAccountRequest;
    }) => accountsApi.update(id, payload),
    onSuccess: async () => {
      await invalidateAccountQueries(queryClient);
    },
  });
}

export function useDeleteAccountMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => accountsApi.remove(id),
    onSuccess: async () => {
      await invalidateAccountQueries(queryClient);
    },
  });
}
