import { useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, PencilLine, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { listTemplates } from '@/config/themes';
import { useI18n } from '@/i18n/useI18n';
import { createTemplateDeck } from '@/lib/template-preview';
import { SlideCanvas } from '../SlideCanvas';

export function TemplatePreviewPage({
  templateId,
  onClose,
  onUseWithAI,
  onEditManually,
}: {
  templateId: string;
  onClose: () => void;
  onUseWithAI: (templateId: string) => void;
  onEditManually: (templateId: string) => void;
}) {
  const { t, lang } = useI18n();
  const templates = useMemo(() => listTemplates(), []);
  const template = useMemo(
    () => templates.find((item) => item.id === templateId),
    [templates, templateId],
  );
  const deck = useMemo(
    () => (template ? createTemplateDeck(template, lang) : null),
    [template, lang],
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const touchStart = useRef<number | null>(null);
  const currentSlide = deck?.slides[activeIndex] ?? null;

  function goTo(index: number) {
    if (!deck) return;
    setActiveIndex(Math.min(Math.max(0, index), deck.slides.length - 1));
  }

  return (
    <div className="flex min-h-dvh flex-col justify-start bg-white">
      <header className="glass-header sticky top-0 z-40" style={{ paddingTop: 'var(--safe-top)' }}>
        <div className="mx-auto flex h-[58px] w-full max-w-6xl items-center gap-2 px-3 sm:h-[64px] sm:px-6">
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.back}
            className="flex size-11 items-center justify-center rounded-2xl text-ink-soft transition-colors hover:bg-white/70 hover:text-ink"
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[1.1rem] font-semibold tracking-[-0.03em] text-ink">
              {template?.name ?? t.home.template.previewTitle}
            </h1>
            {deck ? (
              <p className="truncate text-[11px] text-muted">
                {t.home.template.slideCount
                  .replace('{current}', String(activeIndex + 1))
                  .replace('{total}', String(deck.slides.length))}
              </p>
            ) : null}
          </div>
          {template ? (
            <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-ink-soft">
              {t.studio.controls.templateCategories[template.category]}
            </span>
          ) : null}
        </div>
      </header>

      <div className="mx-auto w-full max-w-6xl flex-1 px-4 pb-10 pt-4 sm:px-6">
        {deck && currentSlide ? (
          <>
            <div
              className="overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
              onTouchStart={(event) => {
                touchStart.current = event.touches[0]?.clientX ?? null;
              }}
              onTouchEnd={(event) => {
                const start = touchStart.current;
                const end = event.changedTouches[0]?.clientX ?? null;
                touchStart.current = null;
                if (start === null || end === null) return;
                if (Math.abs(end - start) < 42) return;
                goTo(activeIndex + (end < start ? 1 : -1));
              }}
            >
              <div className="relative aspect-[16/9] w-full bg-slate-50">
                <SlideCanvas slide={currentSlide} deck={deck} />
                <div className="absolute inset-x-2 bottom-2 flex items-center justify-between sm:inset-x-4 sm:bottom-4">
                  <IconButton
                    label={t.studio.preview.previous}
                    variant="glass"
                    className="size-9 bg-white/95"
                    disabled={activeIndex === 0}
                    onClick={() => goTo(activeIndex - 1)}
                  >
                    <ChevronLeft className="size-4" />
                  </IconButton>
                  <span className="rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold text-ink">
                    {activeIndex + 1} / {deck.slides.length}
                  </span>
                  <IconButton
                    label={t.studio.preview.next}
                    variant="glass"
                    className="size-9 bg-white/95"
                    disabled={activeIndex === deck.slides.length - 1}
                    onClick={() => goTo(activeIndex + 1)}
                  >
                    <ChevronRight className="size-4" />
                  </IconButton>
                </div>
              </div>
            </div>

            <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
              {deck.slides.map((slide, index) => (
                <button
                  key={slide.id}
                  type="button"
                  aria-label={`${t.studio.preview.slide} ${index + 1}`}
                  aria-current={index === activeIndex}
                  onClick={() => goTo(index)}
                  className={[
                    'w-[124px] shrink-0 overflow-hidden rounded-xl border bg-white text-left transition-shadow sm:w-[148px]',
                    index === activeIndex
                      ? 'border-iris shadow-[0_0_0_2px_rgba(79,70,229,0.16)]'
                      : 'border-slate-200 hover:border-slate-300',
                  ].join(' ')}
                >
                  <div className="aspect-[16/9] w-full">
                    <SlideCanvas slide={slide} deck={deck} />
                  </div>
                  <p className="truncate px-2 py-1.5 text-[10px] font-semibold text-ink">
                    {String(index + 1).padStart(2, '0')} · {slide.title}
                  </p>
                </button>
              ))}
            </div>

            <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-iris/25 bg-iris/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-iris">
                  <Sparkles className="size-3" aria-hidden="true" />
                  {template?.name}
                </span>
                <span className="text-[11.5px] leading-relaxed text-muted">
                  {t.home.template.previewSubtitle}
                </span>
              </div>

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <Button
                  size="lg"
                  fullWidth
                  leadingIcon={<Sparkles className="size-4" />}
                  onClick={() => onUseWithAI(templateId)}
                >
                  {t.home.template.useWithAI}
                </Button>
                <Button
                  variant="secondary"
                  size="lg"
                  fullWidth
                  leadingIcon={<PencilLine className="size-4" />}
                  onClick={() => onEditManually(templateId)}
                >
                  {t.home.template.editManually}
                </Button>
              </div>
            </div>
          </>
        ) : (
          <div className="mt-16 text-center">
            <p className="text-[13px] text-muted">{t.home.template.notFound}</p>
            <Button variant="secondary" className="mt-4" onClick={onClose}>
              {t.common.back}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
