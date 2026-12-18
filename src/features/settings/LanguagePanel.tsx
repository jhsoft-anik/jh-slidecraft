import { Check, Languages, Sparkles } from 'lucide-react';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/useToast';
import { DECK_LANGUAGES, type DeckLanguageId } from '@/config/languages';
import { useSettings } from '@/features/settings/useSettings';
import { useI18n } from '@/i18n/useI18n';
import { cn } from '@/lib/cn';
import { tapHaptic } from '@/lib/haptics';

const interfaceOptions = [
  { id: 'en', native: 'English', english: 'English' },
  { id: 'bn', native: 'বাংলা', english: 'Bengali' },
] as const;

export function LanguagePanel() {
  const { t } = useI18n();
  const toast = useToast();
  const {
    language,
    setLanguage,
    deckLanguage,
    setDeckLanguage,
    customDeckLanguage,
    setCustomDeckLanguage,
  } = useSettings();

  function chooseDeckLanguage(next: DeckLanguageId) {
    if (next === deckLanguage) return;
    tapHaptic();
    setDeckLanguage(next);
    toast.show(t.settings.language.saved, 'success');
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-ink">{t.settings.language.title}</h3>
        <p className="mt-1 text-[13px] leading-relaxed text-muted">{t.settings.language.body}</p>
      </div>

      <section>
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
          {t.settings.language.interfaceLabel}
        </p>
        <div className="grid grid-cols-2 gap-2">
          {interfaceOptions.map((option) => {
            const selected = language === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  if (selected) return;
                  tapHaptic();
                  setLanguage(option.id);
                }}
                className={cn(
                  'relative rounded-2xl border p-3.5 text-left transition-[background-color,border-color,box-shadow,transform] duration-150 active:scale-[0.99]',
                  selected
                    ? 'border-iris/45 bg-white shadow-[0_10px_24px_-20px_rgba(79,70,229,0.8)] ring-2 ring-iris/12'
                    : 'border-slate-900/8 bg-white/45 hover:bg-white/75',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      'flex size-8 items-center justify-center rounded-xl text-[15px] font-bold',
                      option.id === 'bn' ? 'bg-rose-50 text-rose-800' : 'bg-indigo-50 text-indigo-800',
                    )}
                    aria-hidden="true"
                  >
                    {option.id === 'bn' ? 'অ' : 'A'}
                  </span>
                  {selected ? (
                    <span className="flex size-5 items-center justify-center rounded-full bg-iris text-white">
                      <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                    </span>
                  ) : null}
                </div>
                <p className="mt-2.5 text-[14px] font-bold text-ink">{option.native}</p>
                <p className="text-[11px] text-muted">{option.english}</p>
                <p
                  className={cn(
                    'mt-2 truncate text-[11px] text-ink-soft',
                    option.id === 'bn' && 'font-bengali',
                  )}
                >
                  {option.id === 'bn' ? t.settings.language.bengaliSample : t.settings.language.englishSample}
                </p>
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-[12px] text-muted">{t.settings.language.interfaceHelper}</p>
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
            {t.settings.language.deckLabel}
          </p>
          <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
            {t.settings.language.deckNote}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2" role="group" aria-label={t.settings.language.deckLabel}>
          {DECK_LANGUAGES.map((option) => {
            const selected = deckLanguage === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={selected}
                onClick={() => chooseDeckLanguage(option.id)}
                className={cn(
                  'flex min-h-12 items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-[12.5px] font-semibold transition-[background-color,border-color] duration-150',
                  option.id === 'bilingual' && 'col-span-2',
                  selected
                    ? 'border-iris/40 bg-white text-ink ring-2 ring-iris/10'
                    : 'border-slate-900/8 bg-white/45 text-ink-soft hover:bg-white/75',
                )}
              >
                <span>{t.settings.language.deckOptions[option.id]}</span>
                {selected ? <Check className="size-3.5 shrink-0 text-iris" strokeWidth={3} aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-[12px] leading-relaxed text-muted">{t.settings.language.deckHelper}</p>
        {deckLanguage === 'custom' ? (
          <div className="mt-3">
            <TextField
              label={t.settings.language.customLabel}
              value={customDeckLanguage}
              onChange={(event) => setCustomDeckLanguage(event.target.value)}
              placeholder={t.settings.language.customPlaceholder}
              autoComplete="off"
              maxLength={48}
              leadingIcon={<Sparkles className="size-4" />}
            />
          </div>
        ) : null}
      </section>

      <div className="flex items-start gap-2.5 rounded-2xl border border-slate-900/8 bg-white/50 p-3.5">
        <Languages className="mt-0.5 size-4 shrink-0 text-iris" aria-hidden="true" />
        <div className="space-y-1 text-[12px] leading-relaxed text-muted">
          <p>{t.settings.language.bilingualNote}</p>
          <p>{t.settings.language.rtlNote}</p>
        </div>
      </div>
    </div>
  );
}
