import { create } from 'zustand';

export type ToastTone = 'neutral' | 'success' | 'error';

export type ToastItem = {
  id: number;
  message: string;
  tone: ToastTone;
  icon?: string;
};

type ToastStore = {
  items: ToastItem[];
  push: (message: string, tone?: ToastTone, icon?: string) => void;
  dismiss: (id: number) => void;
};

let seq = 0;

/**
 * Feedback queue. Minor actions get one quiet line; nothing blocks the user, and a
 * burst of actions stacks rather than fighting over one slot.
 */
export const useToast = create<ToastStore>((set) => ({
  items: [],
  push: (message, tone = 'neutral', icon) =>
    set((s) => ({
      // Cap the stack so rapid clicking cannot fill the corner.
      items: [...s.items, { id: ++seq, message, tone, icon }].slice(-3),
    })),
  dismiss: (id) => set((s) => ({ items: s.items.filter((t) => t.id !== id) })),
}));

export const toast = (message: string, tone: ToastTone = 'neutral', icon?: string): void =>
  useToast.getState().push(message, tone, icon);

/** Shorthands so call sites read as intent rather than configuration. */
toast.done = (message: string) => toast(message, 'success', 'check_circle');
toast.fail = (message: string) => toast(message, 'error', 'error');

export const TOAST_DURATION = 2800;
