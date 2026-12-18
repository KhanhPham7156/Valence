import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';

import type {
  CreateTransactionRequest,
  UpdateTransactionRequest,
} from '@/types/domain';

import { transactionsApi } from '../api/transactionsApi';
import {
  buildTransactionQueryParams,
  type TransactionFilterState,
} from '../utils/transactionFilters';

export const TRANSACTIONS_PAGE_SIZE = 20;

export const transactionKeys = {
  all: ['transactions'] as const,
  list: (filters: TransactionFilterState, search: string) =>
    ['transactions', 'list', filters, search] as const,
  detail: (id: number) => ['transactions', 'detail', id] as const,
  accounts: ['accounts'] as const,
  categories: ['categories'] as const,
};

async function invalidateFinancialQueries(queryClient: QueryClient): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['transactions'] }),
    queryClient.invalidateQueries({ queryKey: ['accounts'] }),
    queryClient.invalidateQueries({ queryKey: ['budgets'] }),
    queryClient.invalidateQueries({ queryKey: ['analytics'] }),
  ]);
}

export function useInfiniteTransactions(
  filters: TransactionFilterState,
  search: string,
) {
  return useInfiniteQuery({
    queryKey: transactionKeys.list(filters, search),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      transactionsApi.list(
        buildTransactionQueryParams(
          filters,
          search,
          pageParam,
          TRANSACTIONS_PAGE_SIZE,
        ),
      ),
    getNextPageParam: (lastPage) =>
      lastPage.last ? undefined : lastPage.number + 1,
  });
}

export function useTransactionDetail(id: number | null) {
  return useQuery({
    queryKey: transactionKeys.detail(id ?? -1),
    queryFn: () => transactionsApi.getById(id as number),
    enabled: id !== null && Number.isInteger(id) && id > 0,
  });
}

export function useTransactionAccounts() {
  return useQuery({
    queryKey: transactionKeys.accounts,
    queryFn: () => transactionsApi.getAccounts(),
  });
}

export function useTransactionCategories() {
  return useQuery({
    queryKey: transactionKeys.categories,
    queryFn: () => transactionsApi.getCategories(),
  });
}

export function useCreateTransactionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateTransactionRequest) =>
      transactionsApi.create(payload),
    onSuccess: async () => {
      await invalidateFinancialQueries(queryClient);
    },
  });
}

export function useUpdateTransactionMutation(id: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateTransactionRequest) =>
      transactionsApi.update(id, payload),
    onSuccess: async () => {
      await invalidateFinancialQueries(queryClient);
    },
  });
}

export function useDeleteTransactionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => transactionsApi.remove(id),
    onSuccess: async () => {
      await invalidateFinancialQueries(queryClient);
    },
  });
}
