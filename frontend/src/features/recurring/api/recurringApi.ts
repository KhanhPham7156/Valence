import { apiClient } from '@/lib/api-client';
import { createRecurringApi } from './recurringApiCore';

export type { RecurringHttpClient } from './recurringApiCore';

export const recurringApi = createRecurringApi(apiClient);
