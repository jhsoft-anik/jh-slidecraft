import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/useToast';
import { DECK_LANGUAGES, type DeckLanguageId } from '@/config/languages';
import { PROVIDERS } from '@/config/providers';
import { getTemplate, isThemeId, listTemplates, type TemplateDefinition, type ThemeId } from '@/config/themes';
import { useByok } from '@/features/byok/useByok';
import { useSettings } from '@/features/settings/useSettings';
import { useI18n } from '@/i18n/useI18n';
import { extractPhotoNote, type OutlineSlide } from '@/lib/ai-generation';
import { useBackHandler } from '@/lib/back-navigation';
import { exportHandout } from '@/lib/handout';
import { blobToBase64, compressImage } from '@/lib/image-compression';
import { extractPdfText } from '@/lib/pdf-import';
import { getStored, setStored } from '@/lib/storage';
import { STORAGE_KEYS } from '@/lib/storageKeys';
import { AUTO_THEME } from '@/lib/auto-template';
import {
  clearRemoteTemplates,
  hydrateRemoteTemplates,
  syncTemplatesFromGithub,
  TemplateSyncError,
} from '@/lib/template-sync';
import { useGeneration } from '@/lib/useGeneration';
import { createTemplateDeck } from '@/lib/template-preview';
import { buildElementsForSlide } from './slide-elements';
import { DeckPreview } from './DeckPreview';
import { EditorPage } from './EditorPage';
import { LoadingPage } from './pages/LoadingPage';
import { InputPage } from './pages/InputPage';
import { OutlineReviewPage } from './pages/OutlineReviewPage';
import { Slideshow } from './Slideshow';
import type {
  GeneratedDeck,
  GeneratedSlide,
  GenerationInput,
  ReferenceImage,
  SlideLayout,
  StudioImage,
  StudioInputMode,
} from './types';

type StudioPage = 'input' | 'loading' | 'outline' | 'preview' | 'editor';

const LAYOUTS: SlideLayout[] = ['title', 'section', 'content', 'arrow_flow', 'pyramid', 'table', 'chart', 'code', 'conclusion'];
const MAX_ATTACHMENTS = 3;

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function computeHumanTouchScore(slides: GeneratedSlide[]): number {
  if (!slides.length) return 0;
  let score = 50;
  const layouts = new Set(slides.map((slide) => slide.layout));
  score += Math.min(layouts.size * 5, 25);
  if (slides.some((slide) => slide.image)) score += 10;
  if (slides.some((slide) => slide.notes.length > 20)) score += 10;
  if (slides.some((slide) => ['arrow_flow', 'pyramid', 'table', 'chart', 'code'].includes(slide.layout))) score += 5;
  return Math.min(score, 100);
}

