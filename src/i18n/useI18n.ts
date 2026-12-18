import { dictionaries } from '@/i18n';
import { localizeDigits } from '@/lib/format';
import { useSettings } from '@/features/settings/useSettings';

export function useI18n() {
  const { language } = useSettings();
  const t = dictionaries[language];
  return {
    t,
    lang: language,
    isBengali: language === 'bn',
    n: (value: string | number) => localizeDigits(value, language),
  };
}
