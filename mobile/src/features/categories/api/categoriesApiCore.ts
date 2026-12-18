import type {
  Category,
  CategoryQueryParams,
  CreateCategoryRequest,
  UpdateCategoryRequest,
} from '../../../types/domain';

export interface CategoriesHttpClient {
  get: <T>(url: string, config?: { params?: unknown }) => Promise<{ data: T }>;
  post: <T>(url: string, data?: unknown) => Promise<{ data: T }>;
  patch: <T>(url: string, data?: unknown) => Promise<{ data: T }>;
  delete: <T>(url: string) => Promise<{ data: T }>;
}

export function createCategoriesApi(httpClient: CategoriesHttpClient) {
  return {
    async list(params?: CategoryQueryParams): Promise<Category[]> {
      const { data } = await httpClient.get<Category[]>('/categories', {
        params,
      });
      return data;
    },

    async create(payload: CreateCategoryRequest): Promise<Category> {
      const { data } = await httpClient.post<Category>('/categories', payload);
      return data;
    },

    async update(id: number, payload: UpdateCategoryRequest): Promise<Category> {
      const { data } = await httpClient.patch<Category>(
        `/categories/${id}`,
        payload,
      );
      return data;
    },

    async remove(id: number): Promise<void> {
      await httpClient.delete<void>(`/categories/${id}`);
    },
  };
}

export type CategoriesApi = ReturnType<typeof createCategoriesApi>;
