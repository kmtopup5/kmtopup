"use client";

import React, { useSyncExternalStore } from "react";

export type ToastTone = "success" | "danger" | "warning" | "info";

export interface ToastOptions {
  description?: string;
  indicator?: React.ReactNode;
  timeout?: number;
}

interface ToastItem {
  id: number;
  tone: ToastTone;
  title: string;
  description?: string;
  indicator?: React.ReactNode;
}

let nextToastId = 1;
const EMPTY_TOASTS: ToastItem[] = [];
let toastQueue: ToastItem[] = EMPTY_TOASTS;
const listeners = new Set<() => void>();
const timers = new Map<number, ReturnType<typeof setTimeout>>();

function emit() {
  listeners.forEach((fn) => fn());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return toastQueue;
}

function getServerSnapshot() {
  return EMPTY_TOASTS;
}

function dismissToast(id: number) {
  const timer = timers.get(id);
  if (timer) {
    clearTimeout(timer);
    timers.delete(id);
  }
  toastQueue = toastQueue.filter((t) => t.id !== id);
  emit();
}

function pushToast(tone: ToastTone, title: string, options?: ToastOptions) {
  const id = nextToastId++;
  const item: ToastItem = {
    id,
    tone,
    title,
    description: options?.description,
    indicator: options?.indicator,
  };
  toastQueue = [...toastQueue.slice(-2), item];
  emit();

  const duration = options?.timeout ?? (tone === "danger" ? 5500 : 3800);
  if (duration > 0) {
    const timer = setTimeout(() => dismissToast(id), duration);
    timers.set(id, timer);
  }
  return id;
}

export const toast = {
  success(title: string, options?: ToastOptions) {
    return pushToast("success", title, options);
  },
  danger(title: string, options?: ToastOptions) {
    return pushToast("danger", title, options);
  },
  warning(title: string, options?: ToastOptions) {
    return pushToast("warning", title, options);
  },
  info(title: string, options?: ToastOptions) {
    return pushToast("info", title, options);
  },
  dismiss: dismissToast,
};

const TONE_ACCENT: Record<ToastTone, string> = {
  success: "border-[#4cc38a]/40",
  danger: "border-[#e5484d]/45",
  warning: "border-[#e5a93c]/45",
  info: "border-[var(--border-strong)]",
};

const TONE_DOT: Record<ToastTone, string> = {
  success: "bg-[#4cc38a]",
  danger: "bg-[#e5484d]",
  warning: "bg-[#e5a93c]",
  info: "bg-[var(--accent)]",
};

export function AppToaster({
  placement = "bottom end",
  maxVisibleToasts = 3,
}: {
  placement?: "top" | "bottom end";
  maxVisibleToasts?: number;
}) {
  const items = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  if (items.length === 0) return null;

  const visible = items.slice(-maxVisibleToasts);
  const posClass =
    placement === "top"
      ? "top-3 left-1/2 -translate-x-1/2 items-center"
      : "bottom-4 right-4 items-end";

  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className={`pointer-events-none fixed z-[100] flex flex-col gap-2 w-[calc(100%-1.5rem)] max-w-sm ${posClass}`}
    >
      {visible.map((item) => (
        <div
          key={item.id}
          role="status"
          className={`pointer-events-auto flex w-full items-start gap-2.5 theme-card border bg-[var(--bg-card)]/96 px-3.5 py-3 text-[var(--text-primary)] shadow-2xl shadow-black/45 backdrop-blur-md ${TONE_ACCENT[item.tone]}`}
        >
          <span className="mt-0.5 flex shrink-0 items-center justify-center">
            {item.indicator ?? (
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 rounded-full ${TONE_DOT[item.tone]}`}
              />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs sm:text-sm font-medium leading-snug text-[var(--text-primary)]">
              {item.title}
            </p>
            {item.description && (
              <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                {item.description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(item.id)}
            aria-label="Dismiss notification"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
          >
            <span aria-hidden="true" className="text-sm leading-none">
              ×
            </span>
          </button>
        </div>
      ))}
    </div>
  );
}
