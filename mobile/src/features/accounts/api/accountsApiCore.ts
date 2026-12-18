import type {
  Account,
  CreateAccountRequest,
  UpdateAccountRequest,
} from '../../../types/domain';

export interface AccountsHttpClient {
  get: <T>(url: string) => Promise<{ data: T }>;
  post: <T>(url: string, data?: unknown) => Promise<{ data: T }>;
  patch: <T>(url: string, data?: unknown) => Promise<{ data: T }>;
  delete: <T>(url: string) => Promise<{ data: T }>;
}

export function createAccountsApi(httpClient: AccountsHttpClient) {
  return {
    async list(): Promise<Account[]> {
      const { data } = await httpClient.get<Account[]>('/accounts');
      return data;
    },

    async getById(id: number): Promise<Account> {
      const { data } = await httpClient.get<Account>(`/accounts/${id}`);
      return data;
    },

    async create(payload: CreateAccountRequest): Promise<Account> {
      const { data } = await httpClient.post<Account>('/accounts', payload);
      return data;
    },

    async update(id: number, payload: UpdateAccountRequest): Promise<Account> {
      const { data } = await httpClient.patch<Account>(`/accounts/${id}`, payload);
      return data;
    },

    async remove(id: number): Promise<void> {
      await httpClient.delete<void>(`/accounts/${id}`);
    },
  };
}

export type AccountsApi = ReturnType<typeof createAccountsApi>;
