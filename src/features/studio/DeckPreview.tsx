import {
  ArrowDown,
  ArrowUp,
  Brain,
  ChevronLeft,
  ChevronRight,
  Download,
  Ellipsis,
  FileDown,
  FileText,
  ImagePlus,
  Monitor,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Share2,
  StickyNote,
  Trash2,
  Users,
  WandSparkles,
  Zap,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Modal } from '@/components/ui/Modal';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { useI18n } from '@/i18n/useI18n';
import type { GeneratedDeck, GroupSplitAssignment } from './types';
import { SlideCanvas } from './SlideCanvas';

/** Page 3 — slide preview and every deck-level action live here. */
export function DeckPreview({
  deck,
  activeIndex,
  onSelect,
  onEdit,
  onRecreate,
  onMoveUp,
  onMoveDown,
  onAddSlide,
  onDeleteSlide,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onAutoPolish,
  humanTouchScore,
  projectorMode,
  onToggleProjector,
  slideBusy,
  onStudentHandout,
  onPresent,
  onEditStudio,
  onExport,
  onShare,
  onExportPng,
  onSharePng,
  onExportPdf,
  onNewDeck,
  fileName,
}: {
  deck: GeneratedDeck;
  activeIndex: number;
  onSelect: (index: number) => void;
  onEdit: (index: number) => void;
  onRecreate: (index: number) => void;
  onMoveUp: (index: number) => void;
  onMoveDown: (index: number) => void;
  onAddSlide: (index: number) => void;
  onDeleteSlide: (index: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onAutoPolish: () => void;
  humanTouchScore: number;
  projectorMode: boolean;
  onToggleProjector: () => void;
  slideBusy: number | null;
  onStudentHandout: () => void;
  onPresent: () => void;
  onEditStudio: () => void;
  onExport: () => void;
  onShare: () => void;
  onExportPng: () => void;
  onSharePng: () => void;
  onExportPdf: () => void;
  onNewDeck: () => void;
  fileName?: string;
}) {
  const { t } = useI18n();
  const safeIndex = Math.min(Math.max(0, activeIndex), deck.slides.length - 1);
  const current = deck.slides[safeIndex];
  const [groupSplitOpen, setGroupSplitOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const [presenters, setPresenters] = useState(3);
  const [assignments, setAssignments] = useState<GroupSplitAssignment[]>([]);
  const [whatsappNumbers, setWhatsappNumbers] = useState<string[]>([]);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (event.key === 'ArrowLeft') onSelect(Math.max(0, safeIndex - 1));
      if (event.key === 'ArrowRight') onSelect(Math.min(deck.slides.length - 1, safeIndex + 1));
      if (event.ctrlKey && event.key === 'z') {
        event.preventDefault();
        if (event.shiftKey) onRedo(); else onUndo();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [deck.slides.length, onSelect, safeIndex, onUndo, onRedo]);

  useEffect(() => {
    if (!moreOpen) return;
    function handleClick(event: MouseEvent) {
      if (moreRef.current && !moreRef.current.contains(event.target as Node)) setMoreOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [moreOpen]);

  function generateAssignments() {
    const slideCount = deck.slides.length;
    const perPresenter = Math.ceil(slideCount / presenters);
    const nextAssignments: GroupSplitAssignment[] = [];
    const nextNumbers: string[] = [];
    for (let index = 0; index < presenters; index += 1) {
      const start = index * perPresenter;
      const end = Math.min(start + perPresenter, slideCount);
      if (start < end) {
        nextAssignments.push({
          presenter: t.studio.preview.presenterLabel(index + 1),
          slides: Array.from({ length: end - start }, (_, offset) => start + offset + 1),
          whatsappNote: '',
        });
        nextNumbers.push('');
      }
    }
    setAssignments(nextAssignments);
    setWhatsappNumbers(nextNumbers);
  }

  useEffect(() => {
    if (groupSplitOpen) generateAssignments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupSplitOpen, presenters, deck.slides.length]);

  if (!current) return null;

  return (
    <main className="app-content mx-auto w-full max-w-6xl space-y-4 px-4 pb-24 pt-6 sm:px-6 sm:pt-8">
      {/* Row A — the four deck-level actions, kept in one compact bar. */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow">{t.studio.flow.step3}</p>
          <h2 className="mt-1 truncate text-[19px] font-semibold tracking-[-0.03em] text-ink">{deck.title}</h2>
          <p className="mt-0.5 truncate text-[11.5px] text-muted">{fileName ?? `${deck.slides.length} slides`}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" leadingIcon={<WandSparkles className="size-3.5" />} onClick={onEditStudio}>{t.studio.preview.editStudio}</Button>
          <Button variant="secondary" size="sm" leadingIcon={<Play className="size-3.5" />} onClick={onPresent}>{t.studio.preview.present}</Button>
          <Button variant="secondary" size="sm" leadingIcon={<FileText className="size-3.5" />} onClick={onExport}>{t.studio.preview.export}</Button>
          <Button variant="secondary" size="sm" leadingIcon={<Share2 className="size-3.5" />} onClick={onShare}>{t.studio.preview.share}</Button>
          <div className="relative" ref={moreRef}>
            <IconButton
              label={t.studio.preview.more}
              variant={moreOpen ? 'primary' : 'secondary'}
              className="size-8"
              onClick={() => setMoreOpen((open) => !open)}
            >
              <Ellipsis className="size-4" />
            </IconButton>
            {moreOpen ? (
              <div className="absolute right-0 top-full z-30 mt-1 w-52 overflow-hidden rounded-2xl border border-slate-200 bg-white py-1 shadow-lg">
                <button type="button" className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-[12.5px] font-semibold text-ink hover:bg-slate-50" onClick={() => { setMoreOpen(false); onExportPng(); }}>
                  <ImagePlus className="size-3.5 text-muted" />
                  {t.studio.preview.safePng}
                </button>
                <button type="button" className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-[12.5px] font-semibold text-ink hover:bg-slate-50" onClick={() => { setMoreOpen(false); onSharePng(); }}>
                  <Share2 className="size-3.5 text-muted" />
                  {t.studio.preview.exportZip}
                </button>
                <button type="button" className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-[12.5px] font-semibold text-ink hover:bg-slate-50" onClick={() => { setMoreOpen(false); onExportPdf(); }}>
                  <FileDown className="size-3.5 text-muted" />
                  {t.studio.preview.pdf}
                </button>
                <button type="button" className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-[12.5px] font-semibold text-ink hover:bg-slate-50" onClick={() => { setMoreOpen(false); onNewDeck(); }}>
                  <RefreshCw className="size-3.5 text-muted" />
                  {t.studio.preview.regenerate}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Row B — quick deck tools, grouped in one slim strip. */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2.5">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-iris/30 bg-iris/10 px-2.5 py-1">
          <Brain className="size-3.5 text-iris" aria-hidden="true" />
          <span className="text-[11px] font-bold text-iris">{t.studio.preview.humanTouchScore} {humanTouchScore}%</span>
        </span>
        <Button variant="ghost" size="sm" className="h-8 px-2" leadingIcon={<Zap className="size-3.5" />} onClick={onAutoPolish}>
          {t.studio.preview.autoPolish}
        </Button>
        <span className="hidden h-5 w-px bg-slate-200 sm:block" aria-hidden="true" />
        <Button variant={projectorMode ? 'primary' : 'secondary'} size="sm" className="h-8" leadingIcon={<Monitor className="size-3.5" />} onClick={onToggleProjector}>
          {t.studio.preview.projectorCheck}
        </Button>
        <Button variant="secondary" size="sm" className="h-8" leadingIcon={<Users className="size-3.5" />} onClick={() => setGroupSplitOpen(true)}>
          {t.studio.preview.groupSplit}
        </Button>
        <Button variant="secondary" size="sm" className="h-8" leadingIcon={<Download className="size-3.5" />} onClick={onStudentHandout}>
          {t.studio.preview.handout}
        </Button>
      </div>

      <div className="overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="relative aspect-[16/9] w-full bg-slate-50">
          <SlideCanvas slide={current} deck={deck} projectorMode={projectorMode} />
          <div className="absolute inset-x-2 bottom-2 flex items-center justify-between sm:inset-x-4 sm:bottom-4">
            <IconButton label={t.studio.preview.previous} variant="glass" className="size-9 bg-white/95" disabled={safeIndex === 0} onClick={() => onSelect(safeIndex - 1)}>
              <ChevronLeft className="size-4" />
            </IconButton>
            <span className="rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold text-ink">
              {safeIndex + 1} / {deck.slides.length}
            </span>
            <IconButton label={t.studio.preview.next} variant="glass" className="size-9 bg-white/95" disabled={safeIndex === deck.slides.length - 1} onClick={() => onSelect(safeIndex + 1)}>
              <ChevronRight className="size-4" />
            </IconButton>
          </div>
        </div>

        <div className="border-t border-slate-200 bg-white p-4">
          <div className="mb-4 flex items-start gap-2">
            <StickyNote className="mt-0.5 size-4 shrink-0 text-iris" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted">{t.studio.preview.notes}</p>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">{current.notes || '—'}</p>
            </div>
          </div>

          {/* Row C — per-slide controls, one tidy row under the notes. */}
          <div className="flex flex-wrap items-center gap-1.5">
            <Button variant="secondary" size="sm" leadingIcon={<RefreshCw className="size-3.5" />} loading={slideBusy === safeIndex} loadingLabel={t.studio.preview.recreating} onClick={() => onRecreate(safeIndex)}>
              {t.studio.preview.recreate}
            </Button>
            <Button variant="secondary" size="sm" leadingIcon={<Plus className="size-3.5" />} onClick={() => onAddSlide(safeIndex)}>
              {t.studio.preview.addSlide}
            </Button>
            <Button variant="secondary" size="sm" leadingIcon={<Trash2 className="size-3.5" />} disabled={deck.slides.length <= 1} onClick={() => onDeleteSlide(safeIndex)}>
              {t.studio.preview.deleteSlide}
            </Button>
            <span className="mx-1 h-5 w-px bg-slate-200" aria-hidden="true" />
            <IconButton label={t.studio.preview.moveUp} variant="secondary" className="size-8" disabled={safeIndex === 0} onClick={() => onMoveUp(safeIndex)}>
              <ArrowUp className="size-4" />
            </IconButton>
            <IconButton label={t.studio.preview.moveDown} variant="secondary" className="size-8" disabled={safeIndex === deck.slides.length - 1} onClick={() => onMoveDown(safeIndex)}>
              <ArrowDown className="size-4" />
            </IconButton>
            <span className="mx-1 h-5 w-px bg-slate-200" aria-hidden="true" />
            <IconButton label={t.studio.preview.undo} variant="secondary" className="size-8" disabled={!canUndo} onClick={onUndo}>
              <RotateCcw className="size-4" />
            </IconButton>
            <IconButton label={t.studio.preview.redo} variant="secondary" className="size-8" disabled={!canRedo} onClick={onRedo}>
              <RotateCcw className="size-4" />
            </IconButton>
            <span className="mx-1 h-5 w-px bg-slate-200" aria-hidden="true" />
            <IconButton label={t.studio.preview.edit} variant="secondary" className="size-8" onClick={() => onEdit(safeIndex)}>
              <Pencil className="size-4" />
            </IconButton>
          </div>
        </div>
      </div>

      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {deck.slides.map((slide, index) => (
          <button
            key={slide.id}
            type="button"
            onClick={() => onSelect(index)}
            aria-label={`${t.studio.preview.slide} ${index + 1}`}
            aria-current={index === safeIndex}
            className={`w-[112px] shrink-0 overflow-hidden rounded-xl border bg-white text-left transition-shadow ${
              index === safeIndex ? 'border-iris shadow-[0_0_0_2px_rgba(79,70,229,0.16)]' : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="aspect-[16/9] w-full">
              <SlideCanvas slide={slide} deck={deck} projectorMode={projectorMode} />
            </div>
            <p className="truncate px-2 py-1.5 text-[10px] font-semibold text-ink">
              {String(index + 1).padStart(2, '0')} · {slide.title}
            </p>
          </button>
        ))}
      </div>

      <Modal
        open={groupSplitOpen}
        onClose={() => setGroupSplitOpen(false)}
        title={t.studio.preview.groupSplit}
        size="lg"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setGroupSplitOpen(false)}>{t.common.cancel}</Button>
            <Button onClick={() => setGroupSplitOpen(false)}>
              <Send className="mr-1 size-3.5" />
              {t.studio.preview.sendWhatsApp}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <SelectField
            label={t.studio.preview.presenterCount}
            value={presenters}
            onChange={(event) => setPresenters(Number(event.target.value))}
            options={[2, 3, 4, 5].map((count) => ({ value: String(count), label: String(count) }))}
          />
          {assignments.map((assignment, index) => (
            <div key={index} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <TextField
                  label={t.studio.preview.presenterName}
                  value={assignment.presenter}
                  onChange={(event) => {
                    const next = [...assignments];
                    next[index] = { ...next[index], presenter: event.target.value };
                    setAssignments(next);
                  }}
                  className="w-48"
                />
                <span className="font-mono text-[11px] text-muted">
                  {t.studio.preview.slide} {assignment.slides.join(', ')}
                </span>
              </div>
              <TextField
                label={t.studio.preview.whatsappNumber}
                value={whatsappNumbers[index] || ''}
                onChange={(event) => {
                  const next = [...whatsappNumbers];
                  next[index] = event.target.value;
                  setWhatsappNumbers(next);
                }}
                placeholder="+8801XXXXXXXXX"
              />
              <label htmlFor={`note-${index}`} className="mb-2 mt-3 block text-[13px] font-semibold text-ink">
                {t.studio.preview.customNote}
              </label>
              <textarea
                id={`note-${index}`}
                value={assignment.whatsappNote}
                onChange={(event) => {
                  const next = [...assignments];
                  next[index] = { ...next[index], whatsappNote: event.target.value };
                  setAssignments(next);
                }}
                rows={2}
                className="w-full resize-y rounded-2xl border border-slate-200 bg-white px-3.5 py-3 text-[13px] leading-relaxed text-ink outline-none focus:border-iris/50"
              />
            </div>
          ))}
        </div>
      </Modal>
    </main>
  );
}
