import { apiClient } from '@/lib/api-client';
import { createBankMappingsApi } from './apiCore';

export const bankMappingsApi = createBankMappingsApi(apiClient);
