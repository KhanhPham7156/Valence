import type {
  Account,
  Category,
  CategoryQueryParams,
  CreateRecurringTransactionRequest,
  RecurringTransaction,
  RecurringTransactionQueryParams,
  UpdateRecurringTransactionRequest,
} from '../../../types/domain';

export interface RecurringHttpClient {
  get: <T>(url: string, config?: { params?: unknown }) => Promise<{ data: T }>;
  post: <T>(url: string, data?: unknown) => Promise<{ data: T }>;
  put: <T>(url: string, data?: unknown) => Promise<{ data: T }>;
  delete: <T>(url: string) => Promise<{ data: T }>;
}

export function createRecurringApi(httpClient: RecurringHttpClient) {
  return {
    async list(
      params?: RecurringTransactionQueryParams,
    ): Promise<RecurringTransaction[]> {
      const queryParams =
        params?.isActive === undefined ? undefined : { isActive: params.isActive };

      const { data } = await httpClient.get<RecurringTransaction[]>(
        '/recurring-transactions',
        { params: queryParams },
      );
      return data;
    },

    async create(
      payload: CreateRecurringTransactionRequest,
    ): Promise<RecurringTransaction> {
      const { data } = await httpClient.post<RecurringTransaction>(
        '/recurring-transactions',
        payload,
      );
      return data;
    },

    async update(
      id: number,
      payload: UpdateRecurringTransactionRequest,
    ): Promise<RecurringTransaction> {
      const { data } = await httpClient.put<RecurringTransaction>(
        `/recurring-transactions/${id}`,
        payload,
      );
      return data;
    },

    async remove(id: number): Promise<void> {
      await httpClient.delete<void>(`/recurring-transactions/${id}`);
    },

    async getAccounts(): Promise<Account[]> {
      const { data } = await httpClient.get<Account[]>('/accounts');
      return data;
    },

    async getCategories(params?: CategoryQueryParams): Promise<Category[]> {
      const { data } = await httpClient.get<Category[]>('/categories', {
        params,
      });
      return data;
    },
  };
}

export type RecurringApi = ReturnType<typeof createRecurringApi>;
