import { apiClient } from '@/lib/api-client';
import { createAdminApi } from './adminApiCore';

export type { AdminHttpClient } from './adminApiCore';

export const adminApi = createAdminApi(apiClient);
