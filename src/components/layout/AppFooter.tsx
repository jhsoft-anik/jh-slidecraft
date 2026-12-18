import { ArrowUpRight, GitBranch, Info } from 'lucide-react';
import { LogoMark } from '@/components/brand/LogoMark';
import { APP } from '@/config/app';
import { useI18n } from '@/i18n/useI18n';
import { openExternal } from '@/lib/external';

export function AppFooter({ onOpenDeveloper }: { onOpenDeveloper: () => void }) {
  const { t, n } = useI18n();

  return (
    <footer className="mx-auto w-full max-w-5xl px-5 pb-[max(28px,var(--safe-bottom))] pt-14 sm:px-6 sm:pt-20">
      <div className="glass-soft rounded-[26px] px-5 py-5 sm:px-6 sm:py-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <LogoMark size={38} />
            <div>
              <p className="text-[14px] font-semibold tracking-[-0.015em] text-ink">
                {t.home.footer.madeWith}
              </p>
              <p className="mt-0.5 text-[12px] text-muted">{t.home.footer.offlineNote}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenDeveloper}
              className="inline-flex h-11 items-center gap-1.5 rounded-full border border-white/90 bg-white/70 px-3.5 text-[12px] font-semibold text-ink-soft transition-colors hover:bg-white hover:text-ink"
            >
              <Info className="size-3.5" aria-hidden="true" />
              {t.home.footer.developer}
            </button>
            <button
              type="button"
              onClick={() => void openExternal(APP.releasesUrl)}
              className="inline-flex h-11 items-center gap-1.5 rounded-full border border-white/90 bg-white/70 px-3.5 text-[12px] font-semibold text-ink-soft transition-colors hover:bg-white hover:text-ink"
            >
              <GitBranch className="size-3.5" aria-hidden="true" />
              {t.home.footer.releases}
              <ArrowUpRight className="size-3.5 text-muted" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="mt-5 flex flex-col gap-1.5 border-t border-slate-900/5 pt-4 text-[11.5px] text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>{t.home.footer.rights(n(APP.year))}</p>
          <p>
            {t.home.footer.craftedBy}{' '}
            <button
              type="button"
              onClick={onOpenDeveloper}
              className="font-semibold text-ink-soft underline decoration-slate-300 underline-offset-2 hover:text-ink"
            >
              {APP.company}
            </button>
            <span className="mx-1.5 text-slate-300" aria-hidden="true">
              ·
            </span>
            {APP.name} v{APP.version}
          </p>
        </div>
      </div>
    </footer>
  );
}
