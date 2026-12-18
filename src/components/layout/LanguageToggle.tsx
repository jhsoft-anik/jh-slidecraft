import { useI18n } from '@/i18n/useI18n';
import { useSettings } from '@/features/settings/useSettings';
import { cn } from '@/lib/cn';
import { tapHaptic } from '@/lib/haptics';

export function LanguageToggle({ className }: { className?: string }) {
  const { language, setLanguage } = useSettings();
  const { t } = useI18n();

  function choose(next: 'en' | 'bn') {
    if (next === language) return;
    tapHaptic();
    setLanguage(next);
  }

  return (
    <div
      className={cn(
        'relative inline-flex h-11 items-center rounded-full border border-slate-200 bg-slate-50 p-0.5 shadow-[0_1px_2px_rgba(15,23,42,0.05)]',
        className,
      )}
      role="group"
      aria-label={t.header.language}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-0.5 left-0.5 w-[calc(50%-2px)] rounded-full border border-white/95 bg-white shadow-[0_4px_12px_-6px_rgba(15,23,42,0.35)] transition-transform duration-300 ease-out-expo"
        style={{ transform: language === 'bn' ? 'translateX(100%)' : 'translateX(0)' }}
      />
      <button
        type="button"
        aria-pressed={language === 'en'}
        aria-label={t.settings.language.english}
        onClick={() => choose('en')}
        className={cn(
          'relative z-10 h-10 min-w-[44px] rounded-full px-2.5 text-[11px] font-extrabold tracking-[0.04em] transition-colors',
          language === 'en' ? 'text-ink' : 'text-muted hover:text-ink-soft',
        )}
      >
        EN
      </button>
      <button
        type="button"
        aria-pressed={language === 'bn'}
        aria-label={t.settings.language.bengali}
        onClick={() => choose('bn')}
        className={cn(
          'relative z-10 h-10 min-w-[44px] rounded-full px-2.5 text-[12px] font-bold transition-colors',
          language === 'bn' ? 'text-ink' : 'text-muted hover:text-ink-soft',
        )}
      >
        বাং
      </button>
    </div>
  );
}
