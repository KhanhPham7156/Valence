import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';

import type {
  CreateBudgetRequest,
  UpdateBudgetRequest,
} from '@/types/domain';

import { budgetsApi } from '../api/budgetsApi';

export const budgetKeys = {
  all: ['budgets'] as const,
  list: ['budgets', 'list'] as const,
  alerts: ['budgets', 'alerts'] as const,
  progress: (id: number) => ['budgets', 'progress', id] as const,
  expenseCategories: ['categories', 'expense-tree'] as const,
};

async function invalidateBudgetQueries(queryClient: QueryClient): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: budgetKeys.all }),
    queryClient.invalidateQueries({ queryKey: ['analytics'] }),
  ]);
}

export function useBudgetsQuery() {
  return useQuery({
    queryKey: budgetKeys.list,
    queryFn: () => budgetsApi.list(),
  });
}

export function useBudgetAlertsQuery() {
  return useQuery({
    queryKey: budgetKeys.alerts,
    queryFn: () => budgetsApi.getAlerts(),
  });
}

export function useBudgetProgressQuery(id: number, enabled = true) {
  return useQuery({
    queryKey: budgetKeys.progress(id),
    queryFn: () => budgetsApi.getProgress(id),
    enabled: enabled && id > 0,
  });
}

export function useExpenseCategoriesQuery() {
  return useQuery({
    queryKey: budgetKeys.expenseCategories,
    queryFn: () => budgetsApi.getExpenseCategories(),
  });
}

export function useCreateBudgetMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateBudgetRequest) => budgetsApi.create(payload),
    onSuccess: async () => {
      await invalidateBudgetQueries(queryClient);
    },
  });
}

export function useUpdateBudgetMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: UpdateBudgetRequest;
    }) => budgetsApi.update(id, payload),
    onSuccess: async () => {
      await invalidateBudgetQueries(queryClient);
    },
  });
}

export function useDeleteBudgetMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => budgetsApi.remove(id),
    onSuccess: async () => {
      await invalidateBudgetQueries(queryClient);
    },
  });
}
