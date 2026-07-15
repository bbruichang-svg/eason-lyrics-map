'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

// Lightweight global toast system. No third-party lib - a context provider
// + a portal to document.body. Mirrors the AuthProvider createContext
// pattern. Toasts auto-dismiss; stack at bottom-center; the portal is mounted
// client-side (after hydration) so SSR doesn't render anything and there's no
// hydration mismatch.

type ToastType = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
  duration: number;
}

interface ToastContextValue {
  toast: (message: string, opts?: { type?: ToastType; duration?: number }) => void;
}

const ToastContext = createContext<ToastContextValue>({ toast: () => {} });

const ICONS: Record<ToastType, typeof CheckCircle2> = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
};

const COLORS: Record<ToastType, string> = {
  success: 'var(--checked)',
  error: 'var(--danger)',
  info: 'var(--accent)',
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  // Portal target - only set on the client (after mount), so SSR renders
  // nothing and there's no hydration mismatch. Deferred into a rAF so the
  // setMounted isn't synchronous in the effect body (cascading-render lint).
  const [mounted, setMounted] = useState(false);
  // Monotonic id via a ref (a counter is simplest and avoids any chance of
  // key collision under fast firing - Date.now/Math.random would also work).
  const nextId = useRef(0);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback<ToastContextValue['toast']>((message, opts) => {
    const id = nextId.current++;
    const item: ToastItem = {
      id,
      message,
      type: opts?.type ?? 'info',
      duration: opts?.duration ?? 3500,
    };
    setToasts((prev) => [...prev, item]);
    // Auto-dismiss. setTimeout (not a ref array) so each toast owns its timer.
    if (item.duration > 0) {
      setTimeout(() => dismiss(id), item.duration);
    }
  }, [dismiss]);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      {mounted && createPortal(
        <div
          className="pointer-events-none fixed inset-x-0 bottom-6 z-[2000] flex flex-col items-center gap-2 px-4"
          aria-live="polite"
          aria-atomic="false"
        >
          {toasts.map((t) => {
            const Icon = ICONS[t.type];
            const color = COLORS[t.type];
            return (
              <div
                key={t.id}
                className="hud-panel hud-corners animate-fade-in pointer-events-auto flex max-w-sm items-start gap-2.5 rounded-lg px-3.5 py-2.5"
                style={{ borderColor: `rgba(var(--text-primary-rgb),0.12)` }}
                role="status"
              >
                <Icon size={15} style={{ color, marginTop: 1, flexShrink: 0 }} />
                <p className="min-w-0 flex-1 text-xs leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                  {t.message}
                </p>
                <button
                  onClick={() => dismiss(t.id)}
                  aria-label="关闭通知"
                  className="shrink-0 rounded-full p-0.5 transition hover:bg-white/10"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <X size={13} />
                </button>
              </div>
            );
          })}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
