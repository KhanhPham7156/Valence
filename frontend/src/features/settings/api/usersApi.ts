import { apiClient } from '@/lib/api-client';
import type {
  ChangePasswordRequest,
  UpdateProfileRequest,
  UserProfile,
} from '@/types/domain';

export const usersApi = {
  getMe: async (): Promise<UserProfile> => {
    const { data } = await apiClient.get<UserProfile>('/users/me');
    return data;
  },

  updateMe: async (payload: UpdateProfileRequest): Promise<UserProfile> => {
    const { data } = await apiClient.patch<UserProfile>('/users/me', payload);
    return data;
  },

  changePassword: async (
    payload: ChangePasswordRequest,
  ): Promise<UserProfile> => {
    const { data } = await apiClient.patch<UserProfile>(
      '/users/me/change-password',
      payload,
    );
    return data;
  },

  uploadAvatar: async (file: File): Promise<UserProfile> => {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await apiClient.post<UserProfile>(
      '/users/me/avatar',
      formData,
      {
        headers: {
          'Content-Type': undefined,
        },
      },
    );
    return data;
  },

  deleteAvatar: async (): Promise<UserProfile> => {
    const { data } = await apiClient.delete<UserProfile>('/users/me/avatar');
    return data;
  },
};
