import { useI18n } from '@/i18n/useI18n';
import { Sparkles, PlusSquare, LayoutTemplate, Orbit } from 'lucide-react';

export function HomeHub({
  onCreateAI,
  onCreateManual,
  onUseTemplate,
  onCreateWeb3d,
}: {
  onCreateAI: () => void;
  onCreateManual: () => void;
  onUseTemplate: () => void;
  onCreateWeb3d: () => void;
}) {
  const { t } = useI18n();

  return (
    <main className="pt-6 sm:pt-9">
      <div className="mx-auto w-full max-w-6xl px-4 pb-8">
        <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Card 1: Create with AI */}
          <button
            type="button"
            onClick={onCreateAI}
            className="group flex flex-col items-start gap-3 rounded-2xl bg-ink p-6 text-left shadow-[0_14px_34px_-18px_rgba(15,23,42,0.85)] transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.985]"
            aria-label={t.home.hub.createAI}
          >
            <span className="flex size-11 items-center justify-center rounded-xl bg-white/15 text-white">
              <Sparkles className="size-5" aria-hidden="true" />
            </span>
            <span className="text-[17px] font-semibold text-white">{t.home.hub.createAI}</span>
            <span className="text-[12px] leading-relaxed text-white/70">
              {t.home.hub.createAIDesc}
            </span>
          </button>

          {/* Card 2: Create Manually */}
          <button
            type="button"
            onClick={onCreateManual}
            className="group flex flex-col items-start gap-3 rounded-2xl border border-slate-200/80 bg-white/55 p-6 text-left shadow-[0_1px_0_rgba(255,255,255,0.9)_inset] transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.985]"
            aria-label={t.home.hub.createManual}
          >
            <span className="flex size-11 items-center justify-center rounded-xl border border-slate-200/80 bg-white/70 text-ink-soft">
              <PlusSquare className="size-5" aria-hidden="true" />
            </span>
            <span className="text-[17px] font-semibold text-ink">{t.home.hub.createManual}</span>
            <span className="text-[12px] leading-relaxed text-muted">
              {t.home.hub.createManualDesc}
            </span>
          </button>

          {/* Card 3: Use a Template */}
          <button
            type="button"
            onClick={onUseTemplate}
            className="group flex flex-col items-start gap-3 rounded-2xl border border-slate-200/80 bg-white/55 p-6 text-left shadow-[0_1px_0_rgba(255,255,255,0.9)_inset] transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.985]"
            aria-label={t.home.hub.useTemplate}
          >
            <span className="flex size-11 items-center justify-center rounded-xl border border-slate-200/80 bg-white/70 text-ink-soft">
              <LayoutTemplate className="size-5" aria-hidden="true" />
            </span>
            <span className="text-[17px] font-semibold text-ink">{t.home.hub.useTemplate}</span>
            <span className="text-[12px] leading-relaxed text-muted">
              {t.home.hub.useTemplateDesc}
            </span>
          </button>

          {/* Card 4: Create 3D Web Slide */}
          <button
            type="button"
            onClick={onCreateWeb3d}
            className="group flex flex-col items-start gap-3 rounded-2xl bg-gradient-to-br from-blue-800 to-emerald-700 p-6 text-left shadow-[0_14px_34px_-18px_rgba(30,64,175,0.8)] transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.985]"
            aria-label={t.home.hub.create3d}
          >
            <span className="flex size-11 items-center justify-center rounded-xl bg-white/15 text-white">
              <Orbit className="size-5" aria-hidden="true" />
            </span>
            <span className="text-[17px] font-semibold text-white">{t.home.hub.create3d}</span>
            <span className="text-[12px] leading-relaxed text-white/75">
              {t.home.hub.create3dDesc}
            </span>
          </button>
        </section>
      </div>
    </main>
  );
}