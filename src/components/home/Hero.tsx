import { ArrowDown, ArrowUpRight, CloudOff, FileCheck2, KeyRound, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { StatusPill } from '@/components/ui/StatusPill';
import { useByok } from '@/features/byok/useByok';
import { useI18n } from '@/i18n/useI18n';
import { DeckPreview } from './DeckPreview';

export function Hero({
  onOpenSettings,
  onOpenStudio,
}: {
  onOpenSettings: () => void;
  onOpenStudio: () => void;
}) {
  const { t } = useI18n();
  const { meta, activeProvider } = useByok();
  const connected = Boolean(meta[activeProvider]);

  return (
    <section className="mx-auto w-full max-w-5xl px-5 pt-9 sm:px-6 sm:pt-14 lg:pt-20">
      <div className="grid items-center gap-8 lg:grid-cols-[1.04fr_0.96fr] lg:gap-12">
        <div>
          <span className="eyebrow">
            <Sparkles className="size-3.5 text-iris" aria-hidden="true" />
            {t.home.eyebrow}
          </span>
          <h1 className="display-title mt-4 text-[clamp(2.65rem,8.6vw,4.4rem)] text-ink sm:mt-5">
            {t.home.titleLead}{' '}
            <span className="hero-accent">{t.home.titleAccent}</span>{' '}
            {t.home.titleTail}
          </h1>
          <p className="mt-4 max-w-[48ch] text-[1.02rem] leading-[1.68] text-ink-soft sm:mt-5 sm:text-[1.08rem]">
            {t.home.subtitle}
          </p>

          <div className="mt-6 flex flex-wrap gap-2 sm:mt-7">
            <StatusPill icon={<FileCheck2 className="size-3.5" />}>{t.home.pills.pptx}</StatusPill>
            <StatusPill icon={<CloudOff className="size-3.5" />}>{t.home.pills.offline}</StatusPill>
            <StatusPill icon={<KeyRound className="size-3.5" />}>{t.home.pills.byok}</StatusPill>
          </div>

          <div className="mt-7 flex flex-col gap-2.5 sm:mt-8 sm:flex-row sm:items-center">
            <Button
              size="lg"
              onClick={connected ? onOpenStudio : onOpenSettings}
              leadingIcon={connected ? <Sparkles className="size-4" /> : <KeyRound className="size-4" />}
              trailingIcon={<ArrowUpRight className="size-4" />}
              className="w-full sm:w-auto"
            >
              {connected ? t.home.engine.start : t.home.engine.connect}
            </Button>
            <a
              href="#why"
              className="inline-flex h-[52px] items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-semibold text-ink-soft transition-colors hover:bg-white/70 hover:text-ink"
            >
              {t.home.features.kicker}
              <ArrowDown className="size-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        <DeckPreview />
      </div>
    </section>
  );
}
