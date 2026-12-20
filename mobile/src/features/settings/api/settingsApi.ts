import { apiClient } from '@/lib/api-client';

import { createSettingsApi } from './settingsApiCore';

export {
  createSettingsApi,
  type AvatarUploadPayload,
  type SettingsApi,
  type SettingsHttpClient,
} from './settingsApiCore';

export const settingsApi = createSettingsApi(apiClient);
