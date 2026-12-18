import { useCallback, useRef, useState } from 'react';
import { useToast } from '@/components/ui/useToast';
import { useByok } from '@/features/byok/useByok';
import { themeLabel } from '@/config/themes';
import {
  materializeDeck,
  blankSlide,
} from '@/features/studio/slide-elements';
import type { GeneratedDeck, GeneratedSlide, GenerationInput } from '@/features/studio/types';
import { useI18n } from '@/i18n/useI18n';
import {
  AiGenerationError,
  finishDeck,
  generateOutline,
  regenerateSlide,
  type AiCredentials,
  type GenerationStep,
  type OutlineDraft,
  type OutlineSlide,
  type ProgressUpdate,
} from './ai-generation';
import { AUTO_THEME } from './auto-template';
import { buildPptx, downloadPptx, type PptxResult } from './pptx-export';
import { buildPdf, downloadPdf } from './pdf-export';
import {
  base64ToBlob,
  isNativeExport,
  saveExportBlob,
  shareSavedExport,
} from './native-export';
import {
  buildPngSlides,
  buildSafePngZip,
  downloadSafePngZip,
} from './png-export';

export type GenerationStatus = 'idle' | 'generating' | 'done' | 'error';

export interface GenerationResult {
  success: boolean;
  error?: { code: string; message: string };
  fileName?: string;
}

const INITIAL_PROGRESS: ProgressUpdate = {
  step: 'outline',
  percent: 0,
  currentText: '',
};

function messageOf(error: unknown): { code: string; message: string } {
  if (error instanceof AiGenerationError) return { code: error.code, message: error.message };
  if (error instanceof Error) return { code: 'unknown', message: error.message };
  return { code: 'unknown', message: 'Something went wrong.' };
}

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'jh-slidecraft';
}

