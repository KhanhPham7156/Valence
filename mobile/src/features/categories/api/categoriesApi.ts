import { apiClient } from '@/lib/api-client';

import { createCategoriesApi } from './categoriesApiCore';

export {
  createCategoriesApi,
  type CategoriesApi,
  type CategoriesHttpClient,
} from './categoriesApiCore';

export const categoriesApi = createCategoriesApi(apiClient);
