import { useI18n } from '@/i18n/useI18n';
import { Wordmark } from '@/components/brand/Wordmark';

export function SplashScreen({ leaving }: { leaving: boolean }) {
  const { t } = useI18n();

  return (
    <div className="splash" data-leaving={leaving} role="status" aria-live="polite">
      <span className="sr-only">{t.splash.loading}</span>
      <div className="relative flex flex-col items-center px-6 text-center">
        <div className="splash-word">
          <Wordmark className="text-[clamp(2.9rem,11.5vw,4.6rem)] text-ink" />
        </div>
        <p className="splash-company mt-4 text-[10px] font-bold uppercase tracking-[0.34em] text-muted">
          JH Soft Corporation
        </p>
      </div>
    </div>
  );
}
