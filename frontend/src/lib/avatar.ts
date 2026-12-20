export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

export const AVATAR_ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type AvatarAllowedMimeType = (typeof AVATAR_ALLOWED_MIME_TYPES)[number];
export type AvatarValidationError = 'invalidType' | 'tooLarge';

export function validateAvatarFile(file: {
  type: string;
  size: number;
}): AvatarValidationError | null {
  const normalizedType = file.type.trim().toLowerCase();
  if (
    !(AVATAR_ALLOWED_MIME_TYPES as readonly string[]).includes(normalizedType)
  ) {
    return 'invalidType';
  }

  if (file.size > AVATAR_MAX_BYTES) {
    return 'tooLarge';
  }

  return null;
}

function getDefaultApiBaseUrl(): string {
  const metaEnv = (
    import.meta as { env?: Record<string, string | undefined> } | undefined
  )?.env;
  const configured = metaEnv?.VITE_API_BASE_URL?.trim();
  return configured || '/api/v1';
}

export function resolveAvatarUrl(
  avatarUrl: string | null | undefined,
  apiBaseUrl?: string,
): string | null {
  const trimmed = avatarUrl?.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }

  if (trimmed.startsWith('/api/v1/')) {
    const base = (apiBaseUrl ?? getDefaultApiBaseUrl()).trim();
    if (base.startsWith('https://') || base.startsWith('http://')) {
      try {
        const origin = new URL(base).origin;
        return `${origin}${trimmed}`;
      } catch {
        return trimmed;
      }
    }
    return trimmed;
  }

  return null;
}
