import type {
  AdminAccount,
  AdminAccountsQueryParams,
  AdminAuditLogsQueryParams,
  AdminCategoriesQueryParams,
  AdminCategory,
  AdminUser,
  CreateCategoryRequest,
  PageResponse,
  SecurityAuditLog,
  SeedCategoriesResponse,
  UpdateCategoryRequest,
} from '../../../types/domain.ts';

export interface AdminHttpClient {
  get<T>(url: string, config?: { params?: unknown }): Promise<{ data: T }>;
  post<T>(
    url: string,
    data?: unknown,
    config?: { params?: unknown },
  ): Promise<{ data: T }>;
  put<T = void>(url: string, data?: unknown): Promise<{ data: T }>;
  patch<T>(url: string, data?: unknown): Promise<{ data: T }>;
  delete<T = void>(url: string): Promise<{ data: T }>;
}

export function createAdminApi(client: AdminHttpClient) {
  return {
    getUsers: async (): Promise<AdminUser[]> => {
      const { data } = await client.get<AdminUser[]>('/admin/users');
      return data;
    },

    disableUser: async (id: number): Promise<void> => {
      await client.put(`/admin/users/${id}/disable`);
    },

    enableUser: async (id: number): Promise<void> => {
      await client.put(`/admin/users/${id}/enable`);
    },

    unlockUser: async (id: number): Promise<void> => {
      await client.put(`/admin/users/${id}/unlock`);
    },

    deleteUser: async (id: number): Promise<void> => {
      await client.delete(`/admin/users/${id}`);
    },

    restoreUser: async (id: number): Promise<void> => {
      await client.put(`/admin/users/${id}/restore`);
    },

    getAuditLogs: async (
      params?: AdminAuditLogsQueryParams,
    ): Promise<PageResponse<SecurityAuditLog>> => {
      const { data } = await client.get<PageResponse<SecurityAuditLog>>(
        '/admin/audit-logs',
        { params },
      );
      return data;
    },

    getAccounts: async (
      params?: AdminAccountsQueryParams,
    ): Promise<AdminAccount[]> => {
      const { data } = await client.get<AdminAccount[]>('/admin/accounts', {
        params,
      });
      return data;
    },

    restoreAccount: async (id: number): Promise<void> => {
      await client.put(`/admin/accounts/${id}/restore`);
    },

    getCategories: async (
      params?: AdminCategoriesQueryParams,
    ): Promise<AdminCategory[]> => {
      const { data } = await client.get<AdminCategory[]>(
        '/admin/categories',
        { params },
      );
      return data;
    },

    createCategory: async (
      payload: CreateCategoryRequest,
    ): Promise<AdminCategory> => {
      const { data } = await client.post<AdminCategory>(
        '/admin/categories',
        payload,
      );
      return data;
    },

    updateCategory: async (
      id: number,
      payload: UpdateCategoryRequest,
    ): Promise<AdminCategory> => {
      const { data } = await client.patch<AdminCategory>(
        `/admin/categories/${id}`,
        payload,
      );
      return data;
    },

    deleteCategory: async (id: number): Promise<void> => {
      await client.delete(`/admin/categories/${id}`);
    },

    restoreCategory: async (id: number): Promise<void> => {
      await client.put(`/admin/categories/${id}/restore`);
    },

    seedCategories: async (
      override = false,
    ): Promise<SeedCategoriesResponse> => {
      const { data } = await client.post<SeedCategoriesResponse>(
        '/admin/categories/seed',
        null,
        { params: { override } },
      );
      return data;
    },
  };
}
