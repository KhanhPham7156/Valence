import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuthStore } from '@/stores/authStore';
import type {
  ChangePasswordRequest,
  UpdateProfileRequest,
} from '@/types/domain';

import { settingsApi, type AvatarUploadPayload } from '../api/settingsApi';

export const settingsKeys = {
  me: ['users', 'me'] as const,
  sessions: ['auth', 'sessions'] as const,
};

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateProfileRequest) =>
      settingsApi.updateProfile(payload),
    onSuccess: async (updatedUser) => {
      useAuthStore.getState().setUser(updatedUser);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: settingsKeys.me }),
        queryClient.invalidateQueries({ queryKey: ['accounts'] }),
        queryClient.invalidateQueries({ queryKey: ['budgets'] }),
        queryClient.invalidateQueries({ queryKey: ['analytics'] }),
      ]);
    },
  });
}

export function useUploadAvatarMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (asset: AvatarUploadPayload) => settingsApi.uploadAvatar(asset),
    onSuccess: async (updatedUser) => {
      useAuthStore.getState().setUser(updatedUser);
      await queryClient.invalidateQueries({ queryKey: settingsKeys.me });
    },
  });
}

export function useDeleteAvatarMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => settingsApi.deleteAvatar(),
    onSuccess: async (updatedUser) => {
      useAuthStore.getState().setUser(updatedUser);
      await queryClient.invalidateQueries({ queryKey: settingsKeys.me });
    },
  });
}

export function useChangePasswordMutation() {
  return useMutation({
    mutationFn: (payload: ChangePasswordRequest) =>
      settingsApi.changePassword(payload),
  });
}

export function useSessionsQuery() {
  return useQuery({
    queryKey: settingsKeys.sessions,
    queryFn: () => settingsApi.listSessions(),
  });
}

export function useRevokeSessionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => settingsApi.revokeSession(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: settingsKeys.sessions });
    },
  });
}
