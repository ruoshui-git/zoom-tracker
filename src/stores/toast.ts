import { writable, get } from 'svelte/store';
import type { ToastMessage, ToastType } from '../components/common/toast-types';
import { randomSuffix } from '../lib/random-id';

interface ToastWithTimer {
  id: string;
  type: ToastType;
  message: string;
  duration: number;
  remainingTime: number;
  paused: boolean;
  timerId: ReturnType<typeof setTimeout> | null;
}

function createToastStore() {
  const { subscribe, update } = writable<ToastWithTimer[]>([]);

  function dismissToast(id: string) {
    update((toasts) => {
      const toast = toasts.find((t) => t.id === id);
      if (toast?.timerId) {
        clearTimeout(toast.timerId);
      }
      return toasts.filter((t) => t.id !== id);
    });
  }

  function tick(toast: ToastWithTimer) {
    if (toast.paused || toast.remainingTime <= 0) return;

    const tickInterval = 50;
    toast.remainingTime -= tickInterval;

    if (toast.remainingTime <= 0) {
      dismissToast(toast.id);
    } else {
      toast.timerId = setTimeout(() => tick(toast), tickInterval);
      // Trigger reactivity by updating the store
      update((toasts) => toasts.map((t) => (t.id === toast.id ? toast : t)));
    }
  }

  return {
    subscribe,

    show(
      message: string,
      type: ToastMessage['type'] = 'info',
      duration: number = 5000
    ) {
      const id = `toast-${Date.now()}-${randomSuffix(7)}`;

      const toast: ToastWithTimer = {
        id,
        type,
        message,
        duration,
        remainingTime: duration,
        paused: false,
        timerId: null,
      };

      update((toasts) => [...toasts, toast]);

      // Start countdown timer
      if (duration > 0) {
        tick(toast);
      }

      return id;
    },

    success(message: string, duration?: number) {
      return this.show(message, 'success', duration);
    },

    error(message: string, duration?: number) {
      return this.show(message, 'error', duration);
    },

    warning(message: string, duration?: number) {
      return this.show(message, 'warning', duration);
    },

    info(message: string, duration?: number) {
      return this.show(message, 'info', duration);
    },

    pause(id: string) {
      update((toasts) => {
        const toast = toasts.find((t) => t.id === id);
        if (toast && !toast.paused) {
          toast.paused = true;
          if (toast.timerId) {
            clearTimeout(toast.timerId);
            toast.timerId = null;
          }
        }
        return toasts;
      });
    },

    resume(id: string) {
      update((toasts) => {
        const toast = toasts.find((t) => t.id === id);
        if (toast && toast.paused) {
          toast.paused = false;
          if (toast.remainingTime > 0) {
            tick(toast);
          } else {
            dismissToast(id);
          }
        }
        return toasts;
      });
    },

    dismiss(id: string) {
      dismissToast(id);
    },

    clear() {
      update((toasts) => {
        toasts.forEach((toast) => {
          if (toast.timerId) {
            clearTimeout(toast.timerId);
          }
        });
        return [];
      });
    },

    // Helper to get current progress percentage
    getProgress(id: string): number {
      const toasts = get({ subscribe });
      const toast = toasts.find((t) => t.id === id);
      if (toast && toast.duration && toast.duration > 0) {
        return (toast.remainingTime / toast.duration) * 100;
      }
      return 100;
    },
  };
}

export const toast = createToastStore();
