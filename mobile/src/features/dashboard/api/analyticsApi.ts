import { apiClient } from '@/lib/api-client';

import {
  createAnalyticsApi,
  type AnalyticsApi,
  type AnalyticsHttpClient,
} from './analyticsApiCore';

export const analyticsApi = createAnalyticsApi(apiClient);

export { createAnalyticsApi, type AnalyticsApi, type AnalyticsHttpClient };
