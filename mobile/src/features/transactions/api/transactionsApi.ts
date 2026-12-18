import { apiClient } from '@/lib/api-client';

import { createTransactionsApi } from './transactionsApiCore';

export {
  createTransactionsApi,
  type TransactionsApi,
  type TransactionsHttpClient,
} from './transactionsApiCore';

export const transactionsApi = createTransactionsApi(apiClient);
