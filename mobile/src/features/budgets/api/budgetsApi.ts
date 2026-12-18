import { apiClient } from '@/lib/api-client';

import { createBudgetsApi } from './budgetsApiCore';

export {
  createBudgetsApi,
  type BudgetsApi,
  type BudgetsHttpClient,
} from './budgetsApiCore';

export const budgetsApi = createBudgetsApi(apiClient);
