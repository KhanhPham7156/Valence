import type {
  ChangePasswordRequest,
  Session,
  UpdateProfileRequest,
  User,
} from '../../../types/domain';

export interface AvatarUploadPayload {
  uri: string;
  name: string;
  type: string;
}

export interface SettingsHttpClient {
  get: <T>(url: string) => Promise<{ data: T }>;
  post: <T>(
    url: string,
    data?: unknown,
    config?: { headers?: Record<string, string> },
  ) => Promise<{ data: T }>;
  patch: <T>(url: string, data?: unknown) => Promise<{ data: T }>;
  delete: <T>(url: string) => Promise<{ data: T }>;
}

export function createSettingsApi(httpClient: SettingsHttpClient) {
  return {
    async updateProfile(payload: UpdateProfileRequest): Promise<User> {
      const { data } = await httpClient.patch<User>('/users/me', payload);
      return data;
    },

    async uploadAvatar(asset: AvatarUploadPayload): Promise<User> {
      const formData = new FormData();
      formData.append('file', {
        uri: asset.uri,
        name: asset.name,
        type: asset.type,
      } as unknown as Blob);

      const { data } = await httpClient.post<User>(
        '/users/me/avatar',
        formData,
        {
          headers: { 'Content-Type': 'multipart/form-data' },
        },
      );
      return data;
    },

    async deleteAvatar(): Promise<User> {
      const { data } = await httpClient.delete<User>('/users/me/avatar');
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
