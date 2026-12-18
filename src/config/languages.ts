export type InterfaceLanguage = 'en' | 'bn';

export type DeckLanguageId = 'en' | 'bn' | 'bilingual' | 'ar' | 'custom';

export interface DeckLanguageOption {
  id: DeckLanguageId;
  labelKey: DeckLanguageId;
  rtl?: boolean;
}

export const DECK_LANGUAGES: DeckLanguageOption[] = [
  { id: 'en', labelKey: 'en' },
  { id: 'bn', labelKey: 'bn' },
  { id: 'bilingual', labelKey: 'bilingual' },
  { id: 'ar', labelKey: 'ar', rtl: true },
  { id: 'custom', labelKey: 'custom' },
];

export const OUTPUT_LANGUAGE_NAMES: Record<Exclude<DeckLanguageId, 'custom'>, string> = {
  en: 'English',
  bn: 'Bengali',
  bilingual: 'Bengali + English',
  ar: 'Arabic',
};

export function isDeckLanguageId(value: string): value is DeckLanguageId {
  return DECK_LANGUAGES.some((option) => option.id === value);
}
