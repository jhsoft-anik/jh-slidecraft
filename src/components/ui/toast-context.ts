import { createContext } from 'react';

export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastApi {
  show: (message: string, variant?: ToastVariant) => void;
}

export const ToastContext = createContext<ToastApi | null>(null);
