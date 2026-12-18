import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  isDeckLanguageId,
  type DeckLanguageId,
  type InterfaceLanguage,
} from '@/config/languages';
import { getStored, setStored } from '@/lib/storage';
import { STORAGE_KEYS } from '@/lib/storageKeys';
import { SettingsContext } from './settings-context';

function detectLanguage(): InterfaceLanguage {
  if (typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('bn')) {
    return 'bn';
  }
  return 'en';
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [language, setLanguageState] = useState<InterfaceLanguage>('en');
  const [deckLanguage, setDeckLanguageState] = useState<DeckLanguageId>('en');
  const [customDeckLanguage, setCustomDeckLanguageState] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      const [storedLanguage, storedDeckLanguage, storedCustom] = await Promise.all([
        getStored(STORAGE_KEYS.interfaceLanguage),
        getStored(STORAGE_KEYS.deckLanguage),
        getStored(STORAGE_KEYS.customDeckLanguage),
      ]);
      if (cancelled) return;

      const nextLanguage: InterfaceLanguage =
        storedLanguage === 'bn' || storedLanguage === 'en' ? storedLanguage : detectLanguage();
      const nextDeckLanguage: DeckLanguageId =
        storedDeckLanguage && isDeckLanguageId(storedDeckLanguage)
          ? storedDeckLanguage
          : nextLanguage === 'bn'
            ? 'bn'
            : 'en';

      setLanguageState(nextLanguage);
      setDeckLanguageState(nextDeckLanguage);
      setCustomDeckLanguageState(storedCustom ?? '');
      setReady(true);
    }

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dataset.lang = language;
  }, [language]);

  const setLanguage = useCallback((next: InterfaceLanguage) => {
    setLanguageState(next);
    void setStored(STORAGE_KEYS.interfaceLanguage, next).catch(() => undefined);
  }, []);

  const setDeckLanguage = useCallback((next: DeckLanguageId) => {
    setDeckLanguageState(next);
    void setStored(STORAGE_KEYS.deckLanguage, next).catch(() => undefined);
  }, []);

  const setCustomDeckLanguage = useCallback((next: string) => {
    setCustomDeckLanguageState(next);
    void setStored(STORAGE_KEYS.customDeckLanguage, next).catch(() => undefined);
  }, []);

  const value = useMemo(
    () => ({
      ready,
      language,
      setLanguage,
      deckLanguage,
      setDeckLanguage,
      customDeckLanguage,
      setCustomDeckLanguage,
    }),
    [
      ready,
      language,
      setLanguage,
      deckLanguage,
      setDeckLanguage,
      customDeckLanguage,
      setCustomDeckLanguage,
    ],
  );

  return <SettingsContext value={value}>{children}</SettingsContext>;
}
