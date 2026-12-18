import {
  AlignCenter,
  AlignCenterVertical,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  Bold,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  Crosshair,
  Frame,
  Grid3x3,
  ImagePlus,
  Italic,
  Layers,
  LayoutTemplate,
  LayoutGrid,
  Lock,
  Magnet,
  Minus,
  Paintbrush,
  Play,
  Plus,
  Redo2,
  Save,
  Search,
  Shapes,
  Sparkles,
  Sticker,
  Trash2,
  Type,
  Underline,
  Undo2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { SelectField } from '@/components/ui/SelectField';
import { useToast } from '@/components/ui/useToast';
import { useI18n } from '@/i18n/useI18n';
import { useByok } from '@/features/byok/useByok';
import { generateSlideImage, slideImagePrompt } from '@/lib/ai-image';
import { blobToBase64, compressImage } from '@/lib/image-compression';
import { ensureWithinSlide, SLIDE_HEIGHT, SLIDE_WIDTH } from '@/lib/slide-geometry';
import { ICON_CATEGORIES, ICON_CATEGORY_ORDER, type IconCategory } from './icon-library';
import { SHAPE_CATEGORIES, SHAPE_CATEGORY_ORDER, shapeFillRule, shapePath } from './shape-geometry';
import {
  blankSlide,
  buildLayoutPresetElements,
  createChartElement,
  createIconElement,
  createImageElement,
  createShapeElement,
  createTableElement,
  createTextElement,
} from './slide-elements';
import { SlideCanvas } from './SlideCanvas';
import { CommandPalette, type EditorCommand } from './CommandPalette';
import {
  FONT_OPTIONS,
  newSlideElementId,
  type ChartKind,
  type ChartSlideElement,
  type GeneratedDeck,
  type GeneratedSlide,
  type IconSlideElement,
  type ImageSlideElement,
  type LayoutPreset,
  type ShapeSlideElement,
  type SlideElement,
  type SlideTransition,
  type TableSlideElement,
  type TextAlign,
  type TextListStyle,
  type TextSlideElement,
  type VerticalAlign,
} from './types';

export interface EditorPageProps {
  deck: GeneratedDeck;
  activeIndex: number;
  onSelectSlide: (index: number) => void;
  onSave: (deck: GeneratedDeck, index: number) => void;
  onExit: () => void;
}

type Panel = 'add' | 'icons' | 'format' | 'background' | 'layout' | 'transition' | null;

/** Style properties copied by the Format Painter, per element type. */
const STYLE_KEYS: Record<SlideElement['type'], string[]> = {
  text: ['fontFamily', 'fontSize', 'bold', 'italic', 'underline', 'align', 'color', 'lineHeight', 'listStyle', 'valign', 'padding', 'letterSpacing', 'backgroundColor'],
  shape: ['fill', 'stroke', 'strokeWidth', 'textColor', 'textSize', 'borderStyle', 'shadow', 'radius'],
  image: ['objectFit', 'borderRadius', 'borderStyle', 'stroke', 'strokeWidth', 'shadow'],
  icon: ['color', 'strokeWidth', 'shadow'],
  table: ['fontSize', 'borderColor', 'headerRow'],
  chart: ['colors'],
};
const BASE_STYLE_KEYS = ['opacity', 'rotation', 'flipH', 'flipV', 'shadowBlur', 'locked'];

export function EditorPage({ deck, activeIndex, onSelectSlide, onSave, onExit }: EditorPageProps) {
  const { t } = useI18n();
  const toast = useToast();
  const { activeProvider, getKey } = useByok();
  const [draft, setDraft] = useState<GeneratedDeck>(() => structuredClone(deck));
  const [aiImageBusy, setAiImageBusy] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [undoStack, setUndoStack] = useState<GeneratedDeck[]>([]);
  const [redoStack, setRedoStack] = useState<GeneratedDeck[]>([]);
  const [panel, setPanel] = useState<Panel>(null);
  const [tableRows, setTableRows] = useState(4);
  const [tableColumns, setTableColumns] = useState(4);
  const [chartLabels, setChartLabels] = useState('Q1\nQ2\nQ3\nQ4');
  const [chartValues, setChartValues] = useState('42\n58\n65\n80');
  const [chartKind, setChartKind] = useState<ChartKind>('bar');
  const [iconCategory, setIconCategory] = useState<IconCategory>('business');
  const [guides, setGuides] = useState({ safe: false, grid: false, snap: false, magnetic: false });
  const [styleBuffer, setStyleBuffer] = useState<{ type: SlideElement['type']; props: Record<string, unknown> } | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [sorterOpen, setSorterOpen] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const dragSnapshot = useRef<GeneratedDeck | null>(null);

  const slide = draft.slides[Math.min(activeIndex, draft.slides.length - 1)];
  const safeIndex = Math.min(activeIndex, draft.slides.length - 1);
  const selected = slide?.elements?.find((element) => element.id === selectedId) ?? null;

  function recordHistory(snapshot: GeneratedDeck) {
    setUndoStack((prev) => [...prev.slice(-29), snapshot]);
    setRedoStack([]);
  }

  function applyChange(next: GeneratedDeck) {
    recordHistory(draft);
    setDraft(next);
  }

  function updateSlide(mutator: (current: GeneratedSlide) => GeneratedSlide, trackHistory = true) {
    const next: GeneratedDeck = {
      ...draft,
      slides: draft.slides.map((item, index) => (index === safeIndex ? mutator(item) : item)),
    };
    if (trackHistory) applyChange(next);
    else setDraft(next);
  }

  function updateElement(updated: SlideElement, trackHistory = true) {
    updateSlide(
      (current) => ({
        ...current,
        elements: (current.elements ?? []).map((item) => (item.id === updated.id ? updated : item)),
      }),
      trackHistory,
    );
  }

  function undo() {
    if (!undoStack.length) return;
    const previous = undoStack[undoStack.length - 1];
    setRedoStack((prev) => [draft, ...prev].slice(0, 30));
    setUndoStack((prev) => prev.slice(0, -1));
    setDraft(previous);
    setSelectedId(null);
  }

  function redo() {
    if (!redoStack.length) return;
    const next = redoStack[0];
    setUndoStack((prev) => [...prev, draft].slice(-30));
    setRedoStack((prev) => prev.slice(1));
    setDraft(next);
    setSelectedId(null);
  }

  function handleSelect(id: string | null) {
    if (id) dragSnapshot.current = draft;
    setSelectedId(id);
    if (id) setPanel('format');
  }

  function handleDragEnd() {
    if (!dragSnapshot.current) return;
    recordHistory(dragSnapshot.current);
    dragSnapshot.current = null;
  }

  function addElement(element: SlideElement) {
    updateSlide((current) => {
      const maxZ = Math.max(0, ...(current.elements ?? []).map((item) => item.z));
      return { ...current, elements: [...(current.elements ?? []), { ...element, z: maxZ + 1 }] };
    });
    setSelectedId(element.id);
    setPanel('format');
    toast.show(t.studio.toast.elementAdded, 'success');
  }

  function duplicateElement() {
    if (!selected) return;
    const maxZ = Math.max(0, ...(slide.elements ?? []).map((item) => item.z));
    addElement({ ...structuredClone(selected), id: newSlideElementId(), x: selected.x + 24, y: selected.y + 24, z: maxZ + 1 });
  }

  function deleteElement() {
    if (!selected) return;
    updateSlide((current) => ({
      ...current,
      elements: (current.elements ?? []).filter((item) => item.id !== selected.id),
    }));
    setSelectedId(null);
    toast.show(t.studio.toast.elementDeleted, 'info');
  }

  function changeZ(direction: 1 | -1) {
    if (!selected || !slide.elements) return;
    const ordered = [...slide.elements].sort((a, b) => a.z - b.z);
    const at = ordered.findIndex((item) => item.id === selected.id);
    const other = ordered[at + direction];
    if (!other) return;
    const next = ordered.map((item) => {
      if (item.id === selected.id) return { ...item, z: other.z };
      if (item.id === other.id) return { ...item, z: selected.z };
      return item;
    });
    updateSlide((current) => ({ ...current, elements: next }));
  }

  function nudge(dx: number, dy: number) {
    if (!selected) return;
    updateElement(ensureWithinSlide({ ...selected, x: selected.x + dx, y: selected.y + dy }));
  }

  function align(kind: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') {
    if (!selected) return;
    const x = kind === 'left' ? 0 : kind === 'center' ? (SLIDE_WIDTH - selected.w) / 2 : kind === 'right' ? SLIDE_WIDTH - selected.w : selected.x;
    const y = kind === 'top' ? 0 : kind === 'middle' ? (SLIDE_HEIGHT - selected.h) / 2 : kind === 'bottom' ? SLIDE_HEIGHT - selected.h : selected.y;
    updateElement(ensureWithinSlide({ ...selected, x, y }));
  }

  /** One-tap "dead centre of the slide" — the most used alignment in a deck. */
  function centerOnSlide() {
    if (!selected) return;
    updateElement(
      ensureWithinSlide({
        ...selected,
        x: (SLIDE_WIDTH - selected.w) / 2,
        y: (SLIDE_HEIGHT - selected.h) / 2,
      }),
    );
  }

  // --- Format painter ---------------------------------------------------
  function copyStyle() {
    if (!selected) return;
    const keys = [...BASE_STYLE_KEYS, ...(STYLE_KEYS[selected.type] ?? [])];
    const props: Record<string, unknown> = {};
    keys.forEach((key) => {
      props[key] = (selected as unknown as Record<string, unknown>)[key];
    });
    setStyleBuffer({ type: selected.type, props });
    toast.show(t.studio.toast.styleCopied, 'success');
  }

  function pasteStyle() {
    if (!selected || !styleBuffer) return;
    // Cross-type pastes only transfer the shared base properties.
    const keys =
      styleBuffer.type === selected.type
        ? [...BASE_STYLE_KEYS, ...(STYLE_KEYS[selected.type] ?? [])]
        : BASE_STYLE_KEYS;
    const patch: Record<string, unknown> = { ...selected };
    keys.forEach((key) => {
      if (key in styleBuffer.props) patch[key] = styleBuffer.props[key];
    });
    updateElement(patch as unknown as SlideElement);
    toast.show(t.studio.toast.stylePasted, 'success');
  }

  // --- Slide-level operations -------------------------------------------
  function addSlide() {
    const id = Math.max(0, ...draft.slides.map((item) => item.id)) + 1;
    const created = blankSlide(id, t.studio.preview.newSlideTitle, draft.theme);
    const next: GeneratedDeck = { ...draft, slides: [...draft.slides, created] };
    applyChange(next);
    onSelectSlide(draft.slides.length);
    setSelectedId(null);
    toast.show(t.studio.toast.slideAdded, 'success');
  }

  function duplicateSlide() {
    if (!slide) return;
    const copy: GeneratedSlide = {
      ...structuredClone(slide),
      id: Math.max(0, ...draft.slides.map((item) => item.id)) + 1,
      elements: (slide.elements ?? []).map((element) => ({ ...structuredClone(element), id: newSlideElementId() })),
    };
    const slides = [...draft.slides];
    slides.splice(safeIndex + 1, 0, copy);
    applyChange({ ...draft, slides });
    onSelectSlide(safeIndex + 1);
    setSelectedId(null);
    toast.show(t.studio.toast.slideDuplicated, 'success');
  }

  function deleteSlide() {
    if (draft.slides.length <= 1) return;
    const slides = draft.slides.filter((_, index) => index !== safeIndex);
    applyChange({ ...draft, slides });
    onSelectSlide(Math.max(0, safeIndex - 1));
    setSelectedId(null);
    toast.show(t.studio.toast.slideDeleted, 'info');
  }

  /** Slide-sorter reorder: swap a slide with its neighbour and follow it. */
  function moveSlide(index: number, delta: 1 | -1) {
    const target = index + delta;
    if (target < 0 || target >= draft.slides.length) return;
    const slides = [...draft.slides];
    const [moved] = slides.splice(index, 1);
    slides.splice(target, 0, moved);
    applyChange({ ...draft, slides });
    onSelectSlide(target);
    setSelectedId(null);
  }

  async function addImageFile(file: File | undefined) {
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const compressed = await compressImage(file, 1280, 0.8);
      addElement(createImageElement(await blobToBase64(compressed)));
    } catch {
      toast.show(t.studio.errors.photoNoteError, 'error');
    }
  }

  /** Nano Banana: illustrate the current slide from its own title/bullets. */
  async function generateAiImage() {
    if (aiImageBusy || !slide) return;
    if (activeProvider !== 'gemini') {
      toast.show(t.studio.errors.aiImageGemini, 'error');
      return;
    }
    setAiImageBusy(true);
    try {
      const key = await getKey('gemini');
      const result = await generateSlideImage(
        slideImagePrompt(slide.title, slide.bullets),
        { key },
      );
      addElement(createImageElement(`data:${result.mime};base64,${result.base64}`));
      toast.show(t.studio.toast.aiImageDone, 'success');
    } catch (error) {
      const message = error instanceof Error && error.message.trim()
        ? error.message.trim()
        : t.studio.errors.aiImageFailed;
      toast.show(message, 'error');
    } finally {
      setAiImageBusy(false);
    }
  }

  function setBackground(kind: 'solid' | 'gradient', color: string, color2?: string, vertical = true) {
    updateSlide((current) => ({ ...current, background: { kind, color, color2, vertical } }));
  }

  function applyLayout(preset: LayoutPreset) {
    updateSlide((current) => ({ ...current, elements: buildLayoutPresetElements(current, preset, draft) }));
    setSelectedId(null);
    toast.show(t.studio.toast.layoutApplied, 'success');
  }

  function setTransition(value: SlideTransition) {
    updateSlide((current) => ({ ...current, transition: value }));
  }

  // --- Command palette (Tell Me) -----------------------------------------
  const commands: EditorCommand[] = [
    { id: 'add-slide', label: t.studio.editor.addSlide, keywords: 'slide new page add', icon: <Plus className="size-4" />, run: addSlide },
    { id: 'duplicate-slide', label: t.studio.editor.duplicateSlide, keywords: 'slide copy duplicate', icon: <Copy className="size-4" />, run: duplicateSlide },
    { id: 'delete-slide', label: t.studio.editor.deleteSlide, keywords: 'slide remove delete', icon: <Trash2 className="size-4" />, disabled: draft.slides.length <= 1, run: deleteSlide },
    { id: 'sorter', label: t.studio.editor.sorter, keywords: 'sorter grid overview reorder slides', icon: <LayoutGrid className="size-4" />, run: () => setSorterOpen(true) },
    { id: 'add-text', label: t.studio.editor.addText, keywords: 'text textbox write heading', icon: <Type className="size-4" />, run: () => addElement(createTextElement(draft)) },
    { id: 'add-image', label: t.studio.editor.addImage, keywords: 'image photo picture upload', icon: <ImagePlus className="size-4" />, run: () => imageInputRef.current?.click() },
    { id: 'ai-image', label: t.studio.editor.aiImage, keywords: 'ai generate image picture gemini', icon: <Sparkles className="size-4" />, disabled: aiImageBusy, run: () => void generateAiImage() },
    { id: 'add-shape', label: t.studio.editor.addShape, keywords: 'shape rectangle circle arrow insert', icon: <Shapes className="size-4" />, run: () => setPanel('add') },
    { id: 'add-icon', label: t.studio.editor.addIcon, keywords: 'icon sticker library insert', icon: <Sticker className="size-4" />, run: () => setPanel('icons') },
    { id: 'background', label: t.studio.editor.background, keywords: 'slide background color gradient', icon: <Layers className="size-4" />, run: () => setPanel('background') },
    { id: 'layout', label: t.studio.editor.applyLayout, keywords: 'layout preset template title columns', icon: <LayoutTemplate className="size-4" />, run: () => setPanel('layout') },
    { id: 'transition', label: t.studio.editor.transition, keywords: 'transition animation fade slide zoom', icon: <Play className="size-4" />, run: () => setPanel('transition') },
    { id: 'undo', label: t.studio.editor.undo, keywords: 'undo revert', hint: 'Ctrl+Z', icon: <Undo2 className="size-4" />, disabled: !undoStack.length, run: undo },
    { id: 'redo', label: t.studio.editor.redo, keywords: 'redo restore', hint: 'Ctrl+Shift+Z', icon: <Redo2 className="size-4" />, disabled: !redoStack.length, run: redo },
    { id: 'duplicate-element', label: t.studio.editor.duplicate, keywords: 'duplicate copy element object', hint: 'Ctrl+D', icon: <Copy className="size-4" />, disabled: !selected, run: duplicateElement },
    { id: 'delete-element', label: t.studio.editor.delete, keywords: 'delete remove element object', hint: 'Del', icon: <Trash2 className="size-4" />, disabled: !selected, run: deleteElement },
    { id: 'bring-forward', label: t.studio.editor.bringForward, keywords: 'layer forward front z-order', icon: <ChevronUp className="size-4" />, disabled: !selected, run: () => changeZ(1) },
    { id: 'send-backward', label: t.studio.editor.sendBackward, keywords: 'layer backward back z-order', icon: <ChevronDown className="size-4" />, disabled: !selected, run: () => changeZ(-1) },
    { id: 'center', label: t.studio.editor.centerSlide, keywords: 'center middle align slide', icon: <Crosshair className="size-4" />, disabled: !selected, run: centerOnSlide },
    { id: 'align-left', label: t.studio.editor.alignLeft, keywords: 'align left position', icon: <AlignLeft className="size-4" />, disabled: !selected, run: () => align('left') },
    { id: 'align-center', label: t.studio.editor.alignCenter, keywords: 'align center middle position', icon: <AlignCenter className="size-4" />, disabled: !selected, run: () => align('center') },
    { id: 'align-right', label: t.studio.editor.alignRight, keywords: 'align right position', icon: <AlignRight className="size-4" />, disabled: !selected, run: () => align('right') },
    { id: 'copy-style', label: t.studio.editor.copyStyle, keywords: 'format painter copy style', icon: <Paintbrush className="size-4" />, disabled: !selected, run: copyStyle },
    { id: 'paste-style', label: t.studio.editor.pasteStyle, keywords: 'format painter paste style', icon: <ClipboardPaste className="size-4" />, disabled: !selected || !styleBuffer, run: pasteStyle },
    { id: 'save', label: t.studio.editor.saveBack, keywords: 'save back preview done', hint: 'Ctrl+S', icon: <Save className="size-4" />, run: () => onSave(draft, safeIndex) },
  ];

  // Editor keyboard shortcuts. Rebound every render so handlers always see
  // the current draft/selection; typing in a field never triggers shortcuts
  // (except Ctrl/Cmd+K, which toggles the palette from anywhere).
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      if (mod && key === 'k') {
        event.preventDefault();
        setPaletteOpen((open) => !open);
        return;
      }
      if (paletteOpen) return;
      if (sorterOpen) {
        if (event.key === 'Escape') setSorterOpen(false);
        return;
      }
      const target = event.target as HTMLElement | null;
      const editing = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable),
      );
      if (editing) return;
      if (mod && key === 'z' && !event.shiftKey) {
        event.preventDefault();
        undo();
      } else if (mod && ((key === 'z' && event.shiftKey) || key === 'y')) {
        event.preventDefault();
        redo();
      } else if (mod && key === 's') {
        event.preventDefault();
        onSave(draft, safeIndex);
      } else if (mod && key === 'd' && selected) {
        event.preventDefault();
        duplicateElement();
      } else if ((event.key === 'Delete' || event.key === 'Backspace') && selected) {
        event.preventDefault();
        deleteElement();
      } else if (selected && event.key.startsWith('Arrow')) {
        event.preventDefault();
        const step = event.shiftKey ? 10 : 2;
        nudge(
          event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0,
          event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0,
        );
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!slide) return null;

  // --- Property panel ---------------------------------------------------
  const hasShadow = Boolean(selected && 'shadow' in selected && selected.shadow);

  const commonStyleFields = (
    <>
      <div className="grid grid-cols-2 gap-2">
        <RangeField
          label={`${t.studio.editor.opacity} · ${selected ? Math.round(selected.opacity ?? 100) : 100}%`}
          min={0}
          max={100}
          value={selected?.opacity ?? 100}
          onChange={(value) => selected && updateElement({ ...selected, opacity: value })}
        />
        <RangeField
          label={`${t.studio.editor.rotation} · ${selected?.rotation ?? 0}°`}
          min={0}
          max={360}
          value={selected?.rotation ?? 0}
          onChange={(value) => selected && updateElement({ ...selected, rotation: value })}
        />
      </div>

      <div>
        <p className="mb-1 text-[11px] font-semibold text-ink">{t.studio.editor.transform}</p>
        <div className="flex flex-wrap gap-1">
          <IconButton
            label={t.studio.editor.flipH}
            variant={selected?.flipH ? 'primary' : 'secondary'}
            className="size-9"
            disabled={!selected}
            onClick={() => selected && updateElement({ ...selected, flipH: !selected.flipH })}
          >
            <ArrowLeftRight className="size-4" />
          </IconButton>
          <IconButton
            label={t.studio.editor.flipV}
            variant={selected?.flipV ? 'primary' : 'secondary'}
            className="size-9"
            disabled={!selected}
            onClick={() => selected && updateElement({ ...selected, flipV: !selected.flipV })}
          >
            <ArrowUpDown className="size-4" />
          </IconButton>
          <IconButton
            label={t.studio.editor.centerSlide}
            className="size-9"
            variant="secondary"
            disabled={!selected}
            onClick={centerOnSlide}
          >
            <Crosshair className="size-4" />
          </IconButton>
        </div>
      </div>

      {hasShadow ? (
        <RangeField
          label={`${t.studio.editor.shadowBlur} · ${selected?.shadowBlur ?? 24}`}
          min={0}
          max={64}
          value={selected?.shadowBlur ?? 24}
          onChange={(value) => selected && updateElement({ ...selected, shadowBlur: value })}
        />
      ) : null}

      <label className="flex items-center gap-2 text-[12px] font-semibold text-ink">
        <input
          type="checkbox"
          checked={Boolean(selected?.locked)}
          onChange={(event) => selected && updateElement({ ...selected, locked: event.target.checked })}
        />
        <Lock className="size-3.5" />
        {t.studio.editor.locked}
      </label>
    </>
  );

  const propertyPanel = selected ? (
    <div className="space-y-3">
      {selected.type === 'text' ? (
        <>
          <label className="block text-[12px] font-semibold text-ink">{t.studio.preview.notes}</label>
          <textarea
            value={(selected as TextSlideElement).text}
            onChange={(event) => updateElement({ ...selected, text: event.target.value } as TextSlideElement)}
            rows={3}
            className="w-full resize-y rounded-xl border border-slate-200 p-2 text-[12px] outline-none focus:border-iris/50"
          />
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1 block text-[12px] font-semibold text-ink">{t.studio.editor.fontFamily}</span>
              <select
                value={(selected as TextSlideElement).fontFamily}
                onChange={(event) => updateElement({ ...selected, fontFamily: event.target.value } as TextSlideElement)}
                className="w-full rounded-xl border border-slate-200 bg-white p-2 text-[12px] outline-none"
              >
                {FONT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-[12px] font-semibold text-ink">{t.studio.editor.fontSize}</span>
              <input
                type="number"
                min={8}
                max={140}
                value={(selected as TextSlideElement).fontSize}
                onChange={(event) => updateElement({ ...selected, fontSize: Number(event.target.value) } as TextSlideElement)}
                className="w-full rounded-xl border border-slate-200 p-2 text-[12px] outline-none"
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-1">
            <IconButton label={t.studio.editor.bold} variant={(selected as TextSlideElement).bold ? 'primary' : 'secondary'} className="size-9" onClick={() => updateElement({ ...selected, bold: !(selected as TextSlideElement).bold } as TextSlideElement)}><Bold className="size-4" /></IconButton>
            <IconButton label={t.studio.editor.italic} variant={(selected as TextSlideElement).italic ? 'primary' : 'secondary'} className="size-9" onClick={() => updateElement({ ...selected, italic: !(selected as TextSlideElement).italic } as TextSlideElement)}><Italic className="size-4" /></IconButton>
            <IconButton label={t.studio.editor.underline} variant={(selected as TextSlideElement).underline ? 'primary' : 'secondary'} className="size-9" onClick={() => updateElement({ ...selected, underline: !(selected as TextSlideElement).underline } as TextSlideElement)}><Underline className="size-4" /></IconButton>
            {(['left', 'center', 'right'] as TextAlign[]).map((align) => (
              <IconButton key={align} label={t.studio.editor[align === 'left' ? 'alignLeft' : align === 'center' ? 'alignCenter' : 'alignRight']} variant={(selected as TextSlideElement).align === align ? 'primary' : 'secondary'} className="size-9" onClick={() => updateElement({ ...selected, align } as TextSlideElement)}>
                {align === 'left' ? <AlignLeft className="size-4" /> : align === 'center' ? <AlignCenter className="size-4" /> : <AlignRight className="size-4" />}
              </IconButton>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <SelectField
              label={t.studio.editor.listStyle}
              value={(selected as TextSlideElement).listStyle ?? 'none'}
              onChange={(event) => updateElement({ ...selected, listStyle: event.target.value as TextListStyle } as TextSlideElement)}
              options={[
                { value: 'none', label: t.studio.editor.listNone },
                { value: 'bullet', label: t.studio.editor.listBullet },
                { value: 'numbered', label: t.studio.editor.listNumbered },
              ]}
            />
            <SelectField
              label={t.studio.editor.valign}
              value={(selected as TextSlideElement).valign ?? 'top'}
              onChange={(event) => updateElement({ ...selected, valign: event.target.value as VerticalAlign } as TextSlideElement)}
              options={[
                { value: 'top', label: t.studio.editor.valignTop },
                { value: 'middle', label: t.studio.editor.valignMiddle },
                { value: 'bottom', label: t.studio.editor.valignBottom },
              ]}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <RangeField
              label={`${t.studio.editor.padding} · ${selected.padding ?? 0}`}
              min={0}
              max={64}
              value={(selected as TextSlideElement).padding ?? 0}
              onChange={(value) => updateElement({ ...selected, padding: value } as TextSlideElement)}
            />
            <RangeField
              label={`${t.studio.editor.letterSpacing} · ${selected.letterSpacing ?? 0}`}
              min={-4}
              max={16}
              value={(selected as TextSlideElement).letterSpacing ?? 0}
              onChange={(value) => updateElement({ ...selected, letterSpacing: value } as TextSlideElement)}
            />
          </div>
          <ColorField label={t.studio.editor.color} value={(selected as TextSlideElement).color} onChange={(color) => updateElement({ ...selected, color } as TextSlideElement)} />
          <ColorField label={t.studio.editor.textBackground} value={(selected as TextSlideElement).backgroundColor ?? ''} onChange={(backgroundColor) => updateElement({ ...selected, backgroundColor } as TextSlideElement)} allowClear clearLabel={t.common.clear} />
        </>
      ) : null}

      {selected.type === 'shape' ? (
        <>
          <label className="block text-[12px] font-semibold text-ink">{t.studio.editor.shapeText}</label>
          <input
            value={(selected as ShapeSlideElement).text}
            onChange={(event) => updateElement({ ...selected, text: event.target.value } as ShapeSlideElement)}
            className="w-full rounded-xl border border-slate-200 p-2 text-[12px] outline-none"
          />
          <ColorField label={t.studio.editor.fill} value={(selected as ShapeSlideElement).fill} onChange={(fill) => updateElement({ ...selected, fill } as ShapeSlideElement)} />
          <ColorField label={t.studio.editor.stroke} value={(selected as ShapeSlideElement).stroke} onChange={(stroke) => updateElement({ ...selected, stroke } as ShapeSlideElement)} />
          <div className="grid grid-cols-2 gap-2">
            <RangeField
              label={`${t.studio.editor.strokeWidth} · ${selected.strokeWidth ?? 1}`}
              min={0}
              max={12}
              value={(selected as ShapeSlideElement).strokeWidth}
              onChange={(value) => updateElement({ ...selected, strokeWidth: value } as ShapeSlideElement)}
            />
            <RangeField
              label={`${t.studio.editor.fontSize} · ${(selected as ShapeSlideElement).textSize}`}
              min={8}
              max={96}
              value={(selected as ShapeSlideElement).textSize}
              onChange={(value) => updateElement({ ...selected, textSize: value } as ShapeSlideElement)}
            />
          </div>
          <SelectField
            label={t.studio.editor.borderStyle}
            value={(selected as ShapeSlideElement).borderStyle ?? 'solid'}
            onChange={(event) => updateElement({ ...selected, borderStyle: event.target.value as 'solid' | 'dashed' | 'dotted' } as ShapeSlideElement)}
            options={[
              { value: 'solid', label: t.studio.editor.borderSolid },
              { value: 'dashed', label: t.studio.editor.borderDashed },
              { value: 'dotted', label: t.studio.editor.borderDotted },
            ]}
          />
          {['rect', 'roundRect'].includes((selected as ShapeSlideElement).shape) ? (
            <RangeField
              label={`${t.studio.editor.borderRadius} · ${(selected as ShapeSlideElement).radius ?? 0}`}
              min={0}
              max={120}
              value={(selected as ShapeSlideElement).radius ?? 0}
              onChange={(value) => updateElement({ ...selected, radius: value } as ShapeSlideElement)}
            />
          ) : null}
          <label className="flex items-center gap-2 text-[12px] font-semibold text-ink">
            <input
              type="checkbox"
              checked={Boolean((selected as ShapeSlideElement).shadow)}
              onChange={(event) => updateElement({ ...selected, shadow: event.target.checked } as ShapeSlideElement)}
            />
            {t.studio.editor.shadow}
          </label>
        </>
      ) : null}

      {selected.type === 'image' ? (
        <>
          <SelectField
            label={t.studio.editor.objectFit}
            value={(selected as ImageSlideElement).objectFit}
            onChange={(event) => updateElement({ ...selected, objectFit: event.target.value as 'cover' | 'contain' } as ImageSlideElement)}
            options={[
              { value: 'cover', label: t.studio.editor.fitCover },
              { value: 'contain', label: t.studio.editor.fitContain },
            ]}
          />
          <RangeField
            label={`${t.studio.editor.borderRadius} · ${(selected as ImageSlideElement).borderRadius}`}
            min={0}
            max={200}
            value={(selected as ImageSlideElement).borderRadius}
            onChange={(value) => updateElement({ ...selected, borderRadius: value } as ImageSlideElement)}
          />
          <SelectField
            label={t.studio.editor.borderStyle}
            value={(selected as ImageSlideElement).borderStyle ?? 'solid'}
            onChange={(event) => updateElement({ ...selected, borderStyle: event.target.value as 'solid' | 'dashed' | 'dotted' | undefined } as ImageSlideElement)}
            options={[
              { value: 'solid', label: t.studio.editor.borderSolid },
              { value: 'dashed', label: t.studio.editor.borderDashed },
              { value: 'dotted', label: t.studio.editor.borderDotted },
            ]}
          />
          <ColorField label={t.studio.editor.stroke} value={(selected as ImageSlideElement).stroke ?? '#0F172A'} onChange={(stroke) => updateElement({ ...selected, stroke } as ImageSlideElement)} />
          <label className="flex items-center gap-2 text-[12px] font-semibold text-ink">
            <input
              type="checkbox"
              checked={Boolean((selected as ImageSlideElement).shadow)}
              onChange={(event) => updateElement({ ...selected, shadow: event.target.checked } as ImageSlideElement)}
            />
            {t.studio.editor.shadow}
          </label>
        </>
      ) : null}

      {selected.type === 'icon' ? (
        <>
          <ColorField label={t.studio.editor.color} value={(selected as IconSlideElement).color} onChange={(color) => updateElement({ ...selected, color } as IconSlideElement)} />
          <RangeField
            label={`${t.studio.editor.strokeWidth} · ${(selected as IconSlideElement).strokeWidth}`}
            min={0.5}
            max={6}
            step={0.5}
            value={(selected as IconSlideElement).strokeWidth}
            onChange={(value) => updateElement({ ...selected, strokeWidth: value } as IconSlideElement)}
          />
          <label className="flex items-center gap-2 text-[12px] font-semibold text-ink">
            <input
              type="checkbox"
              checked={Boolean((selected as IconSlideElement).shadow)}
              onChange={(event) => updateElement({ ...selected, shadow: event.target.checked } as IconSlideElement)}
            />
            {t.studio.editor.shadow}
          </label>
        </>
      ) : null}

      {selected.type === 'table' ? (
        <>
          <label className="block text-[12px] font-semibold text-ink">{t.studio.editor.rows}</label>
          <textarea
            value={(selected as TableSlideElement).rows.map((row) => row.join(' | ')).join('\n')}
            onChange={(event) => updateElement({
              ...selected,
              rows: event.target.value.split('\n').map((line) => line.split('|').map((cell) => cell.trim())),
            } as TableSlideElement)}
            rows={5}
            className="w-full resize-y rounded-xl border border-slate-200 p-2 font-mono text-[11px] outline-none"
          />
          <ColorField label={t.studio.editor.color} value={(selected as TableSlideElement).borderColor} onChange={(borderColor) => updateElement({ ...selected, borderColor } as TableSlideElement)} />
        </>
      ) : null}

      {selected.type === 'chart' ? (
        <>
          <label className="block text-[12px] font-semibold text-ink">{t.studio.editor.labels}</label>
          <textarea value={(selected as ChartSlideElement).labels.join('\n')} onChange={(event) => updateElement({ ...selected, labels: event.target.value.split('\n') } as ChartSlideElement)} rows={4} className="w-full rounded-xl border border-slate-200 p-2 text-[12px] outline-none" />
          <label className="block text-[12px] font-semibold text-ink">{t.studio.editor.values}</label>
          <textarea value={(selected as ChartSlideElement).values.join('\n')} onChange={(event) => updateElement({ ...selected, values: event.target.value.split('\n').map(Number).filter((value) => Number.isFinite(value)) } as ChartSlideElement)} rows={4} className="w-full rounded-xl border border-slate-200 p-2 text-[12px] outline-none" />
          <SelectField label={t.studio.editor.chartType} value={(selected as ChartSlideElement).chart} onChange={(event) => updateElement({ ...selected, chart: event.target.value as ChartKind } as ChartSlideElement)} options={[
            { value: 'bar', label: t.studio.editor.bar },
            { value: 'line', label: t.studio.editor.line },
            { value: 'pie', label: t.studio.editor.pie },
          ]} />
        </>
      ) : null}

      <div className="border-t border-slate-200 pt-3">{commonStyleFields}</div>

      <div className="flex flex-wrap gap-1 border-t border-slate-200 pt-3">
        <IconButton label={t.studio.editor.copyStyle} variant={styleBuffer ? 'primary' : 'secondary'} className="size-9" onClick={copyStyle}><Paintbrush className="size-4" /></IconButton>
        <IconButton label={t.studio.editor.pasteStyle} variant="secondary" className="size-9" disabled={!styleBuffer} onClick={pasteStyle}><ClipboardPaste className="size-4" /></IconButton>
        <IconButton label={t.studio.editor.duplicate} variant="secondary" className="size-9" onClick={duplicateElement}><Copy className="size-4" /></IconButton>
        <IconButton label={t.studio.editor.bringForward} variant="secondary" className="size-9" onClick={() => changeZ(1)}><ChevronUp className="size-4" /></IconButton>
        <IconButton label={t.studio.editor.sendBackward} variant="secondary" className="size-9" onClick={() => changeZ(-1)}><ChevronDown className="size-4" /></IconButton>
        <IconButton label={t.studio.editor.delete} variant="secondary" className="size-9 text-danger" onClick={deleteElement}><Trash2 className="size-4" /></IconButton>
      </div>
    </div>
  ) : null;

  // --- Add panel: 30+ shapes grouped by category -------------------------
  const addPanel = (
    <div className="space-y-4">
      {SHAPE_CATEGORY_ORDER.map((category) => (
        <div key={category}>
          <p className="mb-2 text-[12px] font-semibold text-ink">{t.studio.editor.shapeCategories[category]}</p>
          <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-6">
            {SHAPE_CATEGORIES[category].map((kind) => (
              <button
                key={kind}
                type="button"
                title={t.studio.editor.shapes[kind]}
                aria-label={t.studio.editor.shapes[kind]}
                onClick={() => addElement(createShapeElement(draft, kind))}
                className="flex aspect-square flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-1.5 text-[9px] text-muted transition-colors hover:border-iris hover:text-iris"
              >
                <svg viewBox="0 0 100 100" className="size-7" aria-hidden="true">
                  <path d={shapePath(kind)} fill="currentColor" fillRule={shapeFillRule(kind)} />
                </svg>
              </button>
            ))}
          </div>
        </div>
      ))}
      <div>
        <p className="mb-2 text-[12px] font-semibold text-ink">{t.studio.editor.addTable}</p>
        <div className="flex items-center gap-2">
          <NumberField label={t.studio.editor.rows} value={tableRows} onChange={setTableRows} />
          <NumberField label={t.studio.editor.columns} value={tableColumns} onChange={setTableColumns} />
          <Button size="sm" onClick={() => addElement(createTableElement(draft, tableRows, tableColumns))}>{t.studio.editor.create}</Button>
        </div>
      </div>
      <div>
        <p className="mb-2 text-[12px] font-semibold text-ink">{t.studio.editor.addChart}</p>
        <textarea value={chartLabels} onChange={(event) => setChartLabels(event.target.value)} rows={3} placeholder={t.studio.editor.labels} className="w-full rounded-xl border border-slate-200 p-2 text-[12px] outline-none" />
        <textarea value={chartValues} onChange={(event) => setChartValues(event.target.value)} rows={3} placeholder={t.studio.editor.values} className="mt-2 w-full rounded-xl border border-slate-200 p-2 text-[12px] outline-none" />
        <div className="mt-2 flex items-center gap-2">
          <SelectField label={t.studio.editor.chartType} value={chartKind} onChange={(event) => setChartKind(event.target.value as ChartKind)} options={[
            { value: 'bar', label: t.studio.editor.bar },
            { value: 'line', label: t.studio.editor.line },
            { value: 'pie', label: t.studio.editor.pie },
          ]} />
          <Button size="sm" onClick={() => addElement(createChartElement(
            draft,
            chartLabels.split('\n').filter(Boolean),
            chartValues.split('\n').map(Number).filter((value) => Number.isFinite(value)),
            chartKind,
          ))}>{t.studio.editor.create}</Button>
        </div>
      </div>
    </div>
  );

  // --- Icon / sticker library -------------------------------------------
  const iconPanel = (
    <div className="space-y-3">
      <div className="no-scrollbar flex gap-1 overflow-x-auto pb-1">
        {ICON_CATEGORY_ORDER.map((category) => (
          <Button
            key={category}
            size="sm"
            variant={iconCategory === category ? 'primary' : 'secondary'}
            onClick={() => setIconCategory(category)}
          >
            {t.studio.editor.iconCategories[category]}
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-6">
        {ICON_CATEGORIES[iconCategory].map((icon) => (
          <button
            key={icon.id}
            type="button"
            title={icon.label}
            aria-label={icon.label}
            onClick={() => addElement(createIconElement(draft, icon.id))}
            className="flex aspect-square items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-ink transition-colors hover:border-iris hover:text-iris"
          >
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {icon.node.map(([tag, attrs], index) => {
                const { key: _key, ...rest } = attrs as Record<string, unknown>;
                const Tag = tag as 'path';
                return <Tag key={index} {...(rest as Record<string, string | number>)} />;
              })}
            </svg>
          </button>
        ))}
      </div>
    </div>
  );

  // --- Apply layout drawer ----------------------------------------------
  const layoutPanel = (
    <div className="grid grid-cols-2 gap-2">
      {(['blank', 'title', 'twoColumn', 'comparison', 'kpi', 'timeline', 'arrowFlow', 'pyramid', 'table', 'chart'] as LayoutPreset[]).map((preset) => (
        <button
          key={preset}
          type="button"
          onClick={() => applyLayout(preset)}
          className="rounded-xl border border-slate-200 bg-white p-3 text-left text-[12px] font-semibold text-ink transition-colors hover:border-iris hover:text-iris"
        >
          <LayoutTemplate className="mb-1.5 size-4 text-iris" />
          {t.studio.editor.layouts[preset]}
        </button>
      ))}
    </div>
  );

  // --- Transitions --------------------------------------------------------
  const transitionPanel = (
    <div className="grid grid-cols-2 gap-2">
      {(['none', 'fade', 'slide', 'zoom'] as SlideTransition[]).map((value) => (
        <button
          key={value}
          type="button"
          onClick={() => setTransition(value)}
          className={`rounded-xl border p-3 text-left text-[12px] font-semibold transition-colors ${
            (slide.transition ?? 'none') === value ? 'border-iris bg-iris/5 text-iris' : 'border-slate-200 bg-white text-ink hover:border-iris'
          }`}
        >
          <Play className="mb-1.5 size-4" />
          {t.studio.editor.transitions[value]}
        </button>
      ))}
    </div>
  );

  const backgroundPanel = (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Button variant={slide.background?.kind === 'solid' ? 'primary' : 'secondary'} size="sm" onClick={() => setBackground('solid', slide.background?.color ?? '#FFFFFF')}>{t.studio.editor.solid}</Button>
        <Button variant={slide.background?.kind === 'gradient' ? 'primary' : 'secondary'} size="sm" onClick={() => setBackground('gradient', slide.background?.color ?? '#FFFFFF', slide.background?.color2 ?? '#E0E7FF')}>{t.studio.editor.gradient}</Button>
      </div>
      <ColorField label={t.studio.editor.color} value={slide.background?.color ?? '#FFFFFF'} onChange={(color) => setBackground(slide.background?.kind ?? 'solid', color, slide.background?.color2)} />
      {slide.background?.kind === 'gradient' ? (
        <>
          <ColorField label={t.studio.editor.secondColor} value={slide.background.color2 ?? '#E0E7FF'} onChange={(color2) => setBackground('gradient', slide.background?.color ?? '#FFFFFF', color2, slide.background?.vertical !== false)} />
          <label className="flex items-center gap-2 text-[12px] font-semibold text-ink">
            <input type="checkbox" checked={slide.background.vertical !== false} onChange={(event) => setBackground('gradient', slide.background?.color ?? '#FFFFFF', slide.background?.color2, event.target.checked)} />
            {t.studio.editor.vertical}
          </label>
        </>
      ) : null}
    </div>
  );

  const panelTitle =
    panel === 'add'
      ? t.studio.editor.addShape
      : panel === 'icons'
        ? t.studio.editor.iconLibrary
        : panel === 'background'
          ? t.studio.editor.background
          : panel === 'layout'
            ? t.studio.editor.applyLayout
            : panel === 'transition'
              ? t.studio.editor.transition
              : selected
                ? t.studio.editor.title
                : t.studio.editor.selectHint;

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-slate-100">
      <header className="shrink-0 border-b border-slate-200 bg-white px-3 py-2 sm:px-5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="truncate text-[15px] font-semibold text-ink">{t.studio.editor.title} · {slide.title}</h1>
            <p className="hidden truncate text-[11px] text-muted sm:block">{t.studio.editor.subtitle}</p>
          </div>
          <div className="flex items-center gap-1">
            <IconButton label={t.studio.editor.commandPalette} variant="secondary" className="size-9" onClick={() => setPaletteOpen(true)}><Search className="size-4" /></IconButton>
            <IconButton label={t.studio.editor.undo} variant="secondary" className="size-9" disabled={!undoStack.length} onClick={undo}><Undo2 className="size-4" /></IconButton>
            <IconButton label={t.studio.editor.redo} variant="secondary" className="size-9" disabled={!redoStack.length} onClick={redo}><Redo2 className="size-4" /></IconButton>
            <IconButton label={t.studio.slideshow.exit} variant="secondary" className="size-9" onClick={onExit}><X className="size-4" /></IconButton>
            <Button size="sm" leadingIcon={<Save className="size-3.5" />} onClick={() => onSave(draft, safeIndex)}>{t.studio.editor.saveBack}</Button>
          </div>
        </div>
        <div className="no-scrollbar mt-2 flex gap-1 overflow-x-auto pb-1">
          <Button variant={panel === 'add' ? 'primary' : 'secondary'} size="sm" leadingIcon={<Plus className="size-3.5" />} onClick={() => setPanel(panel === 'add' ? null : 'add')}>{t.studio.editor.addShape}</Button>
          <Button variant={panel === 'icons' ? 'primary' : 'secondary'} size="sm" leadingIcon={<Sticker className="size-3.5" />} onClick={() => setPanel(panel === 'icons' ? null : 'icons')}>{t.studio.editor.addIcon}</Button>
          <Button variant="secondary" size="sm" leadingIcon={<Type className="size-3.5" />} onClick={() => addElement(createTextElement(draft))}>{t.studio.editor.addText}</Button>
          <Button variant="secondary" size="sm" leadingIcon={<ImagePlus className="size-3.5" />} onClick={() => imageInputRef.current?.click()}>{t.studio.editor.addImage}</Button>
          <Button variant="secondary" size="sm" loading={aiImageBusy} loadingLabel={t.studio.editor.aiImageBusy} leadingIcon={<Sparkles className="size-3.5" />} onClick={() => void generateAiImage()}>{t.studio.editor.aiImage}</Button>
          <Button variant={panel === 'background' ? 'primary' : 'secondary'} size="sm" leadingIcon={<Layers className="size-3.5" />} onClick={() => setPanel(panel === 'background' ? null : 'background')}>{t.studio.editor.background}</Button>
          <Button variant={panel === 'layout' ? 'primary' : 'secondary'} size="sm" leadingIcon={<LayoutTemplate className="size-3.5" />} onClick={() => setPanel(panel === 'layout' ? null : 'layout')}>{t.studio.editor.applyLayout}</Button>
          <Button variant={panel === 'transition' ? 'primary' : 'secondary'} size="sm" leadingIcon={<Play className="size-3.5" />} onClick={() => setPanel(panel === 'transition' ? null : 'transition')}>{t.studio.editor.transition}</Button>
          <Button variant="secondary" size="sm" leadingIcon={<LayoutGrid className="size-3.5" />} onClick={() => setSorterOpen(true)}>{t.studio.editor.sorter}</Button>
          <span className="mx-1 w-px shrink-0 bg-slate-200" />
          <IconButton label={t.studio.editor.guides.safe} variant={guides.safe ? 'primary' : 'secondary'} className="size-8 shrink-0" onClick={() => setGuides((current) => ({ ...current, safe: !current.safe }))}><Frame className="size-3.5" /></IconButton>
          <IconButton label={t.studio.editor.guides.grid} variant={guides.grid ? 'primary' : 'secondary'} className="size-8 shrink-0" onClick={() => setGuides((current) => ({ ...current, grid: !current.grid }))}><Grid3x3 className="size-3.5" /></IconButton>
          <IconButton label={t.studio.editor.guides.snap} variant={guides.snap ? 'primary' : 'secondary'} className="size-8 shrink-0" onClick={() => setGuides((current) => ({ ...current, snap: !current.snap }))}><Shapes className="size-3.5" /></IconButton>
          <IconButton label={t.studio.editor.guides.magnetic} variant={guides.magnetic ? 'primary' : 'secondary'} className="size-8 shrink-0" onClick={() => setGuides((current) => ({ ...current, magnetic: !current.magnetic }))}><Magnet className="size-3.5" /></IconButton>
          <span className="mx-1 w-px shrink-0 bg-slate-200" />
          <IconButton label={t.studio.editor.copyStyle} variant={styleBuffer ? 'primary' : 'secondary'} className="size-8 shrink-0" disabled={!selected} onClick={copyStyle}><Paintbrush className="size-3.5" /></IconButton>
          <IconButton label={t.studio.editor.pasteStyle} variant="secondary" className="size-8 shrink-0" disabled={!selected || !styleBuffer} onClick={pasteStyle}><ClipboardPaste className="size-3.5" /></IconButton>
          <span className="mx-1 w-px shrink-0 bg-slate-200" />
          <IconButton label={t.studio.editor.nudgeLeft} variant="secondary" className="size-8 shrink-0" disabled={!selected} onClick={() => nudge(-10, 0)}><ArrowLeft className="size-3.5" /></IconButton>
          <IconButton label={t.studio.editor.nudgeRight} variant="secondary" className="size-8 shrink-0" disabled={!selected} onClick={() => nudge(10, 0)}><ArrowRight className="size-3.5" /></IconButton>
          <IconButton label={t.studio.editor.nudgeUp} variant="secondary" className="size-8 shrink-0" disabled={!selected} onClick={() => nudge(0, -10)}><ArrowUp className="size-3.5" /></IconButton>
          <IconButton label={t.studio.editor.nudgeDown} variant="secondary" className="size-8 shrink-0" disabled={!selected} onClick={() => nudge(0, 10)}><ArrowDown className="size-3.5" /></IconButton>
          <span className="mx-1 w-px shrink-0 bg-slate-200" />
          <IconButton label={t.studio.editor.alignLeft} variant="secondary" className="size-8 shrink-0" disabled={!selected} onClick={() => align('left')}><AlignLeft className="size-3.5" /></IconButton>
          <IconButton label={t.studio.editor.alignCenter} variant="secondary" className="size-8 shrink-0" disabled={!selected} onClick={() => align('center')}><AlignCenter className="size-3.5" /></IconButton>
          <IconButton label={t.studio.editor.alignRight} variant="secondary" className="size-8 shrink-0" disabled={!selected} onClick={() => align('right')}><AlignRight className="size-3.5" /></IconButton>
          <IconButton label={t.studio.editor.alignMiddle} variant="secondary" className="size-8 shrink-0" disabled={!selected} onClick={() => align('middle')}><AlignCenterVertical className="size-3.5" /></IconButton>
          <IconButton label={t.studio.editor.centerSlide} variant="secondary" className="size-8 shrink-0" disabled={!selected} onClick={centerOnSlide}><Crosshair className="size-3.5" /></IconButton>
          <IconButton label={t.studio.editor.bringForward} variant="secondary" className="size-8 shrink-0" disabled={!selected} onClick={() => changeZ(1)}><ChevronUp className="size-3.5" /></IconButton>
          <IconButton label={t.studio.editor.sendBackward} variant="secondary" className="size-8 shrink-0" disabled={!selected} onClick={() => changeZ(-1)}><ChevronDown className="size-3.5" /></IconButton>
          <span className="mx-1 w-px shrink-0 bg-slate-200" />
          <Button variant="secondary" size="sm" leadingIcon={<Plus className="size-3.5" />} onClick={addSlide}>{t.studio.editor.addSlide}</Button>
          <Button variant="secondary" size="sm" leadingIcon={<Copy className="size-3.5" />} onClick={duplicateSlide}>{t.studio.editor.duplicateSlide}</Button>
          <Button variant="secondary" size="sm" leadingIcon={<Trash2 className="size-3.5" />} disabled={draft.slides.length <= 1} onClick={deleteSlide}>{t.studio.editor.deleteSlide}</Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="flex min-h-0 flex-1 flex-col p-3">
          <div className="min-h-0 flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <SlideCanvas
              slide={slide}
              deck={draft}
              interactive
              selectedId={selectedId}
              onSelect={handleSelect}
              onChange={(element) => updateElement(element, false)}
              onDragEnd={handleDragEnd}
              showSafeGuides={guides.safe}
              showGrid={guides.grid}
              snapToGrid={guides.snap}
              magneticGuides={guides.magnetic}
            />
          </div>
          <div className="no-scrollbar mt-3 flex shrink-0 gap-2 overflow-x-auto pb-1">
            {draft.slides.map((item, index) => (
              <button
                key={item.id}
                type="button"
                onClick={() => { onSelectSlide(index); setSelectedId(null); }}
                className={`w-24 shrink-0 overflow-hidden rounded-xl border bg-white text-left ${index === safeIndex ? 'border-iris' : 'border-slate-200'}`}
                aria-label={`${t.studio.preview.slide} ${index + 1}`}
              >
                <div className="aspect-[16/9]"><SlideCanvas slide={item} deck={draft} /></div>
                <p className="truncate px-1.5 py-1 text-[10px] font-semibold text-ink">{index + 1}. {item.title}</p>
              </button>
            ))}
          </div>
        </div>

        <aside className="flex max-h-[75vh] w-full shrink-0 flex-col overflow-hidden border-t border-slate-200 bg-white lg:max-h-none lg:w-80 lg:border-l lg:border-t-0">
          <div className="flex shrink-0 items-center justify-between gap-2 px-4 pb-2 pt-4">
            <h2 className="truncate text-[13px] font-semibold text-ink">{panelTitle}</h2>
            {panel ? (
              <IconButton label={t.common.close} variant="ghost" className="size-8" onClick={() => setPanel(null)}><X className="size-4" /></IconButton>
            ) : null}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
            {panel === 'add'
              ? addPanel
              : panel === 'icons'
                ? iconPanel
                : panel === 'background'
                  ? backgroundPanel
                  : panel === 'layout'
                    ? layoutPanel
                    : panel === 'transition'
                      ? transitionPanel
                      : propertyPanel ?? (
                          <div className="flex flex-col items-center gap-2 py-8 text-center text-muted">
                            <Shapes className="size-7" />
                            <p className="text-[12px]">{t.studio.editor.selectHint}</p>
                          </div>
                        )}
          </div>
        </aside>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        commands={commands}
        placeholder={t.studio.editor.commandPlaceholder}
        emptyLabel={t.studio.editor.noCommands}
      />

      {sorterOpen ? (
        <div className="fixed inset-0 z-[65] flex flex-col bg-slate-100" role="dialog" aria-modal="true" aria-label={t.studio.editor.sorter}>
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2 sm:px-5">
            <div className="min-w-0">
              <h2 className="truncate text-[15px] font-semibold text-ink">{t.studio.editor.sorter}</h2>
              <p className="text-[11px] font-semibold tabular-nums text-muted">{draft.slides.length} {t.studio.preview.slide}</p>
            </div>
            <Button size="sm" onClick={() => setSorterOpen(false)}>{t.common.close}</Button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {draft.slides.map((item, index) => (
                <div
                  key={item.id}
                  className={`overflow-hidden rounded-2xl border bg-white ${index === safeIndex ? 'border-iris ring-1 ring-iris' : 'border-slate-200'}`}
                >
                  <button
                    type="button"
                    className="block w-full text-left"
                    aria-label={`${t.studio.preview.slide} ${index + 1}`}
                    onClick={() => { onSelectSlide(index); setSelectedId(null); setSorterOpen(false); }}
                  >
                    <div className="aspect-[16/9]"><SlideCanvas slide={item} deck={draft} /></div>
                  </button>
                  <div className="flex items-center gap-1 px-2 py-1.5">
                    <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-ink">{index + 1}. {item.title}</span>
                    <IconButton label={t.studio.editor.moveUp} variant="secondary" className="size-7" disabled={index === 0} onClick={() => moveSlide(index, -1)}><ChevronUp className="size-3.5" /></IconButton>
                    <IconButton label={t.studio.editor.moveDown} variant="secondary" className="size-7" disabled={index === draft.slides.length - 1} onClick={() => moveSlide(index, 1)}><ChevronDown className="size-3.5" /></IconButton>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={(event: ChangeEvent<HTMLInputElement>) => { void addImageFile(event.target.files?.[0]); event.target.value = ''; }} />
    </div>
  );
}

function ColorField({
  label,
  value,
  onChange,
  disabled,
  allowClear,
  clearLabel,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  allowClear?: boolean;
  clearLabel?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] font-semibold text-ink">{label}</span>
      <span className="flex items-center gap-2 rounded-xl border border-slate-200 p-1.5">
        <input
          type="color"
          value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#000000'}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          className="size-8 cursor-pointer rounded-lg border-0 bg-transparent p-0"
        />
        <input value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled} placeholder={allowClear ? '—' : undefined} className="min-w-0 flex-1 border-none bg-transparent font-mono text-[12px] outline-none" />
        {allowClear && value ? (
          <button type="button" onClick={() => onChange('')} className="rounded-lg p-1 text-muted hover:text-ink" aria-label={clearLabel ?? 'Clear'}>
            <X className="size-3.5" />
          </button>
        ) : null}
      </span>
    </label>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label className="block w-20">
      <span className="mb-1 block text-[11px] font-semibold text-muted">{label}</span>
      <span className="flex items-center rounded-xl border border-slate-200">
        <button type="button" onClick={() => onChange(Math.max(2, value - 1))} className="p-1.5 text-muted"><Minus className="size-3" /></button>
        <span className="flex-1 text-center text-[12px] font-bold text-ink">{value}</span>
        <button type="button" onClick={() => onChange(Math.min(12, value + 1))} className="p-1.5 text-muted"><Plus className="size-3" /></button>
      </span>
    </label>
  );
}

function RangeField({
  label,
  min,
  max,
  step = 1,
  value,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
}): ReactNode {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold text-ink">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full accent-iris"
      />
    </label>
  );
}