export function DeckStudio({ onBackToHub, studioMode = 'ai', initialTemplateId }: { onBackToHub?: () => void; studioMode?: 'ai' | 'manual'; initialTemplateId?: string }) {
  const { t } = useI18n();
  const toast = useToast();
  const { activeProvider, meta, models, getKey } = useByok();
  const { deckLanguage, customDeckLanguage } = useSettings();
  const generation = useGeneration();

  const [page, setPage] = useState<StudioPage>('input');
  const [mode, setMode] = useState<StudioInputMode>('topic');
  const [topic, setTopic] = useState('');
  const [content, setContent] = useState('');
  const [pdfLabel, setPdfLabel] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [images, setImages] = useState<StudioImage[]>([]);
  const [referenceImage, setReferenceImage] = useState<ReferenceImage | null>(null);
  const [language, setLanguage] = useState<DeckLanguageId>(deckLanguage);
  const [slideCount, setSlideCount] = useState(10);
  const [theme, setTheme] = useState<ThemeId>(() =>
    initialTemplateId && getTemplate(initialTemplateId) ? initialTemplateId : AUTO_THEME,
  );
  // The choice survives restarts: a pinned template stays pinned, "auto"
  // stays the content-driven default. Hydration must finish before the first
  // write, otherwise the default would clobber the stored value.
  const [themeHydrated, setThemeHydrated] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!initialTemplateId) {
        try {
          const stored = await getStored(STORAGE_KEYS.lastTheme);
          if (!cancelled && stored && (stored === AUTO_THEME || isThemeId(stored))) {
            setTheme(stored);
          }
        } catch {
          // Preferences unavailable — keep the default.
        }
      }
      if (!cancelled) setThemeHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [initialTemplateId]);
  useEffect(() => {
    if (!themeHydrated) return;
    void setStored(STORAGE_KEYS.lastTheme, theme).catch(() => undefined);
  }, [theme, themeHydrated]);
  const [templates, setTemplates] = useState<TemplateDefinition[]>(() => listTemplates());
  const [syncingTemplates, setSyncingTemplates] = useState(false);
  const [templateSync, setTemplateSync] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [history, setHistory] = useState<GeneratedDeck[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [projectorMode, setProjectorMode] = useState(false);
  const [slideshow, setSlideshow] = useState<{ open: boolean; index: number }>({ open: false, index: 0 });
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<GeneratedSlide | null>(null);

  const connected = Boolean(meta[activeProvider]);
  const provider = PROVIDERS[activeProvider];

  useEffect(() => {
    setLanguage(deckLanguage);
  }, [deckLanguage]);

  // Register templates synced in an earlier session (no network needed).
  useEffect(() => {
    let cancelled = false;
    void hydrateRemoteTemplates().then(() => {
      if (!cancelled) setTemplates(listTemplates());
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const outputLanguage = useMemo(() => {
    if (language === 'custom') return customDeckLanguage.trim();
    return language;
  }, [customDeckLanguage, language]);

  // Manual mode: a blank deck, or the chosen template's four designed slides,
  // loaded straight into the editor.
  useEffect(() => {
    if (studioMode !== 'manual') return;
    let cancelled = false;
    async function createManual() {
      const template = initialTemplateId ? getTemplate(initialTemplateId) : undefined;
      let deck: GeneratedDeck | null = null;
      if (template) {
        const sample = createTemplateDeck(template, outputLanguage === 'bn' ? 'bn' : 'en');
        try {
          await generation.applyDeck(sample);
        } catch {
          // Keep the designed slides even if the PPTX pre-render fails.
        }
        deck = sample;
      } else {
        deck = await generation.createBlankDeck({
          mode: 'topic',
          topic: '',
          content: '',
          slideCount: 1,
          language: outputLanguage || 'en',
          theme: 'editorial',
          images: [],
        });
      }
      if (cancelled || !deck) return;
      setHistory([deck]);
      setHistoryIndex(0);
      setActiveIndex(0);
      setPage('editor');
    }
    void createManual();
    return () => { cancelled = true; };
  }, [studioMode, outputLanguage, initialTemplateId]);

  const languageOptions = useMemo(
    () => DECK_LANGUAGES.map((option) => ({ value: option.id, label: t.settings.language.deckOptions[option.id] })),
    [t],
  );
  const syncTemplates = useCallback(async () => {
    setSyncingTemplates(true);
    setTemplateSync(null);
    try {
      const result = await syncTemplatesFromGithub();
      setTemplates(listTemplates());
      // A re-sync can drop the template that was selected.
      setTheme((current) =>
        current === AUTO_THEME || getTemplate(current) ? current : AUTO_THEME,
      );
      setTemplateSync({
        tone: 'ok',
        text: t.studio.controls.syncDone.replace('{count}', String(result.total)),
      });
    } catch (error) {
      const code = error instanceof TemplateSyncError ? error.code : 'network';
      setTemplateSync({
        tone: 'error',
        text: code === 'invalid' ? t.studio.controls.syncInvalid : t.studio.controls.syncFailed,
      });
    } finally {
      setSyncingTemplates(false);
    }
  }, [t]);

  const removeSyncedTemplates = useCallback(async () => {
    await clearRemoteTemplates();
    setTemplates(listTemplates());
    setTemplateSync(null);
    // A removed template can no longer render, so fall back to auto.
    setTheme((current) => (getTemplate(current)?.remote ? AUTO_THEME : current));
  }, []);

  const humanTouchScore = useMemo(
    () => (generation.deck ? computeHumanTouchScore(generation.deck.slides) : 0),
    [generation.deck],
  );
  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  const inputForGeneration = useCallback((): GenerationInput => ({
    mode,
    topic: topic.trim(),
    content: content.trim(),
    slideCount,
    language: outputLanguage,
    theme,
    images,
    referenceImage: referenceImage ?? undefined,
  }), [content, images, mode, outputLanguage, referenceImage, slideCount, theme, topic]);

  const commitDeck = useCallback((nextDeck: GeneratedDeck, trackHistory = true) => {
    void generation.applyDeck(nextDeck);
    if (!trackHistory) return;
    setHistory((prev) => {
      const trimmed = prev.slice(0, historyIndex + 1);
      trimmed.push(nextDeck);
      return trimmed.slice(-20);
    });
    setHistoryIndex((prev) => Math.min(prev + 1, 19));
  }, [generation, historyIndex]);

  // Page 2 finishes → move to Page 3 and reset the undo history.
  useEffect(() => {
    if (page !== 'loading') return;
    if (generation.status === 'done' && generation.deck) {
      setHistory([generation.deck]);
      setHistoryIndex(0);
      setActiveIndex(0);
      setPage('preview');
    }
  }, [generation.deck, generation.status, page]);

  function handleUndo() {
    if (!canUndo || !generation.deck) return;
    const previous = history[historyIndex - 1];
    commitDeck(previous, false);
    setHistoryIndex((prev) => prev - 1);
    setActiveIndex(Math.min(activeIndex, previous.slides.length - 1));
  }

  function handleRedo() {
    if (!canRedo || !generation.deck) return;
    const next = history[historyIndex + 1];
    commitDeck(next, false);
    setHistoryIndex((prev) => prev + 1);
    setActiveIndex(Math.min(activeIndex, next.slides.length - 1));
  }

  function handleMoveUp(index: number) {
    if (index === 0 || !generation.deck) return;
    const slides = [...generation.deck.slides];
    [slides[index - 1], slides[index]] = [slides[index], slides[index - 1]];
    slides.forEach((slide, position) => { slide.id = position + 1; });
    commitDeck({ ...generation.deck, slides });
    setActiveIndex(index - 1);
  }

  function handleMoveDown(index: number) {
    if (!generation.deck || index === generation.deck.slides.length - 1) return;
    const slides = [...generation.deck.slides];
    [slides[index], slides[index + 1]] = [slides[index + 1], slides[index]];
    slides.forEach((slide, position) => { slide.id = position + 1; });
    commitDeck({ ...generation.deck, slides });
    setActiveIndex(index + 1);
  }

  function handleAddSlide(index: number) {
    if (!generation.deck) return;
    const nextSlides = [...generation.deck.slides];
    nextSlides.splice(index + 1, 0, {
      id: 0,
      title: t.studio.preview.newSlideTitle,
      bullets: [t.studio.preview.newSlideBullet],
      notes: '',
      layout: 'content',
    });
    nextSlides.forEach((slide, position) => { slide.id = position + 1; });
    commitDeck({ ...generation.deck, slides: nextSlides });
    setActiveIndex(index + 1);
  }

  function handleDeleteSlide(index: number) {
    if (!generation.deck || generation.deck.slides.length <= 1) return;
    const nextSlides = generation.deck.slides.filter((_, position) => position !== index);
    nextSlides.forEach((slide, position) => { slide.id = position + 1; });
    commitDeck({ ...generation.deck, slides: nextSlides });
    setActiveIndex(Math.min(index, nextSlides.length - 1));
  }

  async function handleVoiceInput() {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      toast.show(t.studio.errors.noSpeechSupport, 'error');
      return;
    }
    const Recognition = (window as unknown as Record<string, new () => any>).SpeechRecognition
      ?? (window as unknown as Record<string, new () => any>).webkitSpeechRecognition;
    const recognition = new Recognition();
    recognition.lang = language === 'bn' || language === 'bilingual' ? 'bn-BD' : 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    toast.show(t.studio.toast.listening, 'info');
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript as string;
      if (mode === 'topic') setTopic((prev) => prev + (prev ? ' ' : '') + transcript);
      else setContent((prev) => prev + (prev ? '\n\n' : '') + transcript);
      toast.show(t.studio.toast.voiceAdded, 'success');
    };
    recognition.onerror = () => toast.show(t.studio.errors.voiceError, 'error');
    recognition.start();
  }

  async function handlePhotoFile(file: File | undefined) {
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const compressed = await compressImage(file, 1280, 0.8);
      const dataUrl = await blobToBase64(compressed);
      const key = await getKey(activeProvider);
      const extracted = await extractPhotoNote(
        { provider: activeProvider, key, model: models[activeProvider] },
        dataUrl,
        file.name,
      );
      const text = extracted || `[DIAGRAM: content]\n${file.name}`;
      setMode('content');
      setContent((prev) => (prev.trim() ? `${prev.trim()}\n\n${text}` : text));
      toast.show(t.studio.toast.photoNoteAdded, 'success');
    } catch {
      toast.show(t.studio.errors.photoNoteError, 'error');
    }
  }

  async function handleImages(files: FileList | null) {
    if (!files?.length) return;
    const available = MAX_ATTACHMENTS - images.length;
    if (available <= 0) {
      toast.show(t.studio.errors.tooManyImages, 'info');
      return;
    }
    const accepted: StudioImage[] = [];
    for (const file of Array.from(files).slice(0, available)) {
      if (!file.type.startsWith('image/')) continue;
      const compressed = await compressImage(file, 1280, 0.8);
      accepted.push({
        id: newId(),
        name: file.name,
        tags: file.name.replace(/\.[^.]+$/, '').split(/[-_\s]+/).filter(Boolean).slice(0, 3),
        dataUrl: await blobToBase64(compressed),
      });
    }
    if (!accepted.length) return;
    setImages((current) => [...current, ...accepted].slice(0, MAX_ATTACHMENTS));
    toast.show(t.studio.toast.imagesAdded, 'success');
  }

  async function handleReference(file: File | undefined) {
    if (!file || !file.type.startsWith('image/')) return;
    const compressed = await compressImage(file, 960, 0.78);
    setReferenceImage({ name: file.name, dataUrl: await blobToBase64(compressed) });
    toast.show(t.studio.toast.referenceAdded, 'success');
  }

  async function handlePdf(file: File | undefined) {
    if (!file) return;
    setPdfBusy(true);
    try {
      const result = await extractPdfText(file);
      setContent((current) => (current.trim() ? `${current.trim()}\n\n${result.text}` : result.text));
      setPdfLabel(t.studio.input.pdfLoaded(file.name, result.pages));
      setMode('content');
      toast.show(t.studio.toast.pdfImported, 'success');
    } catch {
      toast.show(t.studio.input.pdfError, 'error');
    } finally {
      setPdfBusy(false);
    }
  }

  function updateTags(id: string, value: string) {
    const tags = value.split(',').map((tag) => tag.trim()).filter(Boolean).slice(0, 4);
    setImages((current) => current.map((image) => (image.id === id ? { ...image, tags } : image)));
  }

  const hasSource = mode === 'topic' ? topic.trim().length > 0 : content.trim().length > 0;
  const canGenerate = connected && hasSource && Boolean(outputLanguage) && generation.status !== 'generating';

  async function handleGenerate() {
    if (!connected) return toast.show(t.studio.errors.noKey, 'error');
    if (!hasSource) return toast.show(t.studio.errors.noSource, 'error');
    if (!outputLanguage) return toast.show(t.studio.errors.missingLanguage, 'error');
    setPage('loading');
    const ready = await generation.buildOutline(inputForGeneration());
    if (ready) setPage('outline');
  }

  function handleOutlineConfirm(edited: { title: string; slides: OutlineSlide[] }) {
    setPage('loading');
    void generation.finishOutline(edited);
  }

  function handleOutlineBack() {
    generation.clearOutline();
    setPage('input');
  }

  function handleCancel() {
    generation.cancelGeneration();
    setPage('input');
  }

  function handleAutoPolish() {
    if (!generation.deck) return;
    const slides = generation.deck.slides.map((slide, index) => {
      const nextLayout = slide.layout === 'content' && index > 0
        ? (['arrow_flow', 'pyramid', 'table', 'chart', 'code'][index % 5] as SlideLayout)
        : slide.layout;
      const updated: GeneratedSlide = {
        ...slide,
        notes: slide.notes || `Present ${slide.title}.`,
        layout: nextLayout,
      };
      return { ...updated, elements: buildElementsForSlide(updated, generation.deck!) };
    });
    commitDeck({ ...generation.deck, slides });
  }

  function openEdit(index: number) {
    const slide = generation.deck?.slides[index];
    if (!slide) return;
    setEditIndex(index);
    setEditDraft({ ...slide, bullets: [...slide.bullets] });
  }

  function saveEdit() {
    if (editIndex === null || !editDraft || !generation.deck) return;
    const updated: GeneratedSlide = {
      ...editDraft,
      title: editDraft.title.trim() || `Slide ${editIndex + 1}`,
      bullets: editDraft.bullets.map((bullet) => bullet.trim()).filter(Boolean),
      notes: editDraft.notes.trim(),
    };
    const slides = generation.deck.slides.map((slide, index) => (index === editIndex ? updated : slide));
    commitDeck({ ...generation.deck, slides });
    setEditIndex(null);
    setEditDraft(null);
  }

  async function handleStudentHandout() {
    if (!generation.deck) return;
    try {
      const saved = await exportHandout(generation.deck);
      toast.show(saved ? `${t.studio.toast.handoutExported} · ${saved.path}` : t.studio.toast.handoutExported, 'success');
    } catch {
      toast.show(t.studio.errors.noDeck, 'error');
    }
  }

  function saveEditorDeck(deck: GeneratedDeck, index: number) {
    commitDeck(deck);
    setActiveIndex(index);
    setPage('preview');
    toast.show(t.studio.toast.editorSaved, 'success');
  }

  function returnToInput() {
    generation.clearDeck();
    generation.clearOutline();
    setHistory([]);
    setHistoryIndex(-1);
    setActiveIndex(0);
    setPage('input');
  }

  useBackHandler(50, () => {
    if (slideshow.open) {
      setActiveIndex(slideshow.index);
      setSlideshow({ open: false, index: slideshow.index });
      return true;
    }
    if (editIndex !== null) {
      setEditIndex(null);
      setEditDraft(null);
      return true;
    }
    if (page === 'editor') {
      setPage('preview');
      return true;
    }
    if (page === 'outline') {
      handleOutlineBack();
      return true;
    }
    if (page === 'loading') {
      handleCancel();
      return true;
    }
    if (page === 'preview') {
      if (studioMode === 'manual') {
        onBackToHub?.();
        return true;
      }
      returnToInput();
      return true;
    }
    if (page === 'input') {
      onBackToHub?.();
      return true;
    }
    return false;
  });

  return (
    <>
      {page === 'input' ? (
        <InputPage
          t={t}
          mode={mode}
          topic={topic}
          content={content}
          pdfLabel={pdfLabel}
          pdfBusy={pdfBusy}
          images={images}
          referenceImage={referenceImage}
          language={language}
          slideCount={slideCount}
          theme={theme}
          connected={connected}
          providerLabel={`${provider.name} · ${models[activeProvider]}`}
          canGenerate={canGenerate}
          generating={generation.status === 'generating'}
          languageOptions={languageOptions}
          templates={templates}
          syncingTemplates={syncingTemplates}
          templateSync={templateSync}
          customLanguage={customDeckLanguage}
          onModeChange={setMode}
          onTopicChange={setTopic}
          onContentChange={setContent}
          onLanguageChange={setLanguage}
          onSlideCountChange={setSlideCount}
          onThemeChange={setTheme}
          onSyncTemplates={() => void syncTemplates()}
          onClearRemoteTemplates={() => void removeSyncedTemplates()}
          onImages={(files) => void handleImages(files)}
          onReference={(file) => void handleReference(file)}
          onPdf={(file) => void handlePdf(file)}
          onPhotoNote={(file) => void handlePhotoFile(file)}
          onVoice={() => void handleVoiceInput()}
          onRemoveImage={(id) => setImages((current) => current.filter((image) => image.id !== id))}
          onUpdateTags={updateTags}
          onRemoveReference={() => setReferenceImage(null)}
          onGenerate={() => void handleGenerate()}
        />
      ) : null}

      {page === 'loading' ? (
        <LoadingPage
          t={t}
          percent={generation.progress.percent}
          step={generation.progress.step}
          currentText={generation.progress.currentText}
          error={generation.status === 'error' ? generation.result.error?.message : undefined}
          onCancel={handleCancel}
          onRetry={() => setPage(generation.outline ? 'outline' : 'input')}
        />
      ) : null}

      {page === 'outline' && generation.outline ? (
        <OutlineReviewPage
          t={t}
          draft={generation.outline}
          onBack={handleOutlineBack}
          onConfirm={handleOutlineConfirm}
        />
      ) : null}

      {page === 'preview' && generation.deck ? (
        <DeckPreview
          deck={generation.deck}
          activeIndex={activeIndex}
          onSelect={setActiveIndex}
          onEdit={openEdit}
          onRecreate={(index) => void generation.recreate(index, inputForGeneration())}
          onMoveUp={handleMoveUp}
          onMoveDown={handleMoveDown}
          onAddSlide={handleAddSlide}
          onDeleteSlide={handleDeleteSlide}
          onUndo={handleUndo}
          onRedo={handleRedo}
          canUndo={canUndo}
          canRedo={canRedo}
          onAutoPolish={handleAutoPolish}
          humanTouchScore={humanTouchScore}
          projectorMode={projectorMode}
          onToggleProjector={() => setProjectorMode((current) => !current)}
          slideBusy={generation.slideBusy}
          onStudentHandout={() => void handleStudentHandout()}
          onPresent={() => setSlideshow({ open: true, index: activeIndex })}
          onEditStudio={() => setPage('editor')}
          onExport={() => void generation.exportDeck()}
          onShare={() => void generation.shareDeck()}
          onExportPng={() => void generation.exportSafePng()}
          onSharePng={() => void generation.shareSafePng()}
          onExportPdf={() => void generation.exportPdf()}
          onNewDeck={returnToInput}
          fileName={generation.result.fileName}
        />
      ) : null}

      {page === 'editor' && generation.deck ? (
        <EditorPage
          deck={generation.deck}
          activeIndex={activeIndex}
          onSelectSlide={setActiveIndex}
          onSave={saveEditorDeck}
          onExit={() => setPage('preview')}
        />
      ) : null}

      {slideshow.open && generation.deck ? (
        <Slideshow
          deck={generation.deck}
          initialIndex={slideshow.index}
          onExit={(index) => {
            setActiveIndex(index);
            setSlideshow({ open: false, index });
          }}
        />
      ) : null}

      <Modal
        open={editIndex !== null && editDraft !== null}
        onClose={() => { setEditIndex(null); setEditDraft(null); }}
        title={t.studio.edit.title}
        size="lg"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => { setEditIndex(null); setEditDraft(null); }}>{t.common.cancel}</Button>
            <Button onClick={saveEdit}>{t.common.save}</Button>
          </div>
        }
      >
        {editDraft ? (
          <div className="space-y-4">
            <TextField label={t.studio.edit.slideTitle} value={editDraft.title} onChange={(event) => setEditDraft({ ...editDraft, title: event.target.value })} />
            <div>
              <label htmlFor="edit-bullets" className="mb-2 block text-[13px] font-semibold text-ink">{t.studio.edit.bullets}</label>
              <textarea
                id="edit-bullets"
                value={editDraft.bullets.join('\n')}
                onChange={(event) => setEditDraft({ ...editDraft, bullets: event.target.value.split('\n') })}
                rows={6}
                className="w-full resize-y rounded-2xl border border-slate-200 bg-white px-3.5 py-3 text-[13px] leading-relaxed text-ink outline-none focus:border-iris/50"
              />
            </div>
            <div>
              <label htmlFor="edit-notes" className="mb-2 block text-[13px] font-semibold text-ink">{t.studio.edit.notes}</label>
              <textarea
                id="edit-notes"
                value={editDraft.notes}
                onChange={(event) => setEditDraft({ ...editDraft, notes: event.target.value })}
                rows={4}
                className="w-full resize-y rounded-2xl border border-slate-200 bg-white px-3.5 py-3 text-[13px] leading-relaxed text-ink outline-none focus:border-iris/50"
              />
            </div>
            <SelectField
              label={t.studio.edit.layout}
              value={editDraft.layout}
              onChange={(event) => setEditDraft({ ...editDraft, layout: event.target.value as SlideLayout })}
              options={LAYOUTS.map((layout) => ({ value: layout, label: t.studio.edit.layouts[layout] }))}
            />
          </div>
        ) : null}
      </Modal>
    </>
  );
}
