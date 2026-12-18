import type { GeneratedDeck } from '@/features/studio/types';
import { base64ToBlob } from './native-export';
import { renderSlideCanvas } from './png-export';
import { buildPdfBytes, bytesToBase64, dataUrlToBytes, type PdfPage } from './pdf-writer';

/**
 * Deck → PDF.
 *
 * Every slide is rendered with the same canvas painter the PNG export uses,
 * encoded as JPEG, then wrapped by the dependency-free PDF writer — one page
 * per slide at the exact PPTX page size.
 */

export interface PdfResult {
  base64: string;
  fileName: string;
}

function slug(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'jh-slidecraft'
  );
}

export async function buildPdf(deck: GeneratedDeck): Promise<PdfResult> {
  const pages: PdfPage[] = [];
  for (let index = 0; index < deck.slides.length; index += 1) {
    const canvas = await renderSlideCanvas(deck.slides[index], deck, index, deck.slides.length);
    pages.push({
      jpeg: dataUrlToBytes(canvas.toDataURL('image/jpeg', 0.92)),
      width: canvas.width,
      height: canvas.height,
    });
  }
  const bytes = buildPdfBytes(pages);
  return { base64: bytesToBase64(bytes), fileName: `${slug(deck.title)}.pdf` };
}

export function downloadPdf(base64: string, fileName: string): void {
  const url = URL.createObjectURL(base64ToBlob(base64, 'application/pdf'));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}
