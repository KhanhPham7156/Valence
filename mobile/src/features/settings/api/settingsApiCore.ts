import type {
  ChangePasswordRequest,
  Session,
  UpdateProfileRequest,
  User,
} from '../../../types/domain';

export interface SettingsHttpClient {
  get: <T>(url: string) => Promise<{ data: T }>;
  patch: <T>(url: string, data?: unknown) => Promise<{ data: T }>;
  delete: <T>(url: string) => Promise<{ data: T }>;
}

export function createSettingsApi(httpClient: SettingsHttpClient) {
  return {
    async updateProfile(payload: UpdateProfileRequest): Promise<User> {
      const { data } = await httpClient.patch<User>('/users/me', payload);
      return data;
    },

    async changePassword(payload: ChangePasswordRequest): Promise<User> {
      const { data } = await httpClient.patch<User>(
        '/users/me/change-password',
        payload,
      );
      return data;
    },

    async listSessions(): Promise<Session[]> {
      const { data } = await httpClient.get<Session[]>('/auth/sessions');
      return data;
    },

    async revokeSession(id: number): Promise<void> {
      await httpClient.delete<void>(`/auth/sessions/${id}`);
    },
  };
}

export type SettingsApi = ReturnType<typeof createSettingsApi>;
