import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { apiClient } from '@/lib/api-client';
import { createAuthApi } from './authApiCore';

function getDeviceName(): string {
  const name = Device.deviceName || Device.modelName;
  if (name && name.trim().length > 0) {
    return name.trim();
  }
  return `Valence Mobile (${Platform.OS})`;
}

export const authApi = createAuthApi(apiClient, getDeviceName);
