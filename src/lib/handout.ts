import { getTheme } from '@/config/themes';
import type { GeneratedDeck } from '@/features/studio/types';
import { openExternal } from './external';
import { saveExportBlob, shareSavedExport, isNativeExport } from './native-export';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function handoutHtml(deck: GeneratedDeck): string {
  const theme = getTheme(deck.theme);
  const font = deck.language === 'bn' || deck.language === 'bilingual'
    ? '"Noto Sans Bengali Variable", sans-serif'
    : 'Manrope, sans-serif';
  const slides = deck.slides.map((slide) => `
    <section class="slide">
      <h2>${String(slide.id).padStart(2, '0')}. ${escapeHtml(slide.title)}</h2>
      <ul>${slide.bullets.map((bullet) => `<li>${escapeHtml(bullet)}</li>`).join('')}</ul>
      ${slide.notes ? `<p class="notes">Speaker notes: ${escapeHtml(slide.notes)}</p>` : ''}
    </section>
  `).join('');

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(deck.title)} — Student Handout</title>
<style>
  body{font-family:${font};color:#${theme.text};background:#${theme.background};margin:24px;}
  h1{font-size:24px;margin:0 0 4px;} header{border-bottom:2px solid #${theme.accent};padding-bottom:12px;margin-bottom:20px;}
  .slide{break-inside:avoid;page-break-inside:avoid;margin-bottom:18px;}
  h2{font-size:15px;color:#${theme.accent};margin:0 0 6px;}
  ul{margin:0;padding-left:20px;font-size:12px;line-height:1.5;}
  .notes{font-size:11px;color:#${theme.muted};font-style:italic;}
  .columns{column-count:2;column-gap:28px;}
  @media print{header{display:none;}}
</style></head><body>
<header><h1>${escapeHtml(deck.title)}</h1><p>${deck.slides.length} slides · JH SlideCraft handout</p></header>
<div class="columns">${slides}</div>
</body></html>`;
}

export async function exportHandout(deck: GeneratedDeck): Promise<{ path?: string; uri?: string } | null> {
  const blob = new Blob([handoutHtml(deck)], { type: 'text/html' });
  const name = `${deck.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'deck'}-handout.html`;

  if (isNativeExport()) {
    const saved = await saveExportBlob(name, blob);
    if (!saved) return null;
    await shareSavedExport(saved, 'Share student handout');
    return saved;
  }

  const url = URL.createObjectURL(blob);
  openExternal(url);
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  return null;
}
