import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { ToastContext, type ToastVariant } from './toast-context';

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
}

const icons: Record<ToastVariant, ReactNode> = {
  success: <CheckCircle2 className="size-4 text-emerald-300" aria-hidden="true" />,
  error: <AlertCircle className="size-4 text-rose-300" aria-hidden="true" />,
  info: <Info className="size-4 text-indigo-300" aria-hidden="true" />,
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastItem | null>(null);
  const timerRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const show = useCallback(
    (message: string, variant: ToastVariant = 'success') => {
      clearTimer();
      setToast({ id: Date.now(), message, variant });
      timerRef.current = window.setTimeout(() => {
        setToast(null);
        timerRef.current = null;
      }, 3400);
    },
    [clearTimer],
  );

  useEffect(() => clearTimer, [clearTimer]);

  return (
    <ToastContext value={{ show }}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-[max(20px,env(safe-area-inset-bottom))] z-[130] flex justify-center px-4"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {toast ? (
          <div
            key={toast.id}
            className={cn(
              'toast-pill pointer-events-auto flex max-w-sm items-center gap-2.5 rounded-full bg-ink px-4 py-3 text-[13.5px] font-medium text-white shadow-[0_18px_40px_-18px_rgba(15,23,42,0.8)]',
            )}
          >
            {icons[toast.variant]}
            <span className="line-clamp-2">{toast.message}</span>
          </div>
        ) : null}
      </div>
    </ToastContext>
  );
}
