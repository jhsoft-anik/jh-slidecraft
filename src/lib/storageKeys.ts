import type { ProviderId } from '@/config/providers';

export const STORAGE_KEYS = {
  interfaceLanguage: 'jh.ui.language',
  deckLanguage: 'jh.deck.language',
  customDeckLanguage: 'jh.deck.customLanguage',
  activeProvider: 'jh.byok.activeProvider',
  providerModel: (provider: ProviderId) => `jh.byok.model.${provider}`,
  providerMeta: (provider: ProviderId) => `jh.byok.meta.${provider}`,
  providerSecret: (provider: ProviderId) => `jh.byok.secret.${provider}`,
  remoteTemplates: 'jh.templates.remote.v1',
  lastTheme: 'jh.studio.theme',
} as const;

export const WEB_VAULT_KEY = 'jh.vault.webKey.v1';
