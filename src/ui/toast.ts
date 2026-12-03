import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import { createId } from '@/lib/ids';

/** App-wide notifications. Call `toast.success(...)` from anywhere; <Toaster/> renders them. */

export interface Toast {
  id: string;
  tone: 'success' | 'error' | 'info';
  title: string;
  description?: string;
  action?: { label: string; onClick: () => void };
}

const AUTO_DISMISS_MS = 4500;

export const toastStore = createStore<{ toasts: Toast[] }>(() => ({ toasts: [] }));

function show(input: Omit<Toast, 'id'>): string {
  const id = createId('tst');
  toastStore.setState((state) => ({ toasts: [...state.toasts.slice(-3), { ...input, id }] }));
  setTimeout(() => dismiss(id), input.tone === 'error' ? AUTO_DISMISS_MS * 2 : AUTO_DISMISS_MS);
  return id;
}

function dismiss(id: string): void {
  toastStore.setState((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }));
}

export const toast = {
  show,
  dismiss,
  success: (title: string, description?: string) => show({ tone: 'success', title, description }),
  error: (title: string, description?: string) => show({ tone: 'error', title, description }),
  info: (title: string, description?: string) => show({ tone: 'info', title, description }),
};

export function useToasts(): Toast[] {
  return useStore(toastStore, (state) => state.toasts);
}
