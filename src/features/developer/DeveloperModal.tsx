import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Copy,
  GitBranch,
  Heart,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import { LogoMark } from '@/components/brand/LogoMark';
import { Wordmark } from '@/components/brand/Wordmark';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/useToast';
import { APP } from '@/config/app';
import { useI18n } from '@/i18n/useI18n';
import { copyText } from '@/lib/clipboard';
import { openExternal } from '@/lib/external';
import { useDiagnostics } from '@/features/settings/useDiagnostics';

export function DeveloperModal({
  open,
  onClose,
  onBackToSettings,
}: {
  open: boolean;
  onClose: () => void;
  onBackToSettings?: () => void;
}) {
  const { t, n } = useI18n();
  const toast = useToast();
  const collectDiagnostics = useDiagnostics();

  async function handleCopy() {
    const report = await collectDiagnostics();
    const copied = await copyText(report);
    toast.show(copied ? t.developer.copied : t.common.copyFailed, copied ? 'success' : 'error');
  }

  const buildRows = [
    { label: t.developer.version, value: `v${APP.version}` },
    { label: t.settings.about.channel, value: t.settings.about.channelValue },
    { label: t.developer.build, value: t.developer.buildValue },
    { label: t.developer.engine, value: t.developer.engineValue },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t.developer.title}
      description={t.developer.subtitle}
      icon={<Heart className="size-5" />}
      size="md"
      footer={
        <div className="flex flex-col gap-2">
          {onBackToSettings ? (
            <Button
              variant="secondary"
              fullWidth
              onClick={onBackToSettings}
              leadingIcon={<ArrowLeft className="size-4" />}
            >
              {t.developer.backToSettings}
            </Button>
          ) : (
            <Button fullWidth onClick={onClose}>
              {t.developer.close}
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-5">
        <div className="relative overflow-hidden rounded-[24px] border border-white/90 bg-[radial-gradient(80%_90%_at_20%_0%,rgba(167,243,208,0.35),transparent_60%),radial-gradient(70%_80%_at_100%_10%,rgba(199,210,254,0.45),transparent_60%),linear-gradient(160deg,rgba(255,255,255,0.9),rgba(255,255,255,0.55))] p-5 text-center shadow-[0_1px_0_rgba(255,255,255,0.95)_inset]">
          <LogoMark size={64} className="mx-auto drop-shadow-[0_12px_20px_rgba(99,102,241,0.16)]" />
          <Wordmark className="mt-3 text-[clamp(1.6rem,7vw,2.1rem)] text-ink" />
          <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.28em] text-muted">
            JH Soft Corporation
          </p>
          <p className="mt-2 text-[13px] font-medium text-ink-soft">{t.developer.tagline}</p>
          <div className="mt-3 flex items-center justify-center gap-1.5">
            <span className="rounded-full border border-white/90 bg-white/80 px-2.5 py-1 text-[10px] font-bold text-ink-soft">
              v{APP.version}
            </span>
            <span className="rounded-full border border-white/90 bg-white/80 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
              {APP.buildChannel}
            </span>
          </div>
        </div>

        <p className="text-[13px] leading-relaxed text-ink-soft">{t.developer.intro}</p>

        <div className="rounded-2xl border border-slate-900/8 bg-white/50 p-4">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl border border-white/90 bg-white/80 text-ink-soft">
              <Building2 className="size-[18px]" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
                {t.developer.companyLabel}
              </p>
              <p className="mt-0.5 text-[15px] font-bold tracking-[-0.02em] text-ink">{APP.company}</p>
              <p className="mt-1 text-[12px] leading-relaxed text-muted">{t.developer.companyBody}</p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void openExternal(APP.releasesUrl)}
              className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-white/90 bg-white/75 px-2 text-[11.5px] font-semibold text-ink-soft transition-colors hover:bg-white hover:text-ink"
            >
              <GitBranch className="size-3.5" aria-hidden="true" />
              {t.developer.releases}
              <ArrowUpRight className="size-3 text-muted" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => void openExternal(APP.issuesUrl)}
              className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-white/90 bg-white/75 px-2 text-[11.5px] font-semibold text-ink-soft transition-colors hover:bg-white hover:text-ink"
            >
              <MessageCircle className="size-3.5" aria-hidden="true" />
              {t.developer.issues}
            </button>
          </div>
        </div>

        <dl className="divide-y divide-slate-900/5 overflow-hidden rounded-2xl border border-slate-900/8 bg-white/40">
          {buildRows.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <dt className="text-[11.5px] font-medium text-muted">{row.label}</dt>
              <dd className="text-right text-[11.5px] font-semibold text-ink-soft">{row.value}</dd>
            </div>
          ))}
        </dl>

        <div className="rounded-2xl border border-emerald-200/60 bg-emerald-50/45 p-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-emerald-700" aria-hidden="true" />
            <p className="text-[12.5px] font-bold text-emerald-900">{t.developer.privacyTitle}</p>
          </div>
          <ul className="mt-2.5 space-y-1.5">
            {[t.developer.privacy1, t.developer.privacy2, t.developer.privacy3].map((item) => (
              <li key={item} className="flex items-start gap-1.5 text-[12px] leading-relaxed text-emerald-900/80">
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
            {t.developer.credits}
          </p>
          <dl className="space-y-1.5 rounded-2xl border border-slate-900/8 bg-white/40 px-3.5 py-3">
            <div className="flex items-start justify-between gap-4">
              <dt className="text-[11.5px] text-muted">{t.developer.creditProduct}</dt>
              <dd className="text-right text-[11.5px] font-semibold text-ink-soft">{APP.company}</dd>
            </div>
            <div className="flex items-start justify-between gap-4">
              <dt className="text-[11.5px] text-muted">{t.developer.creditType}</dt>
              <dd className="text-right text-[11.5px] font-semibold text-ink-soft">
                {t.developer.creditTypeValue}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4">
              <dt className="text-[11.5px] text-muted">{t.developer.creditIcons}</dt>
              <dd className="text-right text-[11.5px] font-semibold text-ink-soft">
                {t.developer.creditIconsValue}
              </dd>
            </div>
          </dl>
        </div>

        <Button
          variant="secondary"
          fullWidth
          leadingIcon={<Copy className="size-4" />}
          onClick={() => void handleCopy()}
        >
          {t.developer.diagnostics}
        </Button>

        <div className="space-y-1 text-center">
          <p className="text-[11px] text-muted">{t.developer.rights(n(APP.year))}</p>
          <p className="text-[11px] text-muted">{t.developer.made}</p>
        </div>
      </div>
    </Modal>
  );
}
