import { create } from 'zustand';
import { ApiError } from '@/lib/api';

export interface Toast {
  id: number;
  text: string;
}

/** More than this at once would cover the table. */
const MOST = 3;

interface ToastStore {
  /** Oldest first. */
  toasts: Toast[];
  show: (text: string) => void;
  dismiss: (id: number) => void;
}

let lastId = 0;

/** Short messages over any page, drawn by Toaster. */
export const useToastStore = create<ToastStore>()((set) => ({
  toasts: [],
  // The same message again replaces the old one, which starts its time anew.
  show: (text) =>
    set((s) => ({ toasts: [...s.toasts.filter((toast) => toast.text !== text), { id: ++lastId, text }].slice(-MOST) })),
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((toast) => toast.id !== id) })),
}));

export const showToast = (text: string) => useToastStore.getState().show(text);

/** What to do with any failed call to the server, unless the page has a better place to say it. */
export function showError(error: unknown) {
  if (error instanceof ApiError) {
    showToast(error.message);
    return;
  }
  // Not a refusal but a mistake in our own code.
  console.error(error);
  showToast('Something went wrong. Please try again.');
}
