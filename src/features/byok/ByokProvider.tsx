import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  isProviderId,
  PROVIDERS,
  PROVIDER_IDS,
  type ProviderId,
} from '@/config/providers';
import { getStored, getStoredJson, removeStored, setStored, setStoredJson } from '@/lib/storage';
import { STORAGE_KEYS } from '@/lib/storageKeys';
import { decryptSecret, encryptSecret } from '@/lib/vault';
import {
  ByokContext,
  type ProviderMeta,
  type ProviderMetaMap,
  type ProviderModelMap,
} from './byok-context';

function emptyMetaMap(): ProviderMetaMap {
  return { gemini: null, openrouter: null, deepseek: null };
}

function defaultModels(): ProviderModelMap {
  return {
    gemini: PROVIDERS.gemini.defaultModel,
    openrouter: PROVIDERS.openrouter.defaultModel,
    deepseek: PROVIDERS.deepseek.defaultModel,
  };
}

export function ByokProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [activeProvider, setActiveProviderState] = useState<ProviderId>('gemini');
  const [meta, setMeta] = useState<ProviderMetaMap>(emptyMetaMap);
  const [models, setModels] = useState<ProviderModelMap>(defaultModels);

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      const [storedActive, storedModels, storedMetas, storedSecrets] = await Promise.all([
        getStored(STORAGE_KEYS.activeProvider),
        Promise.all(PROVIDER_IDS.map((provider) => getStored(STORAGE_KEYS.providerModel(provider)))),
        Promise.all(
          PROVIDER_IDS.map((provider) =>
            getStoredJson<ProviderMeta>(STORAGE_KEYS.providerMeta(provider)),
          ),
        ),
        Promise.all(
          PROVIDER_IDS.map((provider) => getStored(STORAGE_KEYS.providerSecret(provider))),
        ),
      ]);
      if (cancelled) return;

      const nextModels = defaultModels();
      const nextMeta = emptyMetaMap();

      PROVIDER_IDS.forEach((provider, index) => {
        const model = storedModels[index];
        if (model && model.trim()) {
          const trimmed = model.trim();
          // The Gemini 2.5 ids are routed away from themselves since
          // 2026-12-01 (2.5-flash now serves the lite model), so a stored
          // 2.5 choice silently degrades — migrate it to the current default.
          const stale = provider === 'gemini' && /^gemini-2\./.test(trimmed);
          nextModels[provider] = stale ? PROVIDERS[provider].defaultModel : trimmed;
          if (stale) {
            void setStored(STORAGE_KEYS.providerModel(provider), PROVIDERS[provider].defaultModel);
          }
        }

        const savedMeta = storedMetas[index];
        const savedSecret = storedSecrets[index];
        if (savedMeta && savedSecret) {
          nextMeta[provider] = savedMeta;
        } else if (savedMeta && !savedSecret) {
          void removeStored(STORAGE_KEYS.providerMeta(provider));
        } else if (!savedMeta && savedSecret) {
          void removeStored(STORAGE_KEYS.providerSecret(provider));
        }
      });

      setActiveProviderState(storedActive && isProviderId(storedActive) ? storedActive : 'gemini');
      setModels(nextModels);
      setMeta(nextMeta);
      setReady(true);
    }

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  const setActiveProvider = useCallback((provider: ProviderId) => {
    setActiveProviderState(provider);
    void setStored(STORAGE_KEYS.activeProvider, provider).catch(() => undefined);
  }, []);

  const setModel = useCallback((provider: ProviderId, model: string) => {
    const trimmed = model.trim();
    if (!trimmed) return;
    setModels((current) => ({ ...current, [provider]: trimmed }));
    void setStored(STORAGE_KEYS.providerModel(provider), trimmed).catch(() => undefined);
  }, []);

  const saveKey = useCallback(
    async (provider: ProviderId, key: string, verifiedAt: string | null = null) => {
      const trimmed = key.trim();
      if (!trimmed) throw new Error('An API key is required.');
      const ciphertext = await encryptSecret(trimmed);
      const nextMeta: ProviderMeta = {
        last4: trimmed.slice(-4),
        verifiedAt,
        updatedAt: new Date().toISOString(),
      };
      await setStored(STORAGE_KEYS.providerSecret(provider), ciphertext);
      await setStoredJson(STORAGE_KEYS.providerMeta(provider), nextMeta);
      setMeta((current) => ({ ...current, [provider]: nextMeta }));
      return nextMeta;
    },
    [],
  );

  const removeKey = useCallback(async (provider: ProviderId) => {
    await Promise.all([
      removeStored(STORAGE_KEYS.providerSecret(provider)),
      removeStored(STORAGE_KEYS.providerMeta(provider)),
    ]);
    setMeta((current) => ({ ...current, [provider]: null }));
  }, []);

  const getKey = useCallback(async (provider: ProviderId) => {
    const ciphertext = await getStored(STORAGE_KEYS.providerSecret(provider));
    if (!ciphertext) throw new Error('No key is saved for this provider.');
    return decryptSecret(ciphertext);
  }, []);

  const markVerified = useCallback(
    async (provider: ProviderId, verifiedAt: string) => {
      const existing = meta[provider];
      if (!existing) return;
      const nextMeta: ProviderMeta = {
        ...existing,
        verifiedAt,
        updatedAt: new Date().toISOString(),
      };
      setMeta((current) => ({ ...current, [provider]: nextMeta }));
      await setStoredJson(STORAGE_KEYS.providerMeta(provider), nextMeta);
    },
    [meta],
  );

  const value = useMemo(
    () => ({
      ready,
      activeProvider,
      setActiveProvider,
      meta,
      models,
      setModel,
      saveKey,
      removeKey,
      getKey,
      markVerified,
    }),
    [
      ready,
      activeProvider,
      setActiveProvider,
      meta,
      models,
      setModel,
      saveKey,
      removeKey,
      getKey,
      markVerified,
    ],
  );

  return <ByokContext value={value}>{children}</ByokContext>;
}
