import { apiClient } from '@/lib/api-client';
import type { AuthUser } from '@/stores/authStore';
import type { Session } from '@/types/domain';

export interface LoginPayload {
  usernameOrEmail: string;
  password: string;
}

export interface RegisterPayload {
  username: string;
  email: string;
  password: string;
  fullName?: string;
  phoneNumber?: string;
  defaultCurrency?: string;
  language?: string;
  timezone?: string;
}

export interface AuthTokenResponse {
  tokenType?: string;
  accessToken: string;
  refreshToken?: string | null;
  user: AuthUser;
}

export const authApi = {
  login: async (payload: LoginPayload): Promise<AuthTokenResponse> => {
    const { data } = await apiClient.post<AuthTokenResponse>(
      '/auth/login',
      payload,
    );
    return data;
  },
  register: async (payload: RegisterPayload): Promise<AuthUser> => {
    const { data } = await apiClient.post<AuthUser>('/auth/register', payload);
    return data;
  },
  logout: async (refreshToken?: string | null): Promise<void> => {
    await apiClient.post('/auth/logout', refreshToken ? { refreshToken } : {});
  },
  getSessions: async (): Promise<Session[]> => {
    const { data } = await apiClient.get<Session[]>('/auth/sessions');
    return data;
  },
  revokeSession: async (id: number): Promise<void> => {
    await apiClient.delete(`/auth/sessions/${id}`);
  },
};
