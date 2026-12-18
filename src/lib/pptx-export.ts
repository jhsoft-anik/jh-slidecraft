import type { GeneratedDeck } from '@/features/studio/types';
import { base64ToBlob } from './native-export';
import { addElementsSlide } from './pptx-elements';
import {
  addTitleSlide,
  addContentSlide,
  addSectionSlide,
  addArrowFlowSlide,
  addPyramidSlide,
  addTableSlide,
  addChartSlide,
  addCodeSlide,
  addConclusionSlide,
} from './pptx-shapes';

export interface PptxResult {
  base64: string;
  fileName: string;
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'jh-slidecraft-deck'
  );
}

export async function buildPptx(deck: GeneratedDeck): Promise<PptxResult> {
  const { default: PptxGenJS } = await import('pptxgenjs');
  const pptx = new PptxGenJS();
  pptx.defineLayout({ name: 'JH_WIDE', width: 13.333, height: 7.5 });
  pptx.layout = 'JH_WIDE';
  pptx.author = 'JH Soft Corporation';
  pptx.company = 'JH Soft Corporation';
  pptx.subject = 'Generated with JH SlideCraft';
  pptx.title = deck.title;
  pptx.theme = {
    headFontFace: fontFor(deck.language),
    bodyFontFace: fontFor(deck.language),
  };

  for (const [index, slide] of deck.slides.entries()) {
    // Explicit elements are the single source of truth: preview, editor and
    // export all read the same model, so manual edits survive faithfully.
    if (slide.elements?.length) {
      await addElementsSlide(pptx, slide, deck);
      continue;
    }

    const isFirstSlide = index === 0;
    const isLastSlide = index === deck.slides.length - 1;
    if (slide.layout === 'title' && isFirstSlide) {
      addTitleSlide(pptx, slide, deck.theme, deck.language);
    } else if (slide.layout === 'arrow_flow') {
      addArrowFlowSlide(pptx, slide, deck.theme, deck.language, index, deck.slides.length);
    } else if (slide.layout === 'pyramid') {
      addPyramidSlide(pptx, slide, deck.theme, deck.language, index, deck.slides.length);
    } else if (slide.layout === 'table') {
      addTableSlide(pptx, slide, deck.theme, deck.language, index, deck.slides.length);
    } else if (slide.layout === 'chart') {
      addChartSlide(pptx, slide, deck.theme, deck.language, index, deck.slides.length);
    } else if (slide.layout === 'code') {
      addCodeSlide(pptx, slide, deck.theme, deck.language);
    } else if (slide.layout === 'section') {
      addSectionSlide(pptx, slide, deck.theme, deck.language);
    } else if (slide.layout === 'conclusion' || (isLastSlide && slide.layout !== 'title')) {
      addConclusionSlide(pptx, slide, deck.theme, deck.language);
    } else {
      addContentSlide(pptx, slide, deck.theme, deck.language, index, deck.slides.length);
    }
  }

  const base64 = (await pptx.write({ outputType: 'base64' })) as string;
  return {
    base64,
    fileName: `${slugify(deck.title)}.pptx`,
  };
}

function fontFor(language: string): string {
  if (language === 'bn' || language === 'bilingual') {
    return 'Noto Sans Bengali Variable, Nirmala UI, Vrinda, sans-serif';
  }
  return 'Manrope, sans-serif';
}

export function downloadPptx(base64: string, fileName: string): void {
  const url = URL.createObjectURL(base64ToBlob(base64, 'application/vnd.openxmlformats-officedocument.presentationml.presentation'));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
