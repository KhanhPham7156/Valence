export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

export const AVATAR_ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type AvatarAllowedMimeType = (typeof AVATAR_ALLOWED_MIME_TYPES)[number];
export type AvatarValidationError = 'invalidType' | 'tooLarge' | null;

export interface AvatarAssetLike {
  mimeType?: string | null;
  fileSize?: number | null;
  uri?: string | null;
}

export interface AvatarUploadAsset {
  uri: string;
  name: string;
  type: string;
}

const EXTENSION_TO_MIME: Record<string, AvatarAllowedMimeType> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

export function inferMimeTypeFromUri(uri: string): string | null {
  const trimmed = uri.trim();
  if (!trimmed) {
    return null;
  }

  const withoutQueryOrHash = trimmed.split(/[?#]/, 1)[0] ?? '';
  const lastDotIndex = withoutQueryOrHash.lastIndexOf('.');
  if (lastDotIndex === -1 || lastDotIndex === withoutQueryOrHash.length - 1) {
    return null;
  }

  const ext = withoutQueryOrHash.slice(lastDotIndex + 1).toLowerCase();
  return EXTENSION_TO_MIME[ext] ?? null;
}

export function validateAvatarAsset(
  asset: AvatarAssetLike,
): AvatarValidationError {
  const normalizedMime =
    asset.mimeType?.trim().toLowerCase() ||
    (asset.uri ? inferMimeTypeFromUri(asset.uri) : null);

  if (
    !normalizedMime ||
    !(AVATAR_ALLOWED_MIME_TYPES as readonly string[]).includes(normalizedMime)
  ) {
    return 'invalidType';
  }

  if (
    typeof asset.fileSize === 'number' &&
    Number.isFinite(asset.fileSize) &&
    asset.fileSize > AVATAR_MAX_BYTES
  ) {
    return 'tooLarge';
  }

  return null;
}

export function resolveAvatarUrl(
  avatarUrl: string | null | undefined,
  apiBaseUrl?: string,
): string | null {
  const trimmed = avatarUrl?.trim();
  if (!trimmed) {
    return null;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  if (trimmed.startsWith('/api/v1/')) {
    let base = (apiBaseUrl ?? '').trim();
    while (base.endsWith('/')) {
      base = base.slice(0, -1);
    }
    if (!base) {
      return trimmed;
    }
    const origin = base.replace(/\/api\/v1$/i, '');
    return `${origin}${trimmed}`;
  }

  return null;
}
