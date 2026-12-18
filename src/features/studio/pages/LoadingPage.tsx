import { useEffect, useState } from 'react';
import { Check, Circle, Loader2, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type { Dictionary } from '@/i18n/en';
import type { GenerationStep } from '@/lib/ai-generation';

const STEP_ORDER: GenerationStep[] = ['analyze', 'outline', 'content', 'polish', 'export'];

const STEP_LABELS: Record<GenerationStep, keyof Dictionary['studio']['loading']['steps']> = {
  analyze: 'analyze',
  outline: 'outline',
  content: 'content',
  polish: 'shapes',
  export: 'ready',
};

export interface LoadingPageProps {
  t: Dictionary;
  percent: number;
  step: GenerationStep;
  currentText: string;
  error?: string;
  onCancel: () => void;
  onRetry: () => void;
}

export function LoadingPage({
  t, percent, step, currentText, error, onCancel, onRetry,
}: LoadingPageProps) {
  const activeIndex = STEP_ORDER.indexOf(step);

  // Heartbeat: a slow AI pass must never look frozen. The counter ticks from
  // mount so the user (and any bug report) can see the wait is still alive.
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (error) return undefined;
    const started = Date.now();
    setElapsed(0);
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - started) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [error]);
  const elapsedLabel = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`;

  return (
    <main className="flex min-h-[calc(100dvh-8rem)] w-full items-center justify-center px-4 py-8">
      <section
        className="glass w-full max-w-lg rounded-[28px] p-6 text-center sm:p-8"
        role="status"
        aria-live="polite"
      >
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-indigo-50 text-iris">
          {error ? <X className="size-6 text-danger" /> : <Sparkles className="size-6" />}
        </div>
        <h1 className="mt-4 text-[22px] font-semibold tracking-[-0.03em] text-ink">
          {error ? t.studio.loading.failed : t.studio.loading.title}
        </h1>
        <p className="mt-2 text-[13px] leading-relaxed text-muted">
          {error ?? t.studio.loading.subtitle}
        </p>

        <div className="mt-6 space-y-2 text-left">
          {STEP_ORDER.map((item, index) => {
            const complete = error ? false : index < activeIndex || percent >= 100;
            const active = !error && index === activeIndex && percent < 100;
            const label = t.studio.loading.steps[STEP_LABELS[item]];
            return (
              <div
                key={item}
                className={`flex items-center gap-3 rounded-2xl border px-4 py-3 transition-colors ${
                  active
                    ? 'border-iris/40 bg-iris/10'
                    : complete
                      ? 'border-emerald-200 bg-emerald-50/60'
                      : 'border-slate-200 bg-slate-50/60'
                }`}
              >
                <span
                  className={`flex size-7 shrink-0 items-center justify-center rounded-full ${
                    active ? 'bg-iris text-white' : complete ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  {active ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : complete ? (
                    <Check className="size-4" />
                  ) : (
                    <Circle className="size-3" />
                  )}
                </span>
                <span className={`text-[13px] font-semibold ${active || complete ? 'text-ink' : 'text-muted'}`}>
                  {label}
                </span>
                {active ? (
                  <span className="ml-auto text-[11px] font-bold text-iris">{percent}%</span>
                ) : null}
              </div>
            );
          })}
        </div>

        <div className="mt-5 h-2 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-iris transition-[width] duration-500"
            style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
          />
        </div>
        {currentText && !error ? (
          <p className="mt-3 truncate text-[11.5px] text-muted">
            {currentText}
            <span className="ml-1.5 font-mono text-iris/70" aria-label="elapsed time">· {elapsedLabel}</span>
          </p>
        ) : null}

        <div className="mt-6 flex justify-center gap-2">
          {error ? (
            <Button onClick={onRetry}>{t.studio.loading.tryAgain}</Button>
          ) : (
            <Button variant="secondary" leadingIcon={<X className="size-3.5" />} onClick={onCancel}>
              {t.studio.loading.cancel}
            </Button>
          )}
        </div>
      </section>
    </main>
  );
}
