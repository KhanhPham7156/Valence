import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';

import type {
  CreateRecurringTransactionRequest,
  UpdateRecurringTransactionRequest,
} from '@/types/domain';

import { recurringApi } from '../api/recurringApi';

export type RecurringFilter = 'ALL' | 'ACTIVE' | 'PAUSED';

export const recurringKeys = {
  all: ['recurring-transactions'] as const,
  list: (filter: RecurringFilter) =>
    ['recurring-transactions', 'list', filter] as const,
  accounts: ['accounts'] as const,
  categories: ['categories'] as const,
};

function filterToIsActive(filter: RecurringFilter): boolean | undefined {
  switch (filter) {
    case 'ACTIVE':
      return true;
    case 'PAUSED':
      return false;
    case 'ALL':
      return undefined;
  }
}

async function invalidateRecurringQueries(
  queryClient: QueryClient,
): Promise<void> {
  await queryClient.invalidateQueries({ queryKey: ['recurring-transactions'] });
}

export function useRecurringTransactionsQuery(filter: RecurringFilter = 'ALL') {
  const isActive = filterToIsActive(filter);
  return useQuery({
    queryKey: recurringKeys.list(filter),
    queryFn: () =>
      recurringApi.list(isActive === undefined ? undefined : { isActive }),
  });
}

export function useRecurringAccountsQuery() {
  return useQuery({
    queryKey: recurringKeys.accounts,
    queryFn: () => recurringApi.getAccounts(),
  });
}

export function useRecurringCategoriesQuery() {
  return useQuery({
    queryKey: recurringKeys.categories,
    queryFn: () => recurringApi.getCategories(),
  });
}

export function useCreateRecurringMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateRecurringTransactionRequest) =>
      recurringApi.create(payload),
    onSuccess: async () => {
      await invalidateRecurringQueries(queryClient);
    },
  });
}

export function useUpdateRecurringMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: UpdateRecurringTransactionRequest;
    }) => recurringApi.update(id, payload),
    onSuccess: async () => {
      await invalidateRecurringQueries(queryClient);
    },
  });
}

export function useDeleteRecurringMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => recurringApi.remove(id),
    onSuccess: async () => {
      await invalidateRecurringQueries(queryClient);
    },
  });
}
