import type { PageResponse } from '../../../types/api';
import type {
  Account,
  Category,
  CategoryQueryParams,
  CreateTransactionRequest,
  Transaction,
  TransactionQueryParams,
  UpdateTransactionRequest,
} from '../../../types/domain';

export interface TransactionsHttpClient {
  get: <T>(url: string, config?: { params?: unknown }) => Promise<{ data: T }>;
  post: <T>(url: string, data?: unknown) => Promise<{ data: T }>;
  put: <T>(url: string, data?: unknown) => Promise<{ data: T }>;
  delete: <T>(url: string) => Promise<{ data: T }>;
}

function sanitizeParams(
  params?: TransactionQueryParams,
): Record<string, string | number> | undefined {
  if (!params) {
    return undefined;
  }

  const cleaned: Record<string, string | number> = {};

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (!trimmed) {
        continue;
      }
      cleaned[key] = trimmed;
      continue;
    }
    cleaned[key] = value;
  }

  return cleaned;
}

export function createTransactionsApi(httpClient: TransactionsHttpClient) {
  return {
    async list(params?: TransactionQueryParams): Promise<PageResponse<Transaction>> {
      const { data } = await httpClient.get<PageResponse<Transaction>>('/transactions', {
        params: sanitizeParams(params),
      });
      return data;
    },

    async getById(id: number): Promise<Transaction> {
      const { data } = await httpClient.get<Transaction>(`/transactions/${id}`);
      return data;
    },

    async create(payload: CreateTransactionRequest): Promise<Transaction> {
      const { data } = await httpClient.post<Transaction>('/transactions', payload);
      return data;
    },

    async update(id: number, payload: UpdateTransactionRequest): Promise<Transaction> {
      const { data } = await httpClient.put<Transaction>(`/transactions/${id}`, payload);
      return data;
    },

    async remove(id: number): Promise<void> {
      await httpClient.delete<void>(`/transactions/${id}`);
    },

    async getAccounts(): Promise<Account[]> {
      const { data } = await httpClient.get<Account[]>('/accounts');
      return data;
    },

    async getCategories(params?: CategoryQueryParams): Promise<Category[]> {
      const { data } = await httpClient.get<Category[]>('/categories', { params });
      return data;
    },
  };
}

export type TransactionsApi = ReturnType<typeof createTransactionsApi>;
