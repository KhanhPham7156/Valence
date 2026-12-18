import type {
  Budget,
  BudgetAlert,
  BudgetProgress,
  Category,
  CreateBudgetRequest,
  UpdateBudgetRequest,
} from '../../../types/domain';

export interface BudgetsHttpClient {
  get: <T>(url: string, config?: { params?: unknown }) => Promise<{ data: T }>;
  post: <T>(url: string, data?: unknown) => Promise<{ data: T }>;
  put: <T>(url: string, data?: unknown) => Promise<{ data: T }>;
  delete: <T>(url: string) => Promise<{ data: T }>;
}

export function createBudgetsApi(httpClient: BudgetsHttpClient) {
  return {
    async list(): Promise<Budget[]> {
      const { data } = await httpClient.get<Budget[]>('/budgets');
      return data;
    },

    async getAlerts(): Promise<BudgetAlert[]> {
      const { data } = await httpClient.get<BudgetAlert[]>('/budgets/alerts');
      return data;
    },

    async getProgress(id: number): Promise<BudgetProgress> {
      const { data } = await httpClient.get<BudgetProgress>(
        `/budgets/${id}/progress`,
      );
      return data;
    },

    async create(payload: CreateBudgetRequest): Promise<Budget> {
      const { data } = await httpClient.post<Budget>('/budgets', payload);
      return data;
    },

    async update(id: number, payload: UpdateBudgetRequest): Promise<Budget> {
      const { data } = await httpClient.put<Budget>(`/budgets/${id}`, payload);
      return data;
    },

    async remove(id: number): Promise<void> {
      await httpClient.delete<void>(`/budgets/${id}`);
    },

    async getExpenseCategories(): Promise<Category[]> {
      const { data } = await httpClient.get<Category[]>('/categories', {
        params: { type: 'EXPENSE', tree: true },
      });
      return data;
    },
  };
}

export type BudgetsApi = ReturnType<typeof createBudgetsApi>;
