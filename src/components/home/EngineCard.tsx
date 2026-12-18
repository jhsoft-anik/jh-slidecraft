import { ArrowUpRight, LockKeyhole, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { StatusPill } from '@/components/ui/StatusPill';
import { PROVIDERS } from '@/config/providers';
import { ProviderGlyph } from '@/features/byok/ProviderGlyph';
import { useByok } from '@/features/byok/useByok';
import { useI18n } from '@/i18n/useI18n';
import { cn } from '@/lib/cn';

export function EngineCard({
  onOpenSettings,
  onOpenStudio,
}: {
  onOpenSettings: () => void;
  onOpenStudio: () => void;
}) {
  const { t } = useI18n();
  const { activeProvider, meta, models } = useByok();
  const provider = PROVIDERS[activeProvider];
  const saved = meta[activeProvider];
  const verified = Boolean(saved?.verifiedAt);
  const connected = Boolean(saved);
  const statusTone = verified ? 'mint' : saved ? 'amber' : 'neutral';
  const statusLabel = verified
    ? t.home.engine.connected
    : saved
      ? t.home.engine.keyOnDevice
      : t.home.engine.notConnected;

  return (
    <section className="mx-auto w-full max-w-5xl px-5 pt-12 sm:px-6 sm:pt-16">
      <div className="glass relative overflow-hidden rounded-[30px] p-5 sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-28 size-80 rounded-full bg-[radial-gradient(circle,rgba(199,210,254,0.55),transparent_68%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-20 size-72 rounded-full bg-[radial-gradient(circle,rgba(167,243,208,0.35),transparent_68%)]"
        />

        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="eyebrow">01 · {t.home.engine.kicker}</p>
            <h2 className="mt-2 text-[1.7rem] font-semibold leading-[1.12] tracking-[-0.04em] text-ink sm:text-[2rem]">
              {t.home.engine.title}
            </h2>
            <p className="mt-2 max-w-[56ch] text-[14px] leading-relaxed text-muted">
              {t.home.engine.body}
            </p>
          </div>
          <StatusPill
            tone={statusTone}
            icon={
              <span
                className={cn(
                  'size-1.5 rounded-full',
                  verified
                    ? 'bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.14)]'
                    : saved
                      ? 'bg-amber-500 shadow-[0_0_0_3px_rgba(245,158,11,0.14)]'
                      : 'bg-slate-400',
                )}
              />
            }
            className="self-start"
          >
            {statusLabel}
          </StatusPill>
        </div>

        <div className="relative mt-6 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-stretch">
          <div className="glass-soft flex items-center gap-3 rounded-2xl p-3.5 sm:p-4">
            <ProviderGlyph provider={activeProvider} size={46} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate text-[14px] font-bold tracking-[-0.01em] text-ink">{provider.name}</p>
                <span className="rounded-full border border-white/80 bg-white/70 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-muted">
                  {t.providers[activeProvider].tier}
                </span>
              </div>
              {connected ? (
                <>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-muted">{models[activeProvider]}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted">
                    <span>{t.home.engine.keySaved(saved?.last4 ?? '')}</span>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 font-semibold',
                        saved?.verifiedAt ? 'text-emerald-700' : 'text-amber-700',
                      )}
                    >
                      {saved?.verifiedAt ? (
                        <ShieldCheck className="size-3" aria-hidden="true" />
                      ) : null}
                      {saved?.verifiedAt ? t.settings.ai.verified : t.settings.ai.unverified}
                    </span>
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-0.5 text-[12px] font-semibold text-ink-soft">{t.home.engine.noKeyTitle}</p>
                  <p className="mt-0.5 line-clamp-2 text-[11px] text-muted">{t.home.engine.noKeyBody}</p>
                </>
              )}
            </div>
          </div>

          <div className="flex w-full flex-col gap-2 sm:w-auto sm:self-center">
            <Button
              size="md"
              onClick={connected ? onOpenStudio : onOpenSettings}
              trailingIcon={<ArrowUpRight className="size-4" />}
              className="w-full sm:w-auto"
            >
              {connected ? t.home.engine.start : t.home.engine.setup}
            </Button>
            {connected ? (
              <Button variant="ghost" size="sm" onClick={onOpenSettings} className="w-full">
                {t.home.engine.manage}
              </Button>
            ) : null}
          </div>
        </div>

        <div className="relative mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10.5px] font-medium text-muted">
          <span className="inline-flex items-center gap-1.5">
            <LockKeyhole className="size-3" aria-hidden="true" />
            {t.home.engine.privacy}
          </span>
        </div>
      </div>
    </section>
  );
}
