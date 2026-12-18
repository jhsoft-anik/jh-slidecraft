import { createContext } from 'react';
import type { DeckLanguageId, InterfaceLanguage } from '@/config/languages';

export type SettingsTab = 'ai' | 'language' | 'about';

export interface SettingsContextValue {
  ready: boolean;
  language: InterfaceLanguage;
  setLanguage: (language: InterfaceLanguage) => void;
  deckLanguage: DeckLanguageId;
  setDeckLanguage: (language: DeckLanguageId) => void;
  customDeckLanguage: string;
  setCustomDeckLanguage: (name: string) => void;
}

export const SettingsContext = createContext<SettingsContextValue | null>(null);
