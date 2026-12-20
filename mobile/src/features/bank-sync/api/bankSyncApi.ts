import { apiClient } from '@/lib/api-client';

import { createBankSyncApi } from './bankSyncApiCore';

export {
  createBankSyncApi,
  type BankSyncApi,
  type BankSyncHttpClient,
} from './bankSyncApiCore';

export const bankSyncApi = createBankSyncApi(apiClient);
