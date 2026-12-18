import { use } from 'react';
import { ByokContext } from './byok-context';

export function useByok() {
  const context = use(ByokContext);
  if (!context) {
    throw new Error('useByok must be used inside ByokProvider.');
  }
  return context;
}
