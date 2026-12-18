import { ArrowLeft, ChevronDown, ChevronUp, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/useToast';
import type { Dictionary } from '@/i18n/en';
import type { OutlineDraft, OutlineSlide } from '@/lib/ai-generation';
import type { SlideLayout } from '../types';

const LAYOUTS: SlideLayout[] = [
  'title',
  'section',
  'content',
  'arrow_flow',
  'pyramid',
  'table',
  'chart',
  'code',
  'conclusion',
];

export interface OutlineReviewPageProps {
  t: Dictionary;
  draft: OutlineDraft;
  onBack: () => void;
  onConfirm: (edited: { title: string; slides: OutlineSlide[] }) => void;
}

/**
 * Page 2.5 of the AI flow: the outline the model planned, editable before a
 * single word of slide content is written.
 */
export function OutlineReviewPage({ t, draft, onBack, onConfirm }: OutlineReviewPageProps) {
  const toast = useToast();
  const [title, setTitle] = useState(draft.title);
  const [rows, setRows] = useState<OutlineSlide[]>(() =>
    draft.slides.map((slide) => ({ ...slide })),
  );

  function updateRow(index: number, patch: Partial<OutlineSlide>) {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function moveRow(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= rows.length) return;
    setRows((current) => {
      const next = [...current];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved!);
      return next;
    });
  }

  function removeRow(index: number) {
    if (rows.length <= 1) return;
    setRows((current) => current.filter((_, i) => i !== index));
  }

  function addRow() {
    setRows((current) => [...current, { title: '', type: 'content' }]);
  }

  function confirm() {
    const cleaned = rows.map((row) => ({ ...row, title: row.title.trim() }));
    if (cleaned.some((row) => !row.title)) {
      toast.show(t.studio.outline.emptyTitle, 'error');
      return;
    }
    onConfirm({ title: title.trim() || draft.title, slides: cleaned });
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6">
      <header className="mb-4">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-iris">
          {t.studio.outline.kicker}
        </p>
        <h1 className="mt-1 text-[24px] font-semibold tracking-[-0.03em] text-ink">
          {t.studio.outline.title}
        </h1>
        <p className="mt-1 text-[13px] leading-relaxed text-muted">{t.studio.outline.hint}</p>
      </header>

      <div className="rounded-2xl border border-slate-200 bg-white p-3">
        <TextField
          label={t.studio.outline.deckTitle}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </div>

      <ol className="mt-3 space-y-2">
        {rows.map((row, index) => (
          <li
            key={index}
            className="rounded-2xl border border-slate-200 bg-white p-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
          >
            <div className="flex items-start gap-2">
              <span className="mt-7 flex size-6 shrink-0 items-center justify-center rounded-lg bg-iris/10 text-[11px] font-bold text-iris">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1 space-y-2">
                <TextField
                  label={t.studio.outline.slideTitle}
                  value={row.title}
                  placeholder={t.studio.outline.slideTitle}
                  onChange={(event) => updateRow(index, { title: event.target.value })}
                />
                <SelectField
                  label={t.studio.edit.layout}
                  value={row.type}
                  options={LAYOUTS.map((layout) => ({
                    value: layout,
                    label: t.studio.edit.layouts[layout],
                  }))}
                  onChange={(event) => updateRow(index, { type: event.target.value as SlideLayout })}
                />
              </div>
              <div className="flex flex-col gap-0.5 pt-4">
                {index > 0 ? (
                  <IconButton
                    label={t.studio.outline.moveUp}
                    variant="ghost"
                    className="size-8"
                    onClick={() => moveRow(index, -1)}
                  >
                    <ChevronUp className="size-4" />
                  </IconButton>
                ) : null}
                {index < rows.length - 1 ? (
                  <IconButton
                    label={t.studio.outline.moveDown}
                    variant="ghost"
                    className="size-8"
                    onClick={() => moveRow(index, 1)}
                  >
                    <ChevronDown className="size-4" />
                  </IconButton>
                ) : null}
                {rows.length > 1 ? (
                  <IconButton
                    label={t.studio.outline.remove}
                    variant="ghost"
                    className="size-8 hover:text-danger"
                    onClick={() => removeRow(index)}
                  >
                    <Trash2 className="size-4" />
                  </IconButton>
                ) : null}
              </div>
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-3 flex justify-center">
        <Button variant="secondary" size="sm" leadingIcon={<Plus className="size-4" />} onClick={addRow}>
          {t.studio.outline.addSlide}
        </Button>
      </div>

      <div className="sticky bottom-4 mt-5 flex items-center gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-[0_8px_24px_rgba(15,23,42,0.10)] backdrop-blur">
        <span className="hidden flex-1 text-[12px] text-muted sm:block">
          {t.studio.outline.count.replace('{count}', String(rows.length))}
        </span>
        <Button variant="secondary" size="lg" leadingIcon={<ArrowLeft className="size-4" />} onClick={onBack}>
          {t.common.back}
        </Button>
        <Button size="lg" leadingIcon={<Sparkles className="size-4" />} onClick={confirm}>
          {t.studio.outline.generate}
        </Button>
      </div>
    </main>
  );
}
