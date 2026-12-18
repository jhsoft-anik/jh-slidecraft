import { ChevronRight, Code2, Copy, FileText, GitBranch, ShieldCheck, Sparkles, Download, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState, useEffect } from 'react';
import { BrandLockup } from '@/components/brand/BrandLockup';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/useToast';
import { APP, APP_VERSION } from '@/config/app';
import { useI18n } from '@/i18n/useI18n';
import { copyText } from '@/lib/clipboard';
import { openExternal } from '@/lib/external';
import { checkForUpdates } from '@/lib/update-checker';
import { ApkUpdate, clearUpdate, downloadUpdate, installUpdate, isNativeUpdate } from '@/lib/apk-update';
import { useDiagnostics } from './useDiagnostics';

function InfoRow({
  icon,
  title,
  body,
  onClick,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 px-3.5 py-3.5 text-left transition-colors hover:bg-white/60"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/90 bg-white/70 text-ink-soft">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-semibold text-ink">{title}</span>
        <span className="mt-0.5 block text-[11.5px] leading-relaxed text-muted">{body}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-slate-400" aria-hidden="true" />
    </button>
  );
}

export function AboutPanel({ onOpenDeveloper }: { onOpenDeveloper: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const collectDiagnostics = useDiagnostics();

  const [updateState, setUpdateState] = useState<{
    status: 'idle' | 'checking' | 'uptodate' | 'available' | 'error' | 'downloading' | 'downloaded' | 'installing';
    latestVersion: string | null;
    releaseNotes: string | null;
    apkUrl: string | null;
    error: string | null;
    percent: number;
    apkPath: string | null;
    needsPermission: boolean;
  }>({
    status: 'idle',
    latestVersion: null,
    releaseNotes: null,
    apkUrl: null,
    error: null,
    percent: 0,
    apkPath: null,
    needsPermission: false,
  });

  function applyCheck(result: Awaited<ReturnType<typeof checkForUpdates>>) {
    if (result.error) {
      setUpdateState((s) => ({ ...s, status: 'error', error: result.error }));
      return;
    }
    if (result.hasUpdate && result.latestVersion) {
      setUpdateState((s) => ({
        ...s,
        status: 'available',
        latestVersion: result.latestVersion,
        releaseNotes: result.releaseNotes,
        apkUrl: result.apkUrl,
        error: null,
        percent: 0,
        apkPath: null,
        needsPermission: false,
      }));
    } else {
      setUpdateState((s) => ({
        ...s,
        status: 'uptodate',
        latestVersion: null,
        releaseNotes: null,
        apkUrl: null,
        error: null,
      }));
    }
  }

  async function handleCheckUpdates() {
    setUpdateState((s) => ({ ...s, status: 'checking', error: null }));
    applyCheck(await checkForUpdates());
  }

  /**
   * Native path: download into the app cache with a progress bar, then hand
   * the file to the system installer. Web: fall back to the browser.
   */
  async function handleDownloadApk() {
    const url = updateState.apkUrl;
    if (!url) return;
    if (!isNativeUpdate()) {
      await openExternal(url);
      return;
    }
    setUpdateState((s) => ({ ...s, status: 'downloading', percent: 0, error: null, needsPermission: false }));
    try {
      const { path } = await downloadUpdate(url, (percent) => {
        setUpdateState((s) => (s.status === 'downloading' ? { ...s, percent } : s));
      });
      setUpdateState((s) => ({ ...s, status: 'downloaded', apkPath: path, percent: 100 }));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message === 'cancelled') {
        setUpdateState((s) => ({ ...s, status: 'available', percent: 0 }));
        return;
      }
      setUpdateState((s) => ({ ...s, status: 'error', error: t.settings.about.updateDownloadFailed }));
      toast.show(t.settings.about.updateDownloadFailed, 'error');
    }
  }

  async function handleInstallApk() {
    setUpdateState((s) => ({ ...s, status: 'installing', error: null }));
    try {
      const result = await installUpdate(updateState.apkPath ?? undefined);
      if (result.needsPermission) {
        // Android is showing the "install unknown apps" toggle — the user
        // enables it and taps Install again.
        setUpdateState((s) => ({ ...s, status: 'downloaded', needsPermission: true }));
        toast.show(t.settings.about.updateNeedsPermission, 'info');
        return;
      }
      setUpdateState((s) => ({ ...s, status: 'downloaded', needsPermission: false }));
    } catch {
      setUpdateState((s) => ({ ...s, status: 'downloaded' }));
      toast.show(t.settings.about.updateInstallFailed, 'error');
    }
  }

  async function handleCancelDownload() {
    if (isNativeUpdate()) {
      await ApkUpdate.cancel().catch(() => undefined);
      await clearUpdate().catch(() => undefined);
    }
    setUpdateState((s) => ({ ...s, status: 'available', percent: 0 }));
  }

  async function handleDiagnostics() {
    const report = await collectDiagnostics();
    const copied = await copyText(report);
    toast.show(
      copied ? t.settings.about.diagnosticsCopied : t.common.copyFailed,
      copied ? 'success' : 'error',
    );
  }

  // Silent update check on mount
  useEffect(() => {
    let cancelled = false;
    async function check() {
      const result = await checkForUpdates();
      if (cancelled) return;
      applyCheck(result);
    }
    void check();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-ink">{t.settings.about.title}</h3>
        <p className="mt-1 text-[13px] leading-relaxed text-muted">{t.settings.about.body}</p>
      </div>

      <div className="flex items-center gap-3 rounded-2xl border border-white/90 bg-white/60 p-3.5 shadow-[0_1px_0_rgba(255,255,255,0.95)_inset]">
        <BrandLockup markSize={46} wordmarkClassName="text-[20px]" />
        <div className="ml-auto text-right">
          <p className="text-[11px] font-semibold text-ink">{APP.company}</p>
          <p className="text-[11px] font-semibold text-ink-soft">{t.settings.about.version} · v{APP_VERSION}</p>
          <p className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-white/80 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-muted">
            <Sparkles className="size-2.5 text-iris" aria-hidden="true" />
            {t.settings.about.channelValue}
          </p>
        </div>
      </div>

      <div className="divide-y divide-slate-900/5 overflow-hidden rounded-2xl border border-slate-900/8 bg-white/40">
        <InfoRow
          icon={<Code2 className="size-4" aria-hidden="true" />}
          title={t.settings.about.developer}
          body={t.settings.about.developerBody}
          onClick={onOpenDeveloper}
        />
        <InfoRow
          icon={<GitBranch className="size-4" aria-hidden="true" />}
          title={t.settings.about.releases}
          body={t.settings.about.releasesBody}
          onClick={() => void openExternal(APP.releasesUrl)}
        />
      </div>

      {/* Update status card */}
      <div
        className={[
          'rounded-2xl border p-3.5',
          updateState.status === 'available' || updateState.status === 'downloaded'
            ? 'border-emerald-900/20 bg-emerald-900/10'
            : updateState.status === 'error'
              ? 'border-rose-900/20 bg-rose-900/10'
              : 'border-slate-900/8 bg-white/40',
        ].join(' ')}
      >
        <div className="flex items-start gap-2.5">
          {updateState.status === 'checking' || updateState.status === 'downloading' ? (
            <RefreshCw className="mt-0.5 size-4 shrink-0 animate-spin text-iris" aria-hidden="true" />
          ) : updateState.status === 'available' || updateState.status === 'downloaded' || updateState.status === 'installing' ? (
            <Download className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
          ) : updateState.status === 'error' ? (
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-rose-600" aria-hidden="true" />
          ) : (
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
          )}
          <div className="min-w-0 flex-1">
            <p className="block text-[12.5px] font-semibold text-ink">
              {updateState.status === 'checking'
                ? t.settings.about.updateChecking
                : updateState.status === 'downloading'
                  ? t.settings.about.updateDownloading.replace('{percent}', String(updateState.percent))
                  : updateState.status === 'downloaded'
                    ? t.settings.about.updateDownloaded
                    : updateState.status === 'installing'
                      ? t.settings.about.updateInstalling
                      : updateState.status === 'available'
                        ? t.settings.about.updateAvailable.replace('{version}', updateState.latestVersion ?? '')
                        : updateState.status === 'error'
                          ? t.settings.about.updateError
                          : t.settings.about.updateUpToDate.replace('{version}', APP_VERSION)}
            </p>
            {updateState.status === 'available' && updateState.releaseNotes ? (
              <p className="mt-1 text-[11px] leading-relaxed text-muted max-w-[40ch]">
                {updateState.releaseNotes.length > 120 ? `${updateState.releaseNotes.slice(0, 120)}…` : updateState.releaseNotes}
              </p>
            ) : null}
            {updateState.status === 'downloaded' && updateState.needsPermission ? (
              <p className="mt-1 text-[11px] leading-relaxed text-amber-700 max-w-[40ch]">
                {t.settings.about.updateNeedsPermission}
              </p>
            ) : null}
            {updateState.status === 'downloading' ? (
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200/80">
                <div
                  className="h-full rounded-full bg-iris transition-[width] duration-300"
                  style={{ width: `${Math.min(100, Math.max(0, updateState.percent))}%` }}
                />
              </div>
            ) : null}
          </div>
          {updateState.status === 'downloading' ? (
            <Button variant="ghost" size="sm" onClick={() => void handleCancelDownload()}>
              {t.common.cancel}
            </Button>
          ) : updateState.status === 'downloaded' ? (
            <Button
              size="sm"
              leadingIcon={<Download className="size-3.5" aria-hidden="true" />}
              onClick={() => void handleInstallApk()}
            >
              {t.settings.about.updateInstall}
            </Button>
          ) : updateState.status === 'available' && updateState.apkUrl ? (
            <Button
              variant="secondary"
              size="sm"
              leadingIcon={<Download className="size-3.5" aria-hidden="true" />}
              onClick={() => void handleDownloadApk()}
            >
              {t.settings.about.updateDownload}
            </Button>
          ) : updateState.status === 'idle' || updateState.status === 'uptodate' || updateState.status === 'error' ? (
            <Button
              variant="ghost"
              size="sm"
              leadingIcon={<RefreshCw className="size-3.5" aria-hidden="true" />}
              onClick={() => void handleCheckUpdates()}
            >
              {t.settings.about.update}
            </Button>
          ) : null}
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="flex items-start gap-2.5 rounded-2xl border border-slate-900/8 bg-white/50 p-3.5">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
          <div>
            <p className="text-[12.5px] font-semibold text-ink">{t.settings.about.privacy}</p>
            <p className="mt-1 text-[12px] leading-relaxed text-muted">{t.settings.about.privacyBody}</p>
          </div>
        </div>
        <div className="flex items-start gap-2.5 rounded-2xl border border-slate-900/8 bg-white/50 p-3.5">
          <FileText className="mt-0.5 size-4 shrink-0 text-iris" aria-hidden="true" />
          <div>
            <p className="text-[12.5px] font-semibold text-ink">{t.settings.about.licenses}</p>
            <p className="mt-1 text-[12px] leading-relaxed text-muted">{t.settings.about.licensesBody}</p>
          </div>
        </div>
      </div>

      <Button
        variant="secondary"
        fullWidth
        leadingIcon={<Copy className="size-4" />}
        onClick={() => void handleDiagnostics()}
      >
        {t.settings.about.diagnostics}
      </Button>

      <p className="text-center text-[11px] leading-relaxed text-muted">{t.settings.about.footer}</p>
    </div>
  );
}
