export const IDEMPOTENCY_KEY_HEADER = 'Idempotency-Key';

export function generateIdempotencyKey(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 12);
  return `${timestamp}-${random}`;
}

export function shouldAttachIdempotencyKey(
  method?: string,
  url?: string,
  data?: unknown,
): boolean {
  if (!method || method.toUpperCase() !== 'POST') {
    return false;
  }
  if (url && (url.includes('/auth/') || url.includes('/webhooks/'))) {
    return false;
  }
  if (typeof FormData !== 'undefined' && data instanceof FormData) {
    return false;
  }
  return true;
}

export function applyIdempotencyKey(
  method: string | undefined,
  url: string | undefined,
  data: unknown,
  headers: Record<string, unknown>,
): void {
  if (!shouldAttachIdempotencyKey(method, url, data)) {
    return;
  }

  const hasExistingKey = Object.keys(headers).some(
    (headerName) => headerName.toLowerCase() === IDEMPOTENCY_KEY_HEADER.toLowerCase(),
  );
  if (!hasExistingKey) {
    headers[IDEMPOTENCY_KEY_HEADER] = generateIdempotencyKey();
  }
}
