import { create, type StoreApi, type UseBoundStore } from 'zustand';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastAction {
  label: string;
  onPress: () => void | Promise<void>;
}

export interface ToastItem {
  id: string;
  title: string;
  message?: string;
  variant: ToastVariant;
  durationMs: number;
  action?: ToastAction;
}

export interface ShowToastInput {
  title: string;
  message?: string;
  variant?: ToastVariant;
  durationMs?: number;
  action?: ToastAction;
}

export interface ToastState {
  toasts: ToastItem[];
  show: (input: ShowToastInput) => string;
  dismiss: (id: string) => void;
  clear: () => void;
}

export const DEFAULT_TOAST_DURATION_MS = 3500;
export const MAX_VISIBLE_TOASTS = 3;

export function createToastStore(): UseBoundStore<StoreApi<ToastState>> {
  let sequence = 0;
  const timers = new Map<string, ReturnType<typeof setTimeout>>();

  const clearTimer = (id: string) => {
    const timer = timers.get(id);
    if (timer !== undefined) {
      clearTimeout(timer);
      timers.delete(id);
    }
  };

  return create<ToastState>((set, get) => ({
    toasts: [],
    show: (input) => {
      sequence += 1;
      const id = `toast-${sequence}`;
      const durationMs = input.durationMs ?? DEFAULT_TOAST_DURATION_MS;
      const item: ToastItem = {
        id,
        title: input.title,
        message: input.message,
        variant: input.variant ?? 'info',
        durationMs,
        ...(input.action !== undefined ? { action: input.action } : {}),
      };

      set((state) => {
        const next = [...state.toasts, item];
        if (next.length > MAX_VISIBLE_TOASTS) {
          const evicted = next.slice(0, next.length - MAX_VISIBLE_TOASTS);
          for (const toastItem of evicted) {
            clearTimer(toastItem.id);
          }
          return { toasts: next.slice(next.length - MAX_VISIBLE_TOASTS) };
        }
        return { toasts: next };
      });

      if (durationMs > 0) {
        const timer = setTimeout(() => {
          timers.delete(id);
          get().dismiss(id);
        }, durationMs);
        timers.set(id, timer);
      }

      return id;
    },
    dismiss: (id) => {
      clearTimer(id);
      set((state) => ({
        toasts: state.toasts.filter((item) => item.id !== id),
      }));
    },
    clear: () => {
      for (const id of timers.keys()) {
        clearTimer(id);
      }
      set({ toasts: [] });
    },
  }));
}

export const useToastStore = createToastStore();

export const toast = {
  show: (input: ShowToastInput): string => useToastStore.getState().show(input),
  success: (title: string, message?: string, durationMs?: number): string =>
    useToastStore.getState().show({ title, message, variant: 'success', durationMs }),
  error: (title: string, message?: string, durationMs?: number): string =>
    useToastStore.getState().show({ title, message, variant: 'error', durationMs }),
  warning: (title: string, message?: string, durationMs?: number): string =>
    useToastStore.getState().show({ title, message, variant: 'warning', durationMs }),
  info: (title: string, message?: string, durationMs?: number): string =>
    useToastStore.getState().show({ title, message, variant: 'info', durationMs }),
  dismiss: (id: string): void => useToastStore.getState().dismiss(id),
  clear: (): void => useToastStore.getState().clear(),
};