export function useGeneration() {
  const { activeProvider, meta, models, getKey } = useByok();
  const toast = useToast();
  const { t } = useI18n();

  const [status, setStatus] = useState<GenerationStatus>('idle');
  const [progress, setProgress] = useState<ProgressUpdate>(INITIAL_PROGRESS);
  const [result, setResult] = useState<GenerationResult>({ success: false });
  const [deck, setDeckState] = useState<GeneratedDeck | null>(null);
  const [outline, setOutline] = useState<OutlineDraft | null>(null);
  const [pptx, setPptx] = useState<PptxResult | null>(null);
  const [slideBusy, setSlideBusy] = useState<number | null>(null);
  const deckRef = useRef<GeneratedDeck | null>(null);
  const outlineRef = useRef<OutlineDraft | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const credentials = useCallback(async (): Promise<AiCredentials> => {
    if (!meta[activeProvider]) {
      throw new AiGenerationError('no_key', t.studio.errors.noKey);
    }
    const key = await getKey(activeProvider);
    return { provider: activeProvider, key, model: models[activeProvider] };
  }, [activeProvider, getKey, meta, models, t]);

  const commitDeck = useCallback(async (nextDeck: GeneratedDeck) => {
    const normalized = materializeDeck(nextDeck);
    deckRef.current = normalized;
    setDeckState(normalized);
    const exported = await buildPptx(normalized);
    setPptx(exported);
    return exported;
  }, []);

  const applyDeck = useCallback(
    async (nextDeck: GeneratedDeck) => {
      await commitDeck(nextDeck);
    },
    [commitDeck],
  );

  /** Phase 1: analyse + outline, then pause for the review page. */
  const buildOutline = useCallback(
    async (input: GenerationInput): Promise<boolean> => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setStatus('generating');
      setResult({ success: false });
      setDeckState(null);
      deckRef.current = null;
      setPptx(null);
      setOutline(null);
      outlineRef.current = null;
      setProgress({ step: 'analyze', percent: 4, currentText: t.studio.progress.preparing });

      try {
        const auth = await credentials();
        const draft = await generateOutline(input, auth, setProgress, controller.signal);
        if (controller.signal.aborted) return false;
        outlineRef.current = draft;
        setOutline(draft);
        setProgress({ step: 'outline', percent: 30, currentText: 'Outline ready — review it' });
        setStatus('idle');
        return true;
      } catch (error) {
        if (controller.signal.aborted) return false;
        const failure = messageOf(error);
        setStatus('error');
        setResult({ success: false, error: failure });
        toast.show(failure.message, 'error');
        return false;
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
      }
    },
    [credentials, t, toast],
  );

  /** Phase 2: write content for the (possibly edited) outline and polish. */
  const finishOutline = useCallback(
    async (edited?: { title: string; slides: OutlineSlide[] }): Promise<boolean> => {
      const base = outlineRef.current;
      if (!base) return false;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setStatus('generating');
      setResult({ success: false });
      setDeckState(null);
      deckRef.current = null;
      setPptx(null);
      setProgress({ step: 'content', percent: 36, currentText: t.studio.progress.preparing });

      const draft: OutlineDraft = edited
        ? { ...base, title: edited.title, slides: edited.slides }
        : base;

      try {
        const auth = await credentials();
        const generated = await finishDeck(draft, auth, setProgress, controller.signal);
        if (controller.signal.aborted) return false;
        setProgress({ step: 'export', percent: 96, currentText: t.studio.progress.exporting });
        const exported = await commitDeck(generated);
        if (controller.signal.aborted) return false;
        setStatus('done');
        setProgress({ step: 'export', percent: 100, currentText: t.studio.progress.complete });
        setResult({ success: true, fileName: exported.fileName });
        toast.show(
          draft.input.theme === AUTO_THEME
            ? t.studio.toast.generatedAuto.replace('{name}', themeLabel(generated.theme))
            : t.studio.toast.generated,
          'success',
        );
        return true;
      } catch (error) {
        if (controller.signal.aborted) return false;
        const failure = messageOf(error);
        setStatus('error');
        setResult({ success: false, error: failure });
        toast.show(failure.message, 'error');
        return false;
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
      }
    },
    [commitDeck, credentials, t, toast],
  );

  const clearOutline = useCallback(() => {
    outlineRef.current = null;
    setOutline(null);
  }, []);

  const cancelGeneration = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStatus('idle');
    setProgress(INITIAL_PROGRESS);
    setResult({ success: false });
  }, []);

  const createBlankDeck = useCallback(
    async (input: GenerationInput): Promise<GeneratedDeck | null> => {
      // A blank deck has no content to analyse, so "auto" falls back to the
      // neutral built-in template.
      const theme = input.theme === AUTO_THEME ? 'editorial' : input.theme;
      const deck: GeneratedDeck = {
        title: input.topic.trim() || t.studio.preview.newSlideTitle,
        language: input.language,
        theme,
        slides: [blankSlide(1, t.studio.preview.newSlideTitle, theme)],
      };
      await commitDeck(deck);
      setStatus('done');
      setResult({ success: true, fileName: `${slug(deck.title)}.pptx` });
      return deckRef.current;
    },
    [commitDeck, t],
  );

  const exportDeck = useCallback(async () => {
    try {
      const current = pptx ?? (deckRef.current ? await buildPptx(deckRef.current) : null);
      if (!current) throw new AiGenerationError('no_deck', t.studio.errors.noDeck);
      if (!pptx) setPptx(current);
      if (isNativeExport()) {
        const saved = await saveExportBlob(current.fileName, base64ToBlob(current.base64, 'application/vnd.openxmlformats-officedocument.presentationml.presentation'));
        if (saved) toast.show(`${t.studio.toast.exported} · ${saved.path}`, 'success');
      } else {
        downloadPptx(current.base64, current.fileName);
        toast.show(t.studio.toast.exported, 'success');
      }
    } catch (error) {
      toast.show(messageOf(error).message, 'error');
    }
  }, [pptx, t, toast]);

  const shareDeck = useCallback(async () => {
    try {
      const current = pptx ?? (deckRef.current ? await buildPptx(deckRef.current) : null);
      if (!current) throw new AiGenerationError('no_deck', t.studio.errors.noDeck);
      if (!pptx) setPptx(current);
      if (isNativeExport()) {
        const saved = await saveExportBlob(current.fileName, base64ToBlob(current.base64, 'application/vnd.openxmlformats-officedocument.presentationml.presentation'));
        if (!saved) return;
        await shareSavedExport(saved, 'Share editable deck');
        toast.show(`${t.studio.toast.shared} · ${saved.path}`, 'success');
      } else {
        downloadPptx(current.base64, current.fileName);
        toast.show(t.studio.toast.exported, 'success');
      }
    } catch (error) {
      toast.show(messageOf(error).message, 'error');
    }
  }, [pptx, t, toast]);

  const exportSafePng = useCallback(async () => {
    try {
      const current = deckRef.current;
      if (!current) throw new AiGenerationError('no_deck', t.studio.errors.noDeck);
      if (isNativeExport()) {
        const slides = await buildPngSlides(current);
        let folderPath = '';
        for (const item of slides) {
          const saved = await saveExportBlob(item.fileName, item.blob, 'slides');
          if (saved) folderPath = saved.path.split('/').slice(0, -1).join('/');
        }
        toast.show(`${t.studio.toast.safePngExported} · ${folderPath || 'JH_SlideCraft/slides'}`, 'success');
      } else {
        const exported = await buildSafePngZip(current);
        downloadSafePngZip(exported.base64, exported.fileName);
        toast.show(t.studio.toast.safePngExported, 'success');
      }
    } catch (error) {
      toast.show(messageOf(error).message, 'error');
    }
  }, [t, toast]);

  const shareSafePng = useCallback(async () => {
    try {
      const current = deckRef.current;
      if (!current) throw new AiGenerationError('no_deck', t.studio.errors.noDeck);
      const exported = await buildSafePngZip(current);
      if (isNativeExport()) {
        const saved = await saveExportBlob(exported.fileName, base64ToBlob(exported.base64, 'application/zip'));
        if (!saved) return;
        await shareSavedExport(saved, 'Share PNG slides');
        toast.show(`${t.studio.toast.shared} · ${saved.path}`, 'success');
      } else {
        downloadSafePngZip(exported.base64, exported.fileName);
        toast.show(t.studio.toast.safePngExported, 'success');
      }
    } catch (error) {
      toast.show(messageOf(error).message, 'error');
    }
  }, [t, toast]);

  const exportPdf = useCallback(async () => {
    try {
      const current = deckRef.current;
      if (!current) throw new AiGenerationError('no_deck', t.studio.errors.noDeck);
      const pdf = await buildPdf(current);
      if (isNativeExport()) {
        const saved = await saveExportBlob(pdf.fileName, base64ToBlob(pdf.base64, 'application/pdf'));
        if (saved) toast.show(`${t.studio.toast.pdfExported} · ${saved.path}`, 'success');
      } else {
        downloadPdf(pdf.base64, pdf.fileName);
        toast.show(t.studio.toast.pdfExported, 'success');
      }
    } catch (error) {
      toast.show(messageOf(error).message, 'error');
    }
  }, [t, toast]);

  const recreate = useCallback(
    async (index: number, input: GenerationInput) => {
      const current = deckRef.current;
      if (!current || slideBusy !== null) return;
      setSlideBusy(index);
      try {
        const auth = await credentials();
        const recreated = await regenerateSlide(current, index, input, auth, setProgress);
        const nextDeck: GeneratedDeck = {
          ...current,
          slides: current.slides.map((slide, slideIndex) =>
            slideIndex === index ? recreated : slide,
          ),
        };
        await commitDeck(materializeDeck(nextDeck));
        toast.show(t.studio.toast.slideRecreated, 'success');
      } catch (error) {
        toast.show(messageOf(error).message, 'error');
      } finally {
        setSlideBusy(null);
      }
    },
    [commitDeck, credentials, slideBusy, t, toast],
  );

  const replaceSlide = useCallback(
    async (index: number, slide: GeneratedSlide) => {
      const current = deckRef.current;
      if (!current) return;
      const nextDeck: GeneratedDeck = {
        ...current,
        slides: current.slides.map((item, slideIndex) => (slideIndex === index ? slide : item)),
      };
      try {
        await commitDeck(nextDeck);
        toast.show(t.studio.toast.slideSaved, 'success');
      } catch (error) {
        toast.show(messageOf(error).message, 'error');
      }
    },
    [commitDeck, t, toast],
  );

  const clearDeck = useCallback(() => {
    deckRef.current = null;
    setDeckState(null);
    setPptx(null);
    setStatus('idle');
    setResult({ success: false });
    setProgress(INITIAL_PROGRESS);
  }, []);

  return {
    status,
    progress,
    result,
    deck,
    outline,
    pptx,
    slideBusy,
    buildOutline,
    finishOutline,
    clearOutline,
    cancelGeneration,
    createBlankDeck,
    applyDeck,
    exportDeck,
    shareDeck,
    exportSafePng,
    shareSafePng,
    exportPdf,
    recreate,
    replaceSlide,
    clearDeck,
  };
}

export type { GenerationStep, ProgressUpdate };
