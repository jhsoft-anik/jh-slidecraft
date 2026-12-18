import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';

type BackHandler = () => boolean | void;

interface Registration {
  id: number;
  priority: number;
  handler: BackHandler;
}

interface BackNavigationValue {
  register: (priority: number, handler: BackHandler) => () => void;
}

const BackNavigationContext = createContext<BackNavigationValue | null>(null);

let nextRegistrationId = 1;

/**
 * Single Android back-button listener for the whole app. Higher priority
 * handlers run first, so overlays (slideshow, modals, editor) can consume the
 * event before the page behind them navigates away.
 */
export function BackNavigationProvider({ children }: { children: ReactNode }) {
  const registrations = useRef<Registration[]>([]);

  const register = useCallback((priority: number, handler: BackHandler) => {
    const id = nextRegistrationId++;
    registrations.current.push({ id, priority, handler });
    return () => {
      registrations.current = registrations.current.filter((item) => item.id !== id);
    };
  }, []);

  useEffect(() => {
    const handleBack = () => {
      const ordered = [...registrations.current].sort((a, b) => b.priority - a.priority);
      for (const registration of ordered) {
        if (registration.handler() === true) return;
      }
    };

    let removeListener: (() => void) | undefined;
    let disposed = false;

    if (Capacitor.isNativePlatform()) {
      void CapacitorApp.addListener('backButton', handleBack).then((handle) => {
        if (disposed) handle.remove();
        else removeListener = () => handle.remove();
      });
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') handleBack();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      disposed = true;
      removeListener?.();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const value = useMemo(() => ({ register }), [register]);
  return <BackNavigationContext.Provider value={value}>{children}</BackNavigationContext.Provider>;
}

/** Registers a back handler while `enabled` is true. Return true from the handler to consume the event. */
export function useBackHandler(priority: number, handler: BackHandler, enabled = true): void {
  const context = useContext(BackNavigationContext);
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!context || !enabled) return;
    return context.register(priority, () => handlerRef.current());
  }, [context, priority, enabled]);
}
