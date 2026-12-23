import { apiClient } from '@/lib/api-client';
import { createAuthApi } from './authApiCore';

export type {
  AuthHttpClient,
  AuthTokenResponse,
  LoginPayload,
  RegisterPayload,
} from './authApiCore';

export const authApi = createAuthApi(apiClient);
