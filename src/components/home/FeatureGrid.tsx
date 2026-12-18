import { LayoutTemplate, ShieldCheck, Smartphone } from 'lucide-react';
import { useI18n } from '@/i18n/useI18n';

const features = [
  {
    key: 'editable',
    icon: LayoutTemplate,
    tint: 'from-emerald-100 via-teal-50 to-white text-emerald-800',
  },
  {
    key: 'private',
    icon: ShieldCheck,
    tint: 'from-indigo-100 via-violet-50 to-white text-indigo-800',
  },
  {
    key: 'pocket',
    icon: Smartphone,
    tint: 'from-rose-100 via-orange-50 to-white text-rose-800',
  },
] as const;

export function FeatureGrid() {
  const { t } = useI18n();

  return (
    <section id="why" className="mx-auto w-full max-w-5xl scroll-mt-24 px-5 pt-14 sm:px-6 sm:pt-20">
      <div className="max-w-2xl">
        <p className="eyebrow">{t.home.features.kicker}</p>
        <h2 className="mt-2 text-[1.85rem] font-semibold leading-[1.1] tracking-[-0.04em] text-ink sm:text-[2.25rem]">
          {t.home.features.title}
        </h2>
      </div>

      <div className="mt-6 grid gap-3 sm:mt-7 sm:grid-cols-3">
        {features.map((feature, index) => {
          const Icon = feature.icon;
          const title =
            feature.key === 'editable'
              ? t.home.features.editableTitle
              : feature.key === 'private'
                ? t.home.features.privateTitle
                : t.home.features.pocketTitle;
          const body =
            feature.key === 'editable'
              ? t.home.features.editableBody
              : feature.key === 'private'
                ? t.home.features.privateBody
                : t.home.features.pocketBody;

          return (
            <article
              key={feature.key}
              className="group relative overflow-hidden rounded-[24px] border border-slate-900/8 bg-white/55 p-5 shadow-[0_1px_0_rgba(255,255,255,0.9)_inset] transition-[background-color,border-color,transform] duration-300 hover:-translate-y-0.5 hover:border-iris/20 hover:bg-white/80"
            >
              <div className="flex items-start justify-between gap-3">
                <span
                  className={`inline-flex size-11 items-center justify-center rounded-2xl border border-white/90 bg-gradient-to-br ${feature.tint} shadow-[0_1px_0_rgba(255,255,255,0.95)_inset]`}
                >
                  <Icon className="size-5" strokeWidth={1.7} aria-hidden="true" />
                </span>
                <span className="text-[10px] font-extrabold tracking-[0.14em] text-slate-400" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
              </div>
              <h3 className="mt-4 text-[16px] font-semibold tracking-[-0.02em] text-ink">{title}</h3>
              <p className="mt-1.5 text-[13.5px] leading-[1.65] text-muted">{body}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
