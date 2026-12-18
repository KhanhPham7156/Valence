import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';

import type {
  CategoryType,
  CreateCategoryRequest,
  UpdateCategoryRequest,
} from '@/types/domain';

import { categoriesApi } from '../api/categoriesApi';

export const categoryKeys = {
  all: ['categories'] as const,
  tree: (type: CategoryType) => ['categories', 'tree', type] as const,
};

async function invalidateCategoryQueries(
  queryClient: QueryClient,
): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['categories'] }),
    queryClient.invalidateQueries({ queryKey: ['transactions'] }),
    queryClient.invalidateQueries({ queryKey: ['budgets'] }),
    queryClient.invalidateQueries({ queryKey: ['analytics'] }),
  ]);
}

export function useCategoriesTreeQuery(type: CategoryType) {
  return useQuery({
    queryKey: categoryKeys.tree(type),
    queryFn: () => categoriesApi.list({ type, tree: true }),
  });
}

export function useCreateCategoryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateCategoryRequest) =>
      categoriesApi.create(payload),
    onSuccess: async () => {
      await invalidateCategoryQueries(queryClient);
    },
  });
}

export function useUpdateCategoryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: UpdateCategoryRequest;
    }) => categoriesApi.update(id, payload),
    onSuccess: async () => {
      await invalidateCategoryQueries(queryClient);
    },
  });
}

export function useDeleteCategoryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => categoriesApi.remove(id),
    onSuccess: async () => {
      await invalidateCategoryQueries(queryClient);
    },
  });
}
