import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2 } from 'lucide-react';
import type { WebDeckData, WebPresenter, WebSlideData } from '@/lib/web3d';
import { mountWebScene } from '@/lib/web3d-scenes';
import { cn } from '@/lib/cn';

const pad2 = (n: number) => String(n).padStart(2, '0');
const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || '?';
const css = (a?: string) => (a === 'emerald' ? '#059669' : '#1D4ED8');

type FlatSlide =
  | { type: 'cover' }
  | { type: 'index' }
  | { type: 'content'; data: WebSlideData }
  | { type: 'closing' };

function Avatar({ p, size = 34 }: { p: WebPresenter; size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-lg font-extrabold text-white shadow-sm ring-2 ring-white"
      style={{ background: css(p.accent), width: size, height: size, fontSize: Math.max(9, size * 0.3) }}
      aria-label={p.name}
    >
      {initials(p.name)}
    </span>
  );
}

/**
 * In-app live preview for the 3D Web Studio. Renders the deck with the
 * app's bundled three.js directly (no iframe, no CDN), scaled from a
 * fixed 1280×720 stage exactly like the exported web app.
 */
export function Web3dPreview({ data }: { data: WebDeckData }) {
  const presenters = data.presenters ?? [];
  const slides = useMemo<FlatSlide[]>(
    () => [
      { type: 'cover' },
      ...(presenters.length ? [{ type: 'index' as const }] : []),
      ...(data.slides ?? []).map((s) => ({ type: 'content' as const, data: s })),
      { type: 'closing' as const },
    ],
    [data, presenters.length],
  );

  const [index, setIndex] = useState(0);
  const safeIndex = Math.min(index, slides.length - 1);
  const slide = slides[safeIndex]!;
  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const sceneHostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIndex(0);
  }, [data]);

  const goTo = (i: number) => setIndex(Math.max(0, Math.min(slides.length - 1, i)));

  const firstFor = (pi: number) => {
    const found = slides.findIndex((s) => s.type === 'content' && s.data.presenterIndex === pi);
    return found >= 0 ? found : presenters.length ? 1 : 0;
  };

  useEffect(() => {
    const wrap = wrapRef.current;
    const stage = stageRef.current;
    if (!wrap || !stage) return;
    const fit = () => {
      stage.style.transform = `scale(${wrap.clientWidth / 1280})`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const host = sceneHostRef.current;
    if (!host) return;
    let dispose: (() => void) | undefined;
    try {
      if (slide.type === 'cover') {
        dispose = mountWebScene(host, 'hero', 'blue');
      } else if (slide.type === 'content') {
        dispose = mountWebScene(host, slide.data.scene, slide.data.accent);
      }
    } catch {
      host.innerHTML = '';
      const el = document.createElement('div');
      el.className =
        'flex h-full items-center justify-center px-4 text-center text-[13px] font-semibold text-slate-500';
      el.textContent = '3D unavailable on this device';
      host.appendChild(el);
    }
    return () => dispose?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slide, data]);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => undefined);
    } else {
      wrapRef.current?.requestFullscreen().catch(() => undefined);
    }
  };

  const header = (
    <>
      <div className="flex items-center justify-between gap-6">
        <div>
          <div className="text-[15px] font-extrabold text-slate-950">
            {data.courseName || 'Presentation'}
            {data.courseCode ? <span className="font-mono font-semibold"> · {data.courseCode}</span> : null}
          </div>
          <div className="text-[12.5px] font-medium text-slate-600">{data.department}</div>
        </div>
        <div className="text-right font-mono text-[12px] font-semibold tabular-nums text-slate-600">
          {presenters.length ? `${presenters.length} Presenters · ` : ''}
          {slides.length} Slides
        </div>
      </div>
      <div
        className="mt-3 h-[3px] w-full flex-none rounded-full"
        style={{ background: 'linear-gradient(90deg,#1D4ED8,#0EA5E9,#059669)' }}
      />
    </>
  );

  let body: React.ReactNode = null;

  const sceneBox = (tag?: string, accent?: string) => (
    <div className="relative h-full min-h-0 overflow-hidden rounded-2xl border border-slate-200 bg-[#EEF3F9]">
      <div ref={sceneHostRef} className="absolute inset-0" />
      <span className="pointer-events-none absolute left-2.5 top-2.5 z-10 rounded-full border border-slate-200 bg-white/85 px-2 py-1 text-[10.5px] font-bold text-slate-600">
        Drag to rotate · Scroll to zoom
      </span>
      {tag ? (
        <span
          className="pointer-events-none absolute right-2.5 top-2.5 z-10 rounded-full px-2 py-1 text-[10.5px] font-bold capitalize text-white"
          style={{ background: css(accent) }}
        >
          {tag} 3D
        </span>
      ) : null}
    </div>
  );

  if (slide.type === 'cover') {
    body = (
      <div className="flex min-h-0 flex-1 flex-col px-9 py-7">
        {header}
        <div className="mt-5 grid min-h-0 flex-1 grid-cols-12 gap-6">
          <div className="col-span-8 flex min-h-0 flex-col justify-between">
            <div>
              <div className="text-[12px] font-extrabold tracking-wide text-blue-700">
                {data.department || 'Interactive 3D Presentation'}
              </div>
              <h1 className="mt-1.5 text-balance text-[44px] font-extrabold leading-[1.08] tracking-tight text-slate-950">
                {data.mainTitle}
              </h1>
              {data.subtitle ? (
                <p className="mt-2.5 max-w-[640px] text-[14.5px] font-medium leading-relaxed text-slate-700">
                  {data.subtitle}
                </p>
              ) : null}
              {presenters.length ? (
                <div className="mt-3.5 grid grid-cols-3 gap-2">
                  {presenters.map((p, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => goTo(firstFor(i))}
                      className="flex items-center gap-2 rounded-[10px] border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left transition-colors hover:border-blue-300 hover:bg-blue-50"
                    >
                      <span className="shrink-0 font-mono text-[12px] font-bold tabular-nums" style={{ color: css(p.accent) }}>
                        {pad2(i + 1)}
                      </span>
                      <span className="truncate text-[11.5px] font-semibold text-slate-900">{p.topic || p.name}</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
            <div className="mt-3.5 grid grid-cols-12 gap-3.5">
              <div className="col-span-8 rounded-[14px] border border-slate-200 bg-slate-50/70 p-3.5">
                <h3 className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Submitted by</h3>
                {presenters.length ? (
                  presenters.map((p, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => goTo(firstFor(i))}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-white"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Avatar p={p} size={28} />
                        <span className="truncate text-[12px] font-bold text-slate-900">{p.name}</span>
                      </span>
                      {p.id ? (
                        <span className="shrink-0 font-mono text-[10.5px] font-semibold tabular-nums text-slate-600">{p.id}</span>
                      ) : null}
                    </button>
                  ))
                ) : (
                  <p className="text-[12px] text-slate-500">Group presentation</p>
                )}
              </div>
              <div className="col-span-4 flex flex-col justify-between rounded-[14px] border border-slate-200 bg-slate-50/70 p-3.5">
                <div>
                  <h3 className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Submitted to</h3>
                  {data.instructor ? (
                    <>
                      <div className="text-[12.5px] font-extrabold text-slate-950">{data.instructor.name}</div>
                      <div className="text-[11.5px] text-slate-600">{data.instructor.designation}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500">{data.instructor.qualification}</div>
                    </>
                  ) : (
                    <div className="text-[12.5px] font-bold text-slate-900">{data.courseName}</div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => goTo(presenters.length ? 1 : 0)}
                  className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-[12px] font-bold text-white transition-colors hover:bg-blue-800"
                >
                  View Topic Index →
                </button>
              </div>
            </div>
          </div>
          <div className="col-span-4 min-h-0">{sceneBox()}</div>
        </div>
      </div>
    );
  } else if (slide.type === 'index') {
    body = (
      <div className="flex min-h-0 flex-1 flex-col px-9 py-7">
        <div className="text-[12px] font-extrabold tracking-wide text-blue-700">Topic index</div>
        <h1 className="mt-1.5 text-[34px] font-extrabold leading-tight text-slate-950">Who presents what</h1>
        <div className="mt-5 grid min-h-0 flex-1 grid-cols-12 gap-6">
          <div className="col-span-7 h-fit rounded-[14px] border border-slate-200 bg-slate-50/70 p-3.5">
            {presenters.map((p, i) => (
              <button
                key={i}
                type="button"
                onClick={() => goTo(firstFor(i))}
                className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-white"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Avatar p={p} size={34} />
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-extrabold text-slate-950">
                      {p.topic || `Topic ${pad2(i + 1)}`}
                    </span>
                    <span className="block text-[11px] text-slate-600">
                      {p.name}
                      {p.id ? <span className="font-mono"> · {p.id}</span> : null}
                    </span>
                  </span>
                </span>
                <span className="shrink-0 font-mono text-[12px] font-bold tabular-nums" style={{ color: css(p.accent) }}>
                  {pad2(i + 1)}
                </span>
              </button>
            ))}
          </div>
          <div className="col-span-5 h-fit rounded-[14px] border border-slate-200 bg-slate-50/70 p-3.5">
            <h3 className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Course</h3>
            <div className="text-[15px] font-extrabold text-slate-950">{data.courseName}</div>
            <div className="mt-1 text-[12.5px] text-slate-600">{data.department}</div>
            {data.instructor ? (
              <div className="mt-3.5">
                <h3 className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Instructor</h3>
                <div className="text-[13px] font-extrabold text-slate-950">{data.instructor.name}</div>
                <div className="text-[12px] text-slate-600">{data.instructor.designation}</div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    );
  } else if (slide.type === 'content') {
    const d = slide.data;
    const p = typeof d.presenterIndex === 'number' ? presenters[d.presenterIndex] : undefined;
    const acc = d.accent ?? p?.accent;
    body = (
      <div className="flex min-h-0 flex-1 flex-col px-9 py-7">
        <div className="flex items-baseline justify-between gap-4">
          <div className="text-[12px] font-extrabold tracking-wide" style={{ color: css(acc) }}>
            {d.section || 'Topic'}
          </div>
          {p ? (
            <div className="text-[11.5px] font-bold text-slate-600">
              {p.name}
              {p.id ? <span className="font-mono"> · {p.id}</span> : null}
            </div>
          ) : null}
        </div>
        <h1 className="mt-1.5 text-[36px] font-extrabold leading-[1.12] text-slate-950">{d.title}</h1>
        <div className="mt-2 grid min-h-0 flex-1 grid-cols-12 gap-6">
          <div className="col-span-5 min-h-0 overflow-y-auto">
            <ul className="mt-3.5 flex flex-col gap-2.5">
              {(d.bullets ?? []).map((b, i) => (
                <li key={i} className="relative pl-[22px] text-[16.5px] font-medium leading-relaxed text-slate-900">
                  <span
                    className="absolute left-0.5 top-[9px] size-[9px] rounded-[3px]"
                    style={{ background: css(acc) }}
                    aria-hidden="true"
                  />
                  {b}
                </li>
              ))}
            </ul>
            {d.notes ? (
              <div className="mt-4 border-t border-slate-200 pt-2.5 text-[12.5px] leading-relaxed text-slate-500">{d.notes}</div>
            ) : null}
          </div>
          <div className="col-span-7 min-h-0">{sceneBox(d.scene, acc)}</div>
        </div>
      </div>
    );
  } else {
    body = (
      <div className="flex min-h-0 flex-1 flex-col px-9 py-7">
        <div className="text-[12px] font-extrabold tracking-wide text-blue-700">Thank you</div>
        <h1 className="mt-1.5 text-[36px] font-extrabold leading-tight text-slate-950">Questions &amp; discussion</h1>
        <div className="mt-3.5 grid grid-cols-3 gap-3">
          {presenters.map((p, i) => (
            <div key={i} className="rounded-[14px] border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center gap-2.5">
                <Avatar p={p} size={40} />
                <div>
                  <div className="text-[13.5px] font-extrabold text-slate-950">{p.name}</div>
                  {p.id ? <div className="font-mono text-[11px] tabular-nums text-slate-600">{p.id}</div> : null}
                </div>
              </div>
              <div className="mt-2 text-[12px] font-semibold text-slate-700">{p.topic}</div>
            </div>
          ))}
        </div>
        <div className="mt-4 rounded-2xl bg-blue-700 px-6 py-5 text-center text-[20px] font-extrabold text-white">
          Thank you for your attention — if you have any questions, please feel free to ask.
        </div>
        <div className="mt-3.5">
          <button
            type="button"
            onClick={() => goTo(0)}
            className="inline-flex min-h-[30px] items-center rounded-full border border-slate-200 bg-white px-3 text-[12px] font-bold text-slate-900 transition-colors hover:border-slate-400"
          >
            ← Back to cover
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={wrapRef}
      className="relative aspect-[16/9] w-full overflow-hidden bg-[#E9EEF4] [&:fullscreen]:bg-slate-950"
    >
      <div
        ref={stageRef}
        className="absolute left-0 top-0 flex h-[720px] w-[1280px] origin-top-left flex-col bg-white shadow-[0_24px_80px_rgba(15,23,42,0.18)]"
      >
        <div className="flex min-h-0 flex-1 flex-col">{body}</div>
        <div className="flex h-10 flex-none items-center gap-2.5 border-t border-slate-200 bg-slate-50 px-3">
          <button
            type="button"
            onClick={() => goTo(safeIndex - 1)}
            disabled={safeIndex === 0}
            className="inline-flex min-h-[30px] items-center gap-1 rounded-full border border-slate-200 bg-white px-3 text-[12px] font-bold text-slate-900 transition-colors hover:border-slate-400 disabled:opacity-40"
            aria-label="Previous slide"
          >
            <ChevronLeft className="size-4" /> Prev
          </button>
          <div className="flex flex-1 items-center gap-1">
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Slide ${i + 1}`}
                aria-current={i === safeIndex}
                className={cn('h-2 rounded-full transition-all', i === safeIndex ? 'bg-blue-700' : 'bg-slate-300 hover:bg-slate-400')}
                style={{ flex: i === safeIndex ? 2.2 : 1 }}
              />
            ))}
          </div>
          <span className="font-mono text-[11px] font-bold tabular-nums text-slate-600">
            {pad2(safeIndex + 1)} / {pad2(slides.length)}
          </span>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex min-h-[30px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-[12px] font-bold text-slate-900 transition-colors hover:border-slate-400"
          >
            <Maximize2 className="size-3.5" /> Fullscreen
          </button>
          <button
            type="button"
            onClick={() => goTo(safeIndex + 1)}
            disabled={safeIndex === slides.length - 1}
            className="inline-flex min-h-[30px] items-center gap-1 rounded-full border border-slate-200 bg-white px-3 text-[12px] font-bold text-slate-900 transition-colors hover:border-slate-400 disabled:opacity-40"
            aria-label="Next slide"
          >
            Next <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
