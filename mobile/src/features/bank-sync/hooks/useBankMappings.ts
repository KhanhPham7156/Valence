import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';

import { bankSyncApi } from '../api/bankSyncApi';
import type {
  CreateBankAccountMappingRequest,
  ReconcileBalanceRequest,
  UpdateBankAccountMappingRequest,
} from '../types';

export const bankMappingKeys = {
  all: ['bank-mappings'] as const,
  remoteAccounts: ['bank-mappings', 'remote-accounts'] as const,
};

async function invalidateMappingQueries(queryClient: QueryClient): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['bank-mappings'] }),
    queryClient.invalidateQueries({ queryKey: ['accounts'] }),
  ]);
}

async function invalidateAllFinancialQueries(
  queryClient: QueryClient,
): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['bank-mappings'] }),
    queryClient.invalidateQueries({ queryKey: ['accounts'] }),
    queryClient.invalidateQueries({ queryKey: ['transactions'] }),
    queryClient.invalidateQueries({ queryKey: ['analytics'] }),
    queryClient.invalidateQueries({ queryKey: ['budgets'] }),
  ]);
}

export function useBankMappingsQuery() {
  return useQuery({
    queryKey: bankMappingKeys.all,
    queryFn: () => bankSyncApi.list(),
  });
}

export function useRemoteSepayAccountsQuery(enabled = false) {
  return useQuery({
    queryKey: bankMappingKeys.remoteAccounts,
    queryFn: () => bankSyncApi.listRemoteAccounts(),
    enabled,
    retry: false,
  });
}

export function useCreateBankMappingMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateBankAccountMappingRequest) =>
      bankSyncApi.create(payload),
    onSuccess: async () => {
      await invalidateMappingQueries(queryClient);
    },
  });
}

export function useUpdateBankMappingMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: UpdateBankAccountMappingRequest;
    }) => bankSyncApi.update(id, payload),
    onSuccess: async () => {
      await invalidateMappingQueries(queryClient);
    },
  });
}

export function useDeleteBankMappingMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => bankSyncApi.remove(id),
    onSuccess: async () => {
      await invalidateMappingQueries(queryClient);
    },
  });
}

export function useReconcileBalanceMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload?: ReconcileBalanceRequest;
    }) => bankSyncApi.reconcileBalance(id, payload ?? {}),
    onSuccess: async () => {
      await invalidateAllFinancialQueries(queryClient);
    },
  });
}

export function useSyncBankMappingMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => bankSyncApi.sync(id),
    onSuccess: async () => {
      await invalidateAllFinancialQueries(queryClient);
    },
  });
}
