import { BadgeCheck, StickyNote } from 'lucide-react';
import { useI18n } from '@/i18n/useI18n';

const pyramidBars = [
  { width: '100%', color: 'linear-gradient(90deg,#A7F3D0,#6EE7B7)' },
  { width: '82%', color: 'linear-gradient(90deg,#BAE6FD,#7DD3FC)' },
  { width: '64%', color: 'linear-gradient(90deg,#C7D2FE,#A5B4FC)' },
  { width: '46%', color: 'linear-gradient(90deg,#FBCFE8,#F9A8D4)' },
];

const chartBars = [
  { height: '34%', color: '#A7F3D0' },
  { height: '58%', color: '#C7D2FE' },
  { height: '84%', color: '#FBCFE8' },
];

export function DeckPreview() {
  const { t } = useI18n();

  return (
    <div className="deck-stage mx-auto w-full max-w-[500px] px-3 pb-8 pt-9 sm:px-6" aria-hidden="true">
      <div className="deck-float relative">
        <div className="relative aspect-[16/9]">
          <div className="deck-card deck-back-2" />
          <div className="deck-card deck-back-1" />
          <div className="deck-front absolute inset-0 flex flex-col p-4 sm:p-5">
            <div className="relative z-10 flex items-center justify-between text-[7.5px] font-bold uppercase tracking-[0.2em] text-slate-500 sm:text-[8.5px]">
              <span>{t.home.preview.brand}</span>
              <span>{t.home.preview.slideNumber}</span>
            </div>

            <div className="relative z-10 mt-2 grid min-h-0 flex-1 grid-cols-[1.28fr_0.72fr] gap-3 sm:mt-3">
              <div className="min-w-0">
                <p className="text-[7px] font-extrabold uppercase tracking-[0.16em] text-iris sm:text-[8px]">
                  {t.home.preview.eyebrow}
                </p>
                <p className="mt-1 line-clamp-2 font-display text-[clamp(1.02rem,4.4vw,1.65rem)] leading-[1.02] tracking-[-0.02em] text-ink">
                  {t.home.preview.slideTitle}
                </p>
                <div className="mt-2.5 space-y-1 sm:mt-3 sm:space-y-1.5">
                  {[t.home.preview.bullet1, t.home.preview.bullet2, t.home.preview.bullet3].map(
                    (bullet) => (
                      <p key={bullet} className="flex items-center gap-1.5 text-[8px] text-ink-soft sm:text-[9.5px]">
                        <span className="size-1 shrink-0 rounded-full bg-emerald-400" />
                        <span className="truncate">{bullet}</span>
                      </p>
                    ),
                  )}
                </div>
              </div>

              <div className="flex min-w-0 flex-col justify-center gap-2.5">
                <div className="flex flex-col items-center gap-[3px]">
                  {pyramidBars.map((bar, index) => (
                    <span
                      key={index}
                      className="block h-[5px] rounded-[2px]"
                      style={{ width: bar.width, background: bar.color }}
                    />
                  ))}
                </div>
                <div className="flex h-6 items-end justify-center gap-1">
                  {chartBars.map((bar, index) => (
                    <span
                      key={index}
                      className="block w-2 rounded-t-[2px] sm:w-2.5"
                      style={{ height: bar.height, background: bar.color }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="relative z-10 mt-2 flex items-center justify-between gap-2 border-t border-slate-900/8 pt-2 text-[7.5px] font-medium text-slate-500 sm:text-[8.5px]">
              <span className="inline-flex items-center gap-1">
                <StickyNote className="size-2.5" />
                {t.home.preview.notes}
              </span>
              <span>{t.home.preview.shapes}</span>
            </div>
          </div>
        </div>

        <span className="deck-chip -top-3 right-1 sm:right-5">
          <BadgeCheck className="size-3.5 text-emerald-600" />
          {t.home.preview.editable}
        </span>
        <span className="deck-chip -bottom-3 left-1 sm:left-5">
          <StickyNote className="size-3.5 text-indigo-500" />
          {t.home.preview.notesChip}
        </span>
      </div>
    </div>
  );
}
