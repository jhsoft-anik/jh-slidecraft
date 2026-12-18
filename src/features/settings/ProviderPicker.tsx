import { PROVIDERS, PROVIDER_IDS, type ProviderId } from '@/config/providers';
import { ProviderGlyph } from '@/features/byok/ProviderGlyph';
import type { ProviderMetaMap } from '@/features/byok/byok-context';
import { useI18n } from '@/i18n/useI18n';
import { cn } from '@/lib/cn';
import { tapHaptic } from '@/lib/haptics';

export function ProviderPicker({
  value,
  onChange,
  meta,
}: {
  value: ProviderId;
  onChange: (provider: ProviderId) => void;
  meta: ProviderMetaMap;
}) {
  const { t } = useI18n();

  return (
    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t.settings.ai.activeLabel}>
      {PROVIDER_IDS.map((provider) => {
        const selected = provider === value;
        const saved = Boolean(meta[provider]);
        return (
          <button
            key={provider}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => {
              if (selected) return;
              tapHaptic();
              onChange(provider);
            }}
            className={cn(
              'relative flex min-h-[86px] flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-2.5 transition-[background-color,border-color,box-shadow,transform] duration-150 active:scale-[0.985]',
              selected
                ? 'border-iris/45 bg-white shadow-[0_1px_0_rgba(255,255,255,0.95)_inset,0_10px_24px_-18px_rgba(79,70,229,0.7)] ring-2 ring-iris/12'
                : 'border-slate-900/8 bg-white/40 hover:border-slate-900/15 hover:bg-white/70',
            )}
          >
            <ProviderGlyph provider={provider} size={34} />
            <span className="text-[11px] font-bold tracking-[-0.01em] text-ink">
              {PROVIDERS[provider].name}
            </span>
            <span
              className={cn(
                'absolute right-2 top-2 size-1.5 rounded-full',
                saved ? 'bg-emerald-500' : 'bg-slate-300',
              )}
              aria-hidden="true"
            />
            <span className="sr-only">
              {saved ? t.settings.ai.savedOn : t.settings.ai.unverified}
            </span>
          </button>
        );
      })}
    </div>
  );
}
