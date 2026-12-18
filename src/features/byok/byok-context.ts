import { createContext } from 'react';
import type { ProviderId } from '@/config/providers';

export interface ProviderMeta {
  last4: string;
  verifiedAt: string | null;
  updatedAt: string;
}

export type ProviderMetaMap = Record<ProviderId, ProviderMeta | null>;
export type ProviderModelMap = Record<ProviderId, string>;

export interface ByokContextValue {
  ready: boolean;
  activeProvider: ProviderId;
  setActiveProvider: (provider: ProviderId) => void;
  meta: ProviderMetaMap;
  models: ProviderModelMap;
  setModel: (provider: ProviderId, model: string) => void;
  saveKey: (provider: ProviderId, key: string, verifiedAt?: string | null) => Promise<ProviderMeta>;
  removeKey: (provider: ProviderId) => Promise<void>;
  getKey: (provider: ProviderId) => Promise<string>;
  markVerified: (provider: ProviderId, verifiedAt: string) => Promise<void>;
}

export const ByokContext = createContext<ByokContextValue | null>(null);
