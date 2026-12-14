import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { apiClient } from '@/lib/api-client';
import type {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  TokenRefreshRequest,
  User,
} from '@/types/domain';

function getDeviceName(): string {
  const name = Device.deviceName || Device.modelName;
  if (name && name.trim().length > 0) {
    return name.trim();
  }
  return `Valence Mobile (${Platform.OS})`;
}

export const authApi = {
  async login(payload: LoginRequest): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>('/auth/login', payload, {
      headers: {
        'X-Device-Name': getDeviceName(),
      },
    });
    return response.data;
  },

  async register(payload: RegisterRequest): Promise<User> {
    const response = await apiClient.post<User>('/auth/register', payload);
    return response.data;
  },

  async refresh(payload: TokenRefreshRequest): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>('/auth/refresh', payload, {
      headers: {
        'X-Device-Name': getDeviceName(),
      },
    });
    return response.data;
  },

  async logout(payload: TokenRefreshRequest): Promise<void> {
    await apiClient.post('/auth/logout', payload);
  },

  async getMe(): Promise<User> {
    const response = await apiClient.get<User>('/users/me');
    return response.data;
  },
};
