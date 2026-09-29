import { create } from 'zustand';

export type ToastTone = 'neutral' | 'success' | 'error';

export type ToastItem = {
  id: number;
  message: string;
  tone: ToastTone;
  icon?: string;
  /** Stays until dismissed — for a problem that is still going on, like a failing save. */
  sticky?: boolean;
};

type ToastStore = {
  items: ToastItem[];
  push: (message: string, tone?: ToastTone, icon?: string, sticky?: boolean) => number;
  dismiss: (id: number) => void;
};

let seq = 0;

/**
 * Feedback queue. Minor actions get one quiet line; nothing blocks the user, and a
 * burst of actions stacks rather than fighting over one slot.
 */
export const useToast = create<ToastStore>((set) => ({
  items: [],
  push: (message, tone = 'neutral', icon, sticky) => {
    const id = ++seq;
    set((s) => {
      const items = [...s.items, { id, message, tone, icon, sticky }];
      // Cap the stack so rapid clicking cannot fill the corner — but a sticky notice is
      // the one that matters, so the passing ones make room first.
      while (items.length > 3) {
        const passing = items.findIndex((t) => !t.sticky);
        items.splice(passing === -1 ? 0 : passing, 1);
      }
      return { items };
    });
    return id;
  },
  dismiss: (id) => set((s) => ({ items: s.items.filter((t) => t.id !== id) })),
}));

/** Shows a toast and returns its id, so a sticky one can be taken down later. */
export const toast = (message: string, tone: ToastTone = 'neutral', icon?: string): number =>
  useToast.getState().push(message, tone, icon);

/** Shorthands so call sites read as intent rather than configuration. */
toast.done = (message: string) => toast(message, 'success', 'check_circle');
toast.fail = (message: string) => toast(message, 'error', 'error');
/** An error that stays on screen until `toast.dismiss` — the problem is not over yet. */
toast.stuck = (message: string) => useToast.getState().push(message, 'error', 'error', true);
toast.dismiss = (id: number) => useToast.getState().dismiss(id);
/** Whether a toast is still showing. */
toast.showing = (id: number) => useToast.getState().items.some((t) => t.id === id);

export const TOAST_DURATION = 2800;
