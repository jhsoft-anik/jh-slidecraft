import { Trash2 } from 'lucide-react';

export type DeckOutlineSlideType = 'title' | 'section' | 'content' | 'conclusion';

export interface DeckOutlineSlide {
  id: number;
  title: string;
  type: DeckOutlineSlideType;
  bulletCount?: number;
}

export function DeckOutline({ slides, onReorder, onDelete }: {
  slides: DeckOutlineSlide[];
  onReorder?: (fromIndex: number, toIndex: number) => void;
  onDelete?: (slideId: number) => void;
}) {
  return (
    <section className="mx-auto w-full max-w-5xl px-5 pt-14 sm:px-6 sm:pt-20">
      <div className="max-w-2xl">
        <p className="eyebrow">Feature kicker</p>
        <h2 className="mt-2 text-[1.85rem] font-semibold leading-[1.1] tracking-[-0.04em] text-ink sm:text-[2.25rem]">
          Deck Outline
        </h2>
      </div>

      <div className="mt-6 space-y-2">
        {slides.map((slide) => (
          <article
            key={slide.id}
            className="group relative overflow-hidden rounded-[24px] border border-slate-900/8 bg-white/55 p-5 shadow-[0_1px_0_rgba(255,255,255,0.9)_inset] transition-[background-color,border-color,transform] duration-300 hover:-translate-y-0.5 hover:border-iris/20 hover:bg-white/80"
          >
            <div className="flex items-start justify-between gap-3">
              <span
                className={`inline-flex size-11 items-center justify-center rounded-2xl border border-white/90 bg-gradient-to-br from-emerald-100 via-teal-50 to-white text-emerald-800`}
              >
                <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} aria-hidden="true">
                  <path d="M12 2v2l2 8h4l2-8h6l2-8h6l2-4h-6l-2-4h-4l2 8h2v-2c0-3.3-2.7-6-6-6s-6 2.7-6 6v2H6v-2c0-3.3 2.7-6 6-6s6 2.7 6 6v2h2z"/>
                  <path d="M18 13v3a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V8h6v5h2v-5h6z"/>
                </svg>
              </span>
              <div>
                <p className="text-[10px] font-extrabold tracking-[0.14em] text-slate-400" aria-hidden="true">
                  {String(slide.id).padStart(2, '0')}
                </p>
                <h3 className="mt-2 text-[14px] font-semibold tracking-[-0.02em] text-ink">{slide.title}</h3>
              </div>
              {onDelete ? (
                <button
                  onClick={() => onDelete(slide.id)}
                  className="p-1 rounded-md hover:bg-white/80 transition-colors"
                  aria-label="Delete slide"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </button>
              ) : null}
              {onReorder ? (
                <div className="size-3 hover:text-iris cursor-move" aria-label="Reorder slide">
                  <svg className="inline" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
                    <path d="M18 6L6 18M6 6l12 12"/>
                  </svg>
                </div>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}