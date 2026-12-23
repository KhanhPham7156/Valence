import type { AuthUser } from '../../../stores/authStore.ts';
import type {
  EmailRequest,
  MessageResponse,
  ResetPasswordRequest,
  Session,
  VerifyEmailRequest,
} from '../../../types/domain.ts';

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

export interface AuthHttpClient {
  get<T>(url: string): Promise<{ data: T }>;
  post<T>(url: string, data?: unknown): Promise<{ data: T }>;
  delete<T = void>(url: string): Promise<{ data: T }>;
}

export function createAuthApi(client: AuthHttpClient) {
  return {
    login: async (payload: LoginPayload): Promise<AuthTokenResponse> => {
      const { data } = await client.post<AuthTokenResponse>(
        '/auth/login',
        payload,
      );
      return data;
    },
    register: async (payload: RegisterPayload): Promise<AuthUser> => {
      const { data } = await client.post<AuthUser>('/auth/register', payload);
      return data;
    },
    logout: async (refreshToken?: string | null): Promise<void> => {
      await client.post('/auth/logout', refreshToken ? { refreshToken } : {});
    },
    getSessions: async (): Promise<Session[]> => {
      const { data } = await client.get<Session[]>('/auth/sessions');
      return data;
    },
    revokeSession: async (id: number): Promise<void> => {
      await client.delete(`/auth/sessions/${id}`);
    },
    verifyEmail: async (payload: VerifyEmailRequest): Promise<MessageResponse> => {
      const { data } = await client.post<MessageResponse>(
        '/auth/verify-email',
        payload,
      );
      return data;
    },
    resendVerification: async (payload: EmailRequest): Promise<MessageResponse> => {
      const { data } = await client.post<MessageResponse>(
        '/auth/resend-verification',
        payload,
      );
      return data;
    },
    forgotPassword: async (payload: EmailRequest): Promise<MessageResponse> => {
      const { data } = await client.post<MessageResponse>(
        '/auth/forgot-password',
        payload,
      );
      return data;
    },
    resetPassword: async (
      payload: ResetPasswordRequest,
    ): Promise<MessageResponse> => {
      const { data } = await client.post<MessageResponse>(
        '/auth/reset-password',
        payload,
      );
      return data;
    },
  };
}
