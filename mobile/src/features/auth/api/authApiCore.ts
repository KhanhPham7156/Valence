import type {
  AuthResponse,
  EmailRequest,
  LoginRequest,
  MessageResponse,
  RegisterRequest,
  ResetPasswordRequest,
  TokenRefreshRequest,
  User,
  VerifyEmailRequest,
} from '../../../types/domain';

export interface AuthRequestConfig {
  headers?: Record<string, string>;
}

export interface AuthHttpClient {
  get: <T>(url: string, config?: AuthRequestConfig) => Promise<{ data: T }>;
  post: <T>(
    url: string,
    data?: unknown,
    config?: AuthRequestConfig,
  ) => Promise<{ data: T }>;
}

export function createAuthApi(
  httpClient: AuthHttpClient,
  getDeviceName: () => string,
) {
  return {
    async login(payload: LoginRequest): Promise<AuthResponse> {
      const response = await httpClient.post<AuthResponse>(
        '/auth/login',
        payload,
        {
          headers: {
            'X-Device-Name': getDeviceName(),
          },
        },
      );
      return response.data;
    },

    async register(payload: RegisterRequest): Promise<User> {
      const response = await httpClient.post<User>('/auth/register', payload);
      return response.data;
    },

    async refresh(payload: TokenRefreshRequest): Promise<AuthResponse> {
      const response = await httpClient.post<AuthResponse>(
        '/auth/refresh',
        payload,
        {
          headers: {
            'X-Device-Name': getDeviceName(),
          },
        },
      );
      return response.data;
    },

    async logout(payload: TokenRefreshRequest): Promise<void> {
      await httpClient.post<void>('/auth/logout', payload);
    },

    async getMe(): Promise<User> {
      const response = await httpClient.get<User>('/users/me');
      return response.data;
    },

    async verifyEmail(payload: VerifyEmailRequest): Promise<MessageResponse> {
      const response = await httpClient.post<MessageResponse>(
        '/auth/verify-email',
        payload,
      );
      return response.data;
    },

    async resendVerification(payload: EmailRequest): Promise<MessageResponse> {
      const response = await httpClient.post<MessageResponse>(
        '/auth/resend-verification',
        payload,
      );
      return response.data;
    },

    async forgotPassword(payload: EmailRequest): Promise<MessageResponse> {
      const response = await httpClient.post<MessageResponse>(
        '/auth/forgot-password',
        payload,
      );
      return response.data;
    },

    async resetPassword(
      payload: ResetPasswordRequest,
    ): Promise<MessageResponse> {
      const response = await httpClient.post<MessageResponse>(
        '/auth/reset-password',
        payload,
      );
      return response.data;
    },
  };
}

export type AuthApi = ReturnType<typeof createAuthApi>;
