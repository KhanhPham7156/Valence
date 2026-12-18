import { apiClient } from '@/lib/api-client';

import { createAccountsApi } from './accountsApiCore';

export {
  createAccountsApi,
  type AccountsApi,
  type AccountsHttpClient,
} from './accountsApiCore';

export const accountsApi = createAccountsApi(apiClient);
