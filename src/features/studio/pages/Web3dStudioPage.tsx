import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Download,
  FileCode2,
  Hammer,
  Orbit,
  Package,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { useI18n } from '@/i18n/useI18n';
import { useByok } from '@/features/byok/useByok';
import { generate3dWebDeck, type AiCredentials } from '@/lib/ai-generation';
import {
  buildManualWebDeck,
  normalizeWebDeck,
  parsePresenters,
  type WebDeckData,
  type WebDeckFormInput,
} from '@/lib/web3d';
import { buildReactProjectZip, buildStandaloneHtml, webDeckFileBase } from '@/lib/web3d-export';
import { saveExportBlob, shareSavedExport } from '@/lib/native-export';
import { cn } from '@/lib/cn';

const inputClass =
  'h-11 w-full rounded-xl border border-slate-300/80 bg-white/80 px-3 text-[13.5px] text-ink outline-none transition-[border-color,box-shadow] focus:border-iris/70 focus:ring-4 focus:ring-iris/10';
const labelClass = 'mb-1.5 block text-[12px] font-semibold text-ink';

async function downloadBlob(blob: Blob, fileName: string): Promise<void> {
  const saved = await saveExportBlob(fileName, blob, 'web3d');
  if (saved) {
    await shareSavedExport(saved).catch(() => false);
    return;
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function Web3dStudioPage({
  onClose,
  onOpenSettings,
}: {
  onClose: () => void;
  onOpenSettings: () => void;
}) {
  const { t, lang } = useI18n();
  const { activeProvider, meta, models, getKey } = useByok();
  const hasKey = Boolean(meta[activeProvider]);
  const abortRef = useRef<AbortController | null>(null);

  const [courseName, setCourseName] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [department, setDepartment] = useState('');
  const [mainTitle, setMainTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [contentText, setContentText] = useState('');
  const [presentersText, setPresentersText] = useState('');
  const [slideCount, setSlideCount] = useState(8);
  const [busy, setBusy] = useState<'ai' | 'manual' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<WebDeckData | null>(null);
  const [logs, setLogs] = useState<string[]>([
    '> web3d studio ready — three.js scenes are procedural, zero external assets',
  ]);

  const w = t.home.web3d;
  const previewHtml = useMemo(() => (data ? buildStandaloneHtml(data) : ''), [data]);

  function log(message: string) {
    setLogs((prev) => [...prev.slice(-80), message]);
  }

  function formInput(): WebDeckFormInput {
    return {
      mainTitle,
      subtitle,
      courseName,
      courseCode,
      department,
      presentersText,
      contentText,
      slideCount,
    };
  }

  async function buildWithAi() {
    setError(null);
    setBusy('ai');
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    log('> agent: analysing content → 3D web mode (React + Three.js)');
    try {
      if (!hasKey) {
        setError(w.needKey);
        log('! no API key configured — add one in Settings, or use Build manually');
        setBusy(null);
        return;
      }
      const key = await getKey(activeProvider);
      const credentials: AiCredentials = {
        provider: activeProvider,
        key,
        model: models[activeProvider],
      };
      const payload = await generate3dWebDeck(
        credentials,
        {
          source: contentText.trim() || mainTitle.trim(),
          slideCount,
          language: lang === 'bn' ? 'bn' : 'en',
          presenters: parsePresenters(presentersText),
          courseName,
          courseCode,
          department,
          mainTitle,
        },
        (update) => log(`> ${update.currentText}`),
        controller.signal,
      );
      if (controller.signal.aborted) return;
      const deck = normalizeWebDeck(payload, formInput());
      setData(deck);
      const scenes = [...new Set(deck.slides.map((s) => s.scene))].join(', ');
      log(`> agent: ${deck.slides.length} slides designed [scenes: ${scenes}]`);
      log('> preview ready — export HTML for a quick share, or the React ZIP for Vercel');
    } catch (cause) {
      if (!controller.signal.aborted) {
        const message = cause instanceof Error ? cause.message : 'Generation failed.';
        setError(message);
        log(`! ${message}`);
      }
    } finally {
      if (!controller.signal.aborted) setBusy(null);
    }
  }

  function buildManually() {
    setError(null);
    setBusy('manual');
    log('> manual build: chunking content into slides…');
    const deck = buildManualWebDeck(formInput());
    setData(deck);
    const scenes = [...new Set(deck.slides.map((s) => s.scene))].join(', ');
    log(`> manual: ${deck.slides.length} slides [scenes: ${scenes}]`);
    log('> preview ready — export HTML or the React ZIP');
    setBusy(null);
  }

  async function exportHtml() {
    if (!data) return;
    log('> export: building single-file HTML (Three.js via CDN)…');
    const blob = new Blob([buildStandaloneHtml(data)], { type: 'text/html;charset=utf-8' });
    await downloadBlob(blob, `${webDeckFileBase(data)}.html`);
    log('> HTML saved — open in any browser (internet needed once for the Three.js CDN)');
  }

  async function exportZip() {
    if (!data) return;
    log('> export: packaging React + Vite project…');
    const blob = await buildReactProjectZip(data);
    await downloadBlob(blob, `${webDeckFileBase(data)}-react.zip`);
    log('> ZIP saved — push to GitHub and connect Vercel, or unzip and run: npx vercel --prod');
  }

  function cancel() {
    abortRef.current?.abort();
    setBusy(null);
    log('> cancelled');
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
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-700 to-emerald-600 text-white">
            <Orbit className="size-4.5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[1.1rem] font-semibold tracking-[-0.03em] text-ink">{w.title}</h1>
            <p className="truncate text-[11px] text-muted">{w.subtitle}</p>
          </div>
          {!hasKey ? (
            <button
              type="button"
              onClick={onOpenSettings}
              className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-700"
            >
              {w.openSettings}
            </button>
          ) : null}
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-6xl flex-1 items-start gap-4 px-4 pb-10 pt-4 sm:px-6 lg:grid-cols-[400px_1fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex flex-col gap-3">
            <div>
              <label className={labelClass} htmlFor="web3d-title">{w.mainTitle}</label>
              <input
                id="web3d-title"
                className={inputClass}
                value={mainTitle}
                onChange={(e) => setMainTitle(e.target.value)}
                placeholder="Static Current and Capacitor"
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="web3d-subtitle">{w.subtitleField}</label>
              <input
                id="web3d-subtitle"
                className={inputClass}
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass} htmlFor="web3d-course">{w.courseName}</label>
                <input
                  id="web3d-course"
                  className={inputClass}
                  value={courseName}
                  onChange={(e) => setCourseName(e.target.value)}
                  placeholder="Physics-II"
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="web3d-code">{w.courseCode}</label>
                <input
                  id="web3d-code"
                  className={inputClass}
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value)}
                  placeholder="PHYS 2406"
                />
              </div>
            </div>
            <div>
              <label className={labelClass} htmlFor="web3d-dept">{w.department}</label>
              <input
                id="web3d-dept"
                className={inputClass}
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="web3d-content">{w.topic}</label>
              <textarea
                id="web3d-content"
                className="min-h-32 w-full rounded-xl border border-slate-300/80 bg-white/80 px-3 py-2.5 text-[13.5px] leading-relaxed text-ink outline-none transition-[border-color,box-shadow] focus:border-iris/70 focus:ring-4 focus:ring-iris/10"
                value={contentText}
                onChange={(e) => setContentText(e.target.value)}
                placeholder={w.topicHint}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="web3d-presenters">{w.presenters}</label>
              <textarea
                id="web3d-presenters"
                className="min-h-20 w-full rounded-xl border border-slate-300/80 bg-white/80 px-3 py-2.5 font-mono text-[12px] leading-relaxed text-ink outline-none transition-[border-color,box-shadow] focus:border-iris/70 focus:ring-4 focus:ring-iris/10"
                value={presentersText}
                onChange={(e) => setPresentersText(e.target.value)}
                placeholder={'Tasnim Zahan | 25155006 | Coulomb’s Law\nChadny Akter | 25155001 | Electric Potential'}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="web3d-count">
                {w.slideCount}: <span className="tabular-nums font-bold text-iris">{slideCount}</span>
              </label>
              <input
                id="web3d-count"
                type="range"
                min={4}
                max={15}
                step={1}
                value={slideCount}
                onChange={(e) => setSlideCount(Number(e.target.value))}
                className="w-full accent-blue-700"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void buildWithAi()}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-emerald-600 px-4 text-[13.5px] font-bold text-white shadow-sm transition-opacity disabled:opacity-50"
            >
              <Sparkles className="size-4" aria-hidden="true" />
              {busy === 'ai' ? w.building : w.buildAI}
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={buildManually}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-[13.5px] font-bold text-ink transition-colors hover:border-slate-400 disabled:opacity-50"
            >
              <Hammer className="size-4" aria-hidden="true" />
              {w.buildManual}
            </button>
            {busy ? (
              <button
                type="button"
                onClick={cancel}
                className="min-h-9 rounded-xl text-[12px] font-bold text-danger"
              >
                {t.common.cancel}
              </button>
            ) : null}
            {error ? (
              <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-700">
                {error}
              </p>
            ) : null}
          </div>

          <div className="mt-4 overflow-hidden rounded-xl">
            <div className="flex items-center gap-1.5 bg-slate-950 px-3 py-1.5 text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
              <Terminal className="size-3.5" aria-hidden="true" />
              {w.consoleTitle}
            </div>
            <pre className="h-36 overflow-y-auto bg-slate-950 px-3 py-2 font-mono text-[11px] leading-relaxed text-emerald-300">
              {logs.join('\n')}
            </pre>
          </div>
        </section>

        <section className="flex min-w-0 flex-col gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <p className="px-1 pb-2 text-[12px] font-bold uppercase tracking-wider text-muted">{w.preview}</p>
            {data && previewHtml ? (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-[#E9EEF4]">
                <div className="aspect-[16/9] w-full">
                  <iframe
                    title={`${w.preview}: ${data.mainTitle}`}
                    srcDoc={previewHtml}
                    sandbox="allow-scripts allow-modals allow-popups"
                    className="size-full border-0"
                  />
                </div>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center text-[12.5px] text-muted">
                {w.noPreview}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <p className="text-[12px] font-bold uppercase tracking-wider text-muted">{w.exportTitle}</p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                disabled={!data || busy !== null}
                onClick={() => void exportHtml()}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-[13px] font-bold text-ink transition-colors hover:border-slate-400 disabled:opacity-40"
              >
                <FileCode2 className="size-4" aria-hidden="true" />
                {w.downloadHtml}
              </button>
              <button
                type="button"
                disabled={!data || busy !== null}
                onClick={() => void exportZip()}
                className={cn(
                  'inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-ink px-4 text-[13px] font-bold text-white transition-opacity',
                  'disabled:opacity-40',
                )}
              >
                <Package className="size-4" aria-hidden="true" />
                {w.downloadZip}
              </button>
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-[11.5px] text-muted">
              <Download className="size-3.5 shrink-0" aria-hidden="true" />
              {w.deployHint}
            </p>
          </div>

          {data ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <p className="text-[12px] font-bold uppercase tracking-wider text-muted">
                {w.slideList} · {data.slides.length}
              </p>
              <ol className="mt-2 flex flex-col gap-1.5">
                {data.slides.map((slide, i) => (
                  <li
                    key={i}
                    className="flex items-center gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-1.5"
                  >
                    <span
                      className={cn(
                        'size-2 shrink-0 rounded-full',
                        slide.accent === 'emerald' ? 'bg-emerald-600' : 'bg-blue-700',
                      )}
                      aria-hidden="true"
                    />
                    <span className="w-6 shrink-0 font-mono text-[11px] font-bold tabular-nums text-muted">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-ink">{slide.title}</span>
                    <span className="shrink-0 rounded-full bg-white px-2 py-0.5 font-mono text-[10px] font-bold capitalize text-ink-soft ring-1 ring-slate-200">
                      {slide.scene} · {w.scene}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
