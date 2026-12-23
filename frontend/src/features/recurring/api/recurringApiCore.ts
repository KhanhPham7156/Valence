import type {
  CreateRecurringTransactionRequest,
  RecurringTransaction,
  RecurringTransactionQueryParams,
  UpdateRecurringTransactionRequest,
} from '../../../types/domain.ts';

export interface RecurringHttpClient {
  get<T>(url: string, config?: { params?: unknown }): Promise<{ data: T }>;
  post<T>(url: string, data?: unknown): Promise<{ data: T }>;
  put<T>(url: string, data?: unknown): Promise<{ data: T }>;
  delete<T = void>(url: string): Promise<{ data: T }>;
}

export function createRecurringApi(client: RecurringHttpClient) {
  return {
    getRecurringTransactions: async (
      params?: RecurringTransactionQueryParams,
    ): Promise<RecurringTransaction[]> => {
      const queryParams =
        params?.isActive === undefined ? undefined : { isActive: params.isActive };
      const { data } = await client.get<RecurringTransaction[]>(
        '/recurring-transactions',
        { params: queryParams },
      );
      return data;
    },

    createRecurringTransaction: async (
      payload: CreateRecurringTransactionRequest,
    ): Promise<RecurringTransaction> => {
      const { data } = await client.post<RecurringTransaction>(
        '/recurring-transactions',
        payload,
      );
      return data;
    },

    updateRecurringTransaction: async (
      id: number,
      payload: UpdateRecurringTransactionRequest,
    ): Promise<RecurringTransaction> => {
      const { data } = await client.put<RecurringTransaction>(
        `/recurring-transactions/${id}`,
        payload,
      );
      return data;
    },

    deleteRecurringTransaction: async (id: number): Promise<void> => {
      await client.delete(`/recurring-transactions/${id}`);
    },
  };
}
