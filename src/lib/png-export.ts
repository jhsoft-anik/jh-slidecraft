import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { DECK_THEMES } from '@/config/themes';
import type {
  ChartSlideElement,
  GeneratedDeck,
  GeneratedSlide,
  IconSlideElement,
  ImageSlideElement,
  ShapeSlideElement,
  SlideElement,
  TableSlideElement,
  TextSlideElement,
} from '@/features/studio/types';
import { elementOpacity } from '@/features/studio/types';
import { iconToSvgDataUri, ICON_BY_ID } from '@/features/studio/icon-library';
import { paintShape } from '@/features/studio/shape-geometry';
import { SLIDE_HEIGHT, SLIDE_WIDTH } from './slide-geometry';

const CANVAS_W = SLIDE_WIDTH;
const CANVAS_H = SLIDE_HEIGHT;

type Ctx = CanvasRenderingContext2D;

export interface SafePngResult {
  base64: string;
  fileName: string;
}

export interface SafePngSlide {
  fileName: string;
  blob: Blob;
}

function color(value: string): string {
  return value.startsWith('#') ? value : `#${value}`;
}

function fontStack(family: string): string {
  return family.split(',')[0].replace(/["']/g, '').trim() || 'Manrope';
}

/** Mirrors SlideCanvas's list bullet / numbering behaviour. */
function applyListStyle(value: string, listStyle: string | undefined): string {
  if (!listStyle || listStyle === 'none') return value;
  let index = 0;
  return value
    .split('\n')
    .map((line) => {
      if (!line.trim()) return line;
      index += 1;
      if (listStyle === 'bullet') return line.startsWith('•') ? line : `•  ${line}`;
      return `${index}. ${line}`;
    })
    .join('\n');
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}

function wrapLines(ctx: Ctx, text: string, maxWidth: number, maxLines: number): string[] {
  const lines: string[] = [];
  text.split('\n').forEach((paragraph) => {
    const tokens = paragraph.trim().split(/\s+/).filter(Boolean);
    let current = '';
    for (const token of tokens) {
      const candidate = current ? `${current} ${token}` : token;
      if (ctx.measureText(candidate).width > maxWidth && current) {
        lines.push(current);
        current = token;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
  });
  return lines.slice(0, Math.max(1, maxLines));
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

function drawBackground(ctx: Ctx, slide: GeneratedSlide, deck: GeneratedDeck): void {
  const theme = DECK_THEMES[deck.theme] ?? DECK_THEMES.editorial;
  const background = slide.background;
  if (background?.kind === 'gradient') {
    const gradient = background.vertical === false
      ? ctx.createLinearGradient(0, 0, CANVAS_W, 0)
      : ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    gradient.addColorStop(0, color(background.color));
    gradient.addColorStop(1, color(background.color2 ?? theme.accentSoft));
    ctx.fillStyle = gradient;
  } else {
    ctx.fillStyle = color(background?.color ?? theme.background);
  }
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
}

function drawText(ctx: Ctx, element: TextSlideElement): void {
  const size = Math.max(6, element.fontSize);
  const padding = element.padding ?? 0;
  const boxX = element.x + padding;
  const boxY = element.y + padding;
  const boxW = Math.max(8, element.w - padding * 2);
  const boxH = Math.max(8, element.h - padding * 2);

  if (element.backgroundColor) {
    ctx.fillStyle = color(element.backgroundColor);
    ctx.fillRect(element.x, element.y, element.w, element.h);
  }

  const letterSpacing = element.letterSpacing ?? 0;
  const supportsSpacing = 'letterSpacing' in ctx;
  if (supportsSpacing) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${letterSpacing}px`;
  }

  ctx.font = `${element.italic ? 'italic ' : ''}${element.bold ? 'bold ' : ''}${size}px ${fontStack(element.fontFamily)}`;
  ctx.fillStyle = color(element.color);
  ctx.textAlign = element.align;
  ctx.textBaseline = 'top';
  const anchorX = element.align === 'center' ? boxX + boxW / 2 : element.align === 'right' ? boxX + boxW : boxX;
  const lineHeight = size * element.lineHeight;
  const maxLines = Math.max(1, Math.floor(boxH / lineHeight));
  const value = applyListStyle(element.text, element.listStyle);
  const lines = wrapLines(ctx, value, boxW, maxLines);

  const blockHeight = lines.length * lineHeight;
  const startY =
    element.valign === 'middle'
      ? boxY + Math.max(0, (boxH - blockHeight) / 2)
      : element.valign === 'bottom'
        ? boxY + Math.max(0, boxH - blockHeight)
        : boxY;

  lines.forEach((line, index) => {
    const y = startY + index * lineHeight;
    ctx.fillText(line, anchorX, y, boxW);
    if (element.underline) {
      const width = ctx.measureText(line).width;
      const startX = element.align === 'center' ? anchorX - width / 2 : element.align === 'right' ? anchorX - width : anchorX;
      ctx.fillRect(startX, y + size + 2, width, Math.max(1, size / 20));
    }
  });

  if (supportsSpacing) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0px';
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

async function drawShape(ctx: Ctx, element: ShapeSlideElement): Promise<void> {
  const isLine = element.shape === 'line';
  const radius =
    element.shape === 'rect' || element.shape === 'roundRect' ? Math.max(0, element.radius ?? 0) : 0;
  if (element.shadow && !isLine) {
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.28)';
    ctx.shadowBlur = Math.max(0, element.shadowBlur ?? 24);
    ctx.shadowOffsetY = 8;
    paintShape(ctx, {
      kind: element.shape,
      x: element.x,
      y: element.y,
      w: element.w,
      h: element.h,
      fill: color(element.fill),
      radius,
    });
    ctx.restore();
  }

  paintShape(ctx, {
    kind: element.shape,
    x: element.x,
    y: element.y,
    w: element.w,
    h: element.h,
    fill: isLine ? undefined : color(element.fill),
    stroke: color(element.stroke),
    strokeWidth: isLine ? Math.max(1, element.strokeWidth || 1) : element.strokeWidth,
    dash: element.borderStyle,
    radius,
  });

  if (element.text && !isLine) {
    ctx.fillStyle = color(element.textColor);
    ctx.font = `bold ${Math.max(6, element.textSize)}px Manrope, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = wrapLines(ctx, element.text, element.w - 24, Math.max(1, Math.floor(element.h / (element.textSize * 1.25))));
    lines.forEach((line, index) => {
      ctx.fillText(line, element.x + element.w / 2, element.y + element.h / 2 + (index - (lines.length - 1) / 2) * element.textSize * 1.25, element.w - 24);
    });
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
}

async function drawImage(ctx: Ctx, element: ImageSlideElement): Promise<void> {
  const image = await loadImage(element.src);
  if (!image) return;
  ctx.save();
  if (element.shadow) {
    ctx.shadowColor = 'rgba(15, 23, 42, 0.28)';
    ctx.shadowBlur = Math.max(0, element.shadowBlur ?? 24);
    ctx.shadowOffsetY = 8;
  }
  roundRect(ctx, element.x, element.y, element.w, element.h, Math.max(0, element.borderRadius));
  ctx.clip();
  if (element.objectFit === 'cover') {
    const scale = Math.max(element.w / image.width, element.h / image.height);
    const drawW = image.width * scale;
    const drawH = image.height * scale;
    ctx.drawImage(image, element.x + (element.w - drawW) / 2, element.y + (element.h - drawH) / 2, drawW, drawH);
  } else {
    const scale = Math.min(element.w / image.width, element.h / image.height);
    const drawW = image.width * scale;
    const drawH = image.height * scale;
    ctx.drawImage(image, element.x + (element.w - drawW) / 2, element.y + (element.h - drawH) / 2, drawW, drawH);
  }
  ctx.restore();

  if (element.borderStyle) {
    ctx.save();
    ctx.strokeStyle = color(element.stroke ?? '#0F172A');
    ctx.lineWidth = Math.max(1, element.strokeWidth ?? 1);
    if (element.borderStyle === 'dashed') ctx.setLineDash([10, 6]);
    else if (element.borderStyle === 'dotted') ctx.setLineDash([2, 6]);
    roundRect(ctx, element.x, element.y, element.w, element.h, Math.max(0, element.borderRadius));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
}

/**
 * Icons are rasterised from the same SVG string the editor renders, so the
 * exported PNG is pixel-identical to the canvas.
 */
async function drawIcon(ctx: Ctx, element: IconSlideElement): Promise<void> {
  const icon = ICON_BY_ID[element.icon];
  if (!icon) return;
  const svg = iconToSvgDataUri(icon, {
    size: 512,
    color: color(element.color),
    strokeWidth: element.strokeWidth,
  });
  const image = await loadImage(svg);
  if (!image) return;
  // Match the SVG's default `xMidYMid meet` behaviour: fit, then centre.
  const scale = Math.min(element.w / 512, element.h / 512);
  const drawW = 512 * scale;
  const drawH = 512 * scale;
  ctx.save();
  if (element.shadow) {
    ctx.shadowColor = 'rgba(15, 23, 42, 0.28)';
    ctx.shadowBlur = Math.max(0, element.shadowBlur ?? 24);
    ctx.shadowOffsetY = 8;
  }
  ctx.drawImage(image, element.x + (element.w - drawW) / 2, element.y + (element.h - drawH) / 2, drawW, drawH);
  ctx.restore();
}

function drawTable(ctx: Ctx, element: TableSlideElement, deck: GeneratedDeck): void {
  const theme = DECK_THEMES[deck.theme] ?? DECK_THEMES.editorial;
  const columns = Math.max(1, ...element.rows.map((row) => row.length));
  const rowH = element.h / Math.max(1, element.rows.length);
  const colW = element.w / columns;
  const size = Math.max(6, element.fontSize);
  ctx.font = `${size}px Manrope, sans-serif`;
  ctx.textBaseline = 'middle';
  element.rows.forEach((row, rowIndex) => {
    for (let columnIndex = 0; columnIndex < columns; columnIndex += 1) {
      const x = element.x + columnIndex * colW;
      const y = element.y + rowIndex * rowH;
      const isHeader = element.headerRow && rowIndex === 0;
      ctx.fillStyle = isHeader ? color(theme.accent) : rowIndex % 2 === 0 ? color(theme.surface) : color(theme.background);
      ctx.fillRect(x, y, colW, rowH);
      ctx.strokeStyle = color(element.borderColor);
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, colW, rowH);
      ctx.fillStyle = isHeader ? '#FFFFFF' : color(theme.text);
      if (isHeader) ctx.font = `bold ${size}px Manrope, sans-serif`;
      ctx.fillText(row[columnIndex] ?? '', x + 10, y + rowH / 2, colW - 20);
      if (isHeader) ctx.font = `${size}px Manrope, sans-serif`;
    }
  });
  ctx.textBaseline = 'alphabetic';
}

function drawChart(ctx: Ctx, element: ChartSlideElement): void {
  const max = Math.max(1, ...element.values.map((value) => Math.abs(value)));
  const palette = element.colors.length ? element.colors.map(color) : ['#4F46E5'];
  if (element.chart === 'pie') {
    const total = element.values.reduce((sum, value) => sum + Math.abs(value), 0) || 1;
    const cx = element.x + element.w / 2;
    const cy = element.y + element.h / 2;
    const radius = Math.min(element.w, element.h) / 2 - 16;
    let angle = -Math.PI / 2;
    element.values.forEach((value, index) => {
      const sweep = (Math.abs(value) / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, angle, angle + sweep);
      ctx.closePath();
      ctx.fillStyle = palette[index % palette.length];
      ctx.fill();
      angle += sweep;
    });
  } else {
    const areaX = element.x + 40;
    const areaY = element.y + element.h - 40;
    const areaW = element.w - 60;
    const areaH = element.h - 80;
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(areaX, areaY);
    ctx.lineTo(areaX + areaW, areaY);
    ctx.stroke();
    const slot = areaW / Math.max(1, element.values.length);
    if (element.chart === 'line') {
      ctx.beginPath();
      element.values.forEach((value, index) => {
        const px = areaX + slot * (index + 0.5);
        const py = areaY - (Math.abs(value) / max) * areaH;
        if (index === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = palette[0];
      ctx.lineWidth = 3;
      ctx.stroke();
      element.values.forEach((value, index) => {
        const px = areaX + slot * (index + 0.5);
        const py = areaY - (Math.abs(value) / max) * areaH;
        ctx.beginPath();
        ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.fillStyle = palette[0];
        ctx.fill();
      });
    } else {
      element.values.forEach((value, index) => {
        const barH = (Math.abs(value) / max) * areaH;
        const x = areaX + slot * index + slot * 0.18;
        const y = areaY - barH;
        ctx.fillStyle = palette[index % palette.length];
        roundRect(ctx, x, y, slot * 0.64, barH, 8);
      });
    }
    ctx.fillStyle = '#64748B';
    ctx.font = '16px Manrope, sans-serif';
    ctx.textAlign = 'center';
    element.labels.forEach((label, index) => {
      ctx.fillText(label, areaX + slot * (index + 0.5), areaY + 28, slot - 4);
    });
    ctx.textAlign = 'left';
  }
  if (element.title) {
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 20px Manrope, sans-serif';
    ctx.fillText(element.title, element.x + 12, element.y + 28, element.w - 24);
  }
}

function canvasToBase64(canvas: HTMLCanvasElement): string {
  const dataUrl = canvas.toDataURL('image/png');
  const comma = dataUrl.indexOf(',');
  return comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
}

/** Renders the exact same 1280×720 element model used by preview, editor and slideshow. */
export async function renderSlideCanvas(
  slide: GeneratedSlide,
  deck: GeneratedDeck,
  _index: number,
  _total: number,
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available for PNG export.');

  drawBackground(ctx, slide, deck);
  const elements = [...(slide.elements ?? [])].sort((a, b) => a.z - b.z);
  for (const element of elements as SlideElement[]) {
    const opacity = elementOpacity(element) / 100;
    ctx.save();
    ctx.globalAlpha *= opacity;
    const flipX = element.flipH ? -1 : 1;
    const flipY = element.flipV ? -1 : 1;
    if (element.rotation || flipX < 0 || flipY < 0) {
      const cx = element.x + element.w / 2;
      const cy = element.y + element.h / 2;
      ctx.translate(cx, cy);
      if (element.rotation) ctx.rotate((element.rotation * Math.PI) / 180);
      if (flipX !== 1 || flipY !== 1) ctx.scale(flipX, flipY);
      ctx.translate(-cx, -cy);
    }
    switch (element.type) {
      case 'text':
        drawText(ctx, element);
        break;
      case 'shape':
        await drawShape(ctx, element);
        break;
      case 'image':
        await drawImage(ctx, element);
        break;
      case 'icon':
        await drawIcon(ctx, element);
        break;
      case 'table':
        drawTable(ctx, element, deck);
        break;
      case 'chart':
        drawChart(ctx, element);
        break;
      default:
        break;
    }
    ctx.restore();
  }
  return canvas;
}

export async function buildPngSlides(deck: GeneratedDeck): Promise<SafePngSlide[]> {
  const slides: SafePngSlide[] = [];
  for (let index = 0; index < deck.slides.length; index += 1) {
    const canvas = await renderSlideCanvas(deck.slides[index], deck, index, deck.slides.length);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Canvas is not available for PNG export.');
    slides.push({ fileName: `${String(index + 1).padStart(2, '0')}.png`, blob });
  }
  return slides;
}

export async function buildSafePngZip(deck: GeneratedDeck): Promise<SafePngResult> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const folder = zip.folder('slides') ?? zip;

  for (let index = 0; index < deck.slides.length; index += 1) {
    const canvas = await renderSlideCanvas(deck.slides[index], deck, index, deck.slides.length);
    folder.file(`${String(index + 1).padStart(2, '0')}.png`, canvasToBase64(canvas), { base64: true });
  }

  folder.file('README.txt', [
    'JH SlideCraft — Safe PNG Export',
    `Deck: ${deck.title}`,
    `Slides: ${deck.slides.length}`,
    `Each slide is a ${CANVAS_W}x${CANVAS_H} PNG with fonts flattened for reliable viewing.`,
  ].join('\n'));

  const base64 = await zip.generateAsync({ type: 'base64', compression: 'DEFLATE' });
  const safeName = deck.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'jh-slidecraft';
  return { base64, fileName: `${safeName}-png.zip` };
}

function base64ToBlob(base64: string, mime: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Blob([bytes], { type: mime });
}

export function downloadSafePngZip(base64: string, fileName: string): void {
  const url = URL.createObjectURL(base64ToBlob(base64, 'application/zip'));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export async function shareSafePngZip(base64: string, fileName: string): Promise<'shared' | 'downloaded'> {
  if (!Capacitor.isNativePlatform()) {
    downloadSafePngZip(base64, fileName);
    return 'downloaded';
  }
  await Filesystem.writeFile({
    path: fileName,
    data: base64,
    directory: Directory.Cache,
  });
  const { uri } = await Filesystem.getUri({ path: fileName, directory: Directory.Cache });
  await Share.share({
    title: fileName,
    text: 'PNG slides exported from JH SlideCraft',
    files: [uri],
    dialogTitle: 'Share PNG slides',
  });
  return 'shared';
}
