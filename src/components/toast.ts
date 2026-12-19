// Tiny toast store (not a state library): one message at a time, with an optional action.
import { useSyncExternalStore } from 'react';

export interface ToastMessage {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}

let current: ToastMessage | null = null;
let nextId = 1;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

/** Toasts with an action (Undo) stay 8 s, others 4 s. */
export function showToast(
  text: string,
  action?: ToastMessage['action'],
  ms = action ? 8000 : 4000,
): void {
  current = { id: nextId++, text, action };
  clearTimeout(timer);
  timer = setTimeout(hideToast, ms);
  emit();
}

export function hideToast(): void {
  current = null;
  clearTimeout(timer);
  emit();
}

export function useToast(): ToastMessage | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}
