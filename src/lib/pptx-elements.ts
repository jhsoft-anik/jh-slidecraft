import { DECK_THEMES } from '@/config/themes';
import { iconToPngDataUri, ICON_BY_ID } from '@/features/studio/icon-library';
import { PPTX_SHAPE_MAP } from '@/features/studio/shape-geometry';
import type {
  BorderStyle,
  ChartSlideElement,
  GeneratedDeck,
  GeneratedSlide,
  IconSlideElement,
  ShapeSlideElement,
  SlideElement,
  TableSlideElement,
  TextSlideElement,
  ImageSlideElement,
} from '@/features/studio/types';
import { elementOpacity } from '@/features/studio/types';
import { pxToInches, SLIDE_HEIGHT, SLIDE_WIDTH } from './slide-geometry';

type PptxApi = import('pptxgenjs').default;
type Slide = ReturnType<PptxApi['addSlide']>;
/** Structural copy of pptxgenjs's ShadowProps (its namespace type is not exported). */
type ShadowProps = {
  type: 'outer' | 'inner' | 'none';
  opacity?: number;
  color?: string;
  blur?: number;
  offset?: number;
  angle?: number;
};

const SHADOW: ShadowProps = {
  type: 'outer',
  color: '0F172A',
  opacity: 0.35,
  blur: 12,
  offset: 4,
  angle: 90,
};

/** PowerPoint's shadow blur is in points; the canvas stores slide pixels. */
function shadowFor(element: { shadow?: boolean; shadowBlur?: number }): ShadowProps | undefined {
  if (!element.shadow) return undefined;
  return { ...SHADOW, blur: Math.min(100, Math.max(0, (element.shadowBlur ?? 24) * 0.75)) };
}

function hex(color: string): string {
  return color.replace(/^#/, '');
}

function parseHex(value: string): [number, number, number] | null {
  const clean = hex(value).trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

/**
 * PowerPoint text runs have no transparency channel, so an element's opacity
 * is baked into the glyph colour against the slide background — the exported
 * deck then matches what the canvas shows.
 */
function blendOnto(fg: string, bg: string, opacity: number): string {
  if (opacity >= 1) return hex(fg);
  const from = parseHex(fg);
  const to = parseHex(bg);
  if (!from || !to) return hex(fg);
  const mix = from.map((channel, index) => Math.round(channel * opacity + to[index] * (1 - opacity)));
  return mix.map((channel) => channel.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function mixHex(a: string, b: string, t: number): string {
  const from = parseHex(a);
  const to = parseHex(b);
  if (!from || !to) return hex(a);
  const mix = from.map((channel, index) => Math.round(channel + (to[index] - channel) * Math.min(1, Math.max(0, t))));
  return mix.map((channel) => channel.toString(16).padStart(2, '0')).join('').toUpperCase();
}

/** Background colour under an element's centre — used to bake text opacity. */
function backgroundAt(
  background: GeneratedSlide['background'],
  fallback: string,
  element: SlideElement,
): string {
  if (!background) return hex(fallback);
  if (background.kind !== 'gradient') return hex(background.color);
  const second = background.color2 ?? fallback;
  const t =
    background.vertical === false
      ? (element.x + element.w / 2) / SLIDE_WIDTH
      : (element.y + element.h / 2) / SLIDE_HEIGHT;
  return mixHex(background.color, second, t);
}

function fontFace(family: string): string {
  return family.split(',')[0].replace(/["']/g, '').trim() || 'Manrope';
}

function dashType(style: BorderStyle | undefined): 'solid' | 'dash' | 'sysDot' {
  if (style === 'dashed') return 'dash';
  if (style === 'dotted') return 'sysDot';
  return 'solid';
}

function transparencyFor(element: { opacity?: number }): number {
  return 100 - elementOpacity(element as SlideElement);
}

function valignOf(value: string | undefined): 'top' | 'middle' | 'bottom' {
  return value === 'middle' ? 'middle' : value === 'bottom' ? 'bottom' : 'top';
}

/** Strips the visual list prefixes when native PowerPoint bullets are used. */
function stripListPrefixes(value: string): string {
  return value
    .split('\n')
    .map((line) => line.replace(/^\s*(?:[•●▪–-]|\d+[.)])\s+/, ''))
    .join('\n');
}

function addText(page: Slide, element: TextSlideElement, background: string): void {
  const listStyle = element.listStyle ?? 'none';
  const usesNativeList = listStyle === 'bullet' || listStyle === 'numbered';
  const value = usesNativeList ? stripListPrefixes(element.text) : element.text;
  const padding = element.padding ?? 0;

  page.addText(value, {
    x: pxToInches(element.x),
    y: pxToInches(element.y),
    w: pxToInches(element.w),
    h: pxToInches(element.h),
    fontFace: fontFace(element.fontFamily),
    fontSize: Math.max(6, element.fontSize * 0.75),
    bold: element.bold,
    italic: element.italic,
    underline: element.underline ? { style: 'sng' } : undefined,
    align: element.align,
    color: blendOnto(element.color, background, elementOpacity(element) / 100),
    valign: valignOf(element.valign),
    breakLine: false,
    lineSpacingMultiple: element.lineHeight,
    // `margin` is expressed in points; the model stores slide pixels.
    margin: Math.round(padding * 0.75),
    charSpacing: element.letterSpacing ? element.letterSpacing * 0.75 : undefined,
    fill: element.backgroundColor ? { color: hex(element.backgroundColor) } : undefined,
    bullet: listStyle === 'bullet' ? { type: 'bullet' } : listStyle === 'numbered' ? { type: 'number' } : undefined,
    flipH: element.flipH || undefined,
    flipV: element.flipV || undefined,
    fit: 'shrink',
  });
}

function addShape(pptx: PptxApi, page: Slide, element: ShapeSlideElement): void {
  const isLine = element.shape === 'line';
  const transparency = transparencyFor(element);
  const options: Record<string, unknown> = {
    x: pxToInches(element.x),
    y: pxToInches(element.y),
    w: pxToInches(element.w),
    h: pxToInches(element.h),
    rotate: element.rotation ?? 0,
    flipH: element.flipH || undefined,
    flipV: element.flipV || undefined,
    shadow: shadowFor(element),
    line: isLine
      ? {
          color: hex(element.stroke),
          width: Math.max(1, element.strokeWidth || 1),
          dashType: dashType(element.borderStyle),
          transparency,
        }
      : element.strokeWidth > 0
        ? {
            color: hex(element.stroke),
            width: element.strokeWidth,
            dashType: dashType(element.borderStyle),
            transparency,
          }
        : { color: hex(element.fill), transparency: 100 },
  };
  if (!isLine) options.fill = { color: hex(element.fill), transparency };
  if (element.text && !isLine) {
    options.text = element.text;
    options.fontSize = Math.max(6, element.textSize * 0.75);
    options.color = hex(element.textColor);
    options.bold = true;
    options.align = 'center';
    options.valign = 'mid';
    options.margin = 0.02;
    options.fit = 'shrink';
  }
  // A custom corner radius turns a plain rectangle into a native roundRect so
  // the softened corner survives editing in PowerPoint.
  let shapeType = PPTX_SHAPE_MAP[element.shape] as keyof typeof pptx.ShapeType;
  if ((element.shape === 'rect' || element.shape === 'roundRect') && (element.radius ?? 0) > 0) {
    const halfShortSide = Math.max(1, Math.min(element.w, element.h) / 2);
    options.rectRadius = Math.min(1, Math.max(0, (element.radius ?? 24) / halfShortSide));
    if (element.shape === 'rect') shapeType = 'roundRect';
  }
  page.addShape(pptx.ShapeType[shapeType], options as Parameters<Slide['addShape']>[1]);
}

function addImage(pptx: PptxApi, page: Slide, element: ImageSlideElement): void {
  const fullyRounded =
    element.borderRadius > 0 && element.borderRadius >= Math.min(element.w, element.h) / 2 - 1;
  page.addImage({
    data: element.src,
    x: pxToInches(element.x),
    y: pxToInches(element.y),
    w: pxToInches(element.w),
    h: pxToInches(element.h),
    transparency: transparencyFor(element),
    rotate: element.rotation ?? 0,
    flipH: element.flipH || undefined,
    flipV: element.flipV || undefined,
    rounding: fullyRounded,
    shadow: shadowFor(element),
    sizing: {
      type: element.objectFit === 'cover' ? 'crop' : 'contain',
      w: pxToInches(element.w),
      h: pxToInches(element.h),
    },
  });

  // pptxgenjs cannot stroke a picture, so a transparent rounded rect
  // reproduces the canvas border exactly.
  if (element.borderStyle) {
    page.addShape(pptx.ShapeType.rect, {
      x: pxToInches(element.x),
      y: pxToInches(element.y),
      w: pxToInches(element.w),
      h: pxToInches(element.h),
      fill: { color: 'FFFFFF', transparency: 100 },
      rotate: element.rotation ?? 0,
      flipH: element.flipH || undefined,
      flipV: element.flipV || undefined,
      line: {
        color: hex(element.stroke ?? '#0F172A'),
        width: Math.max(1, element.strokeWidth ?? 1),
        dashType: dashType(element.borderStyle),
      },
    } as Parameters<Slide['addShape']>[1]);
  }
}

async function addIcon(page: Slide, element: IconSlideElement): Promise<void> {
  const icon = ICON_BY_ID[element.icon];
  if (!icon) return;
  const data = await iconToPngDataUri(icon, {
    size: 512,
    color: `#${hex(element.color)}`,
    strokeWidth: element.strokeWidth,
  });
  page.addImage({
    data,
    x: pxToInches(element.x),
    y: pxToInches(element.y),
    w: pxToInches(element.w),
    h: pxToInches(element.h),
    transparency: transparencyFor(element),
    rotate: element.rotation ?? 0,
    flipH: element.flipH || undefined,
    flipV: element.flipV || undefined,
    shadow: shadowFor(element),
    sizing: {
      type: 'contain',
      w: pxToInches(element.w),
      h: pxToInches(element.h),
    },
  });
}

function addTable(pptx: PptxApi, page: Slide, element: TableSlideElement, deck: GeneratedDeck): void {
  const theme = DECK_THEMES[deck.theme] ?? DECK_THEMES.editorial;
  const columns = Math.max(1, ...element.rows.map((row) => row.length));
  const rows = element.rows.map((row, rowIndex) =>
    Array.from({ length: columns }, (_, columnIndex) => {
      const isHeader = element.headerRow && rowIndex === 0;
      return {
        text: row[columnIndex] ?? '',
        options: {
          fontSize: Math.max(6, element.fontSize * 0.75),
          color: isHeader ? 'FFFFFF' : hex(theme.text),
          bold: isHeader,
          fill: { color: isHeader ? hex(theme.accent) : rowIndex % 2 === 0 ? hex(theme.surface) : hex(theme.background) },
          border: { type: 'solid', pt: 1, color: hex(element.borderColor) },
          valign: 'middle',
          margin: 0.04,
        },
      };
    }),
  );
  page.addTable(rows as Parameters<Slide['addTable']>[0], {
    x: pxToInches(element.x),
    y: pxToInches(element.y),
    w: pxToInches(element.w),
    h: pxToInches(element.h),
    colW: Array(columns).fill(pxToInches(element.w / columns)),
    rowH: pxToInches(element.h / Math.max(1, element.rows.length)),
    fontFace: fontFace(theme.font),
    border: { type: 'solid', pt: 1, color: hex(element.borderColor) },
    valign: 'middle',
    transparency: transparencyFor(element),
  });
  void pptx;
}

function addChart(pptx: PptxApi, page: Slide, element: ChartSlideElement): void {
  const type = element.chart === 'pie' ? 'pie' : element.chart === 'line' ? 'line' : 'bar';
  const max = Math.max(1, ...element.values.map((value) => Math.abs(value)));
  page.addChart(pptx.ChartType[type], [
    {
      name: element.title || 'Values',
      labels: element.labels,
      values: element.values.map((value) => Math.abs(value)),
    },
  ], {
    x: pxToInches(element.x),
    y: pxToInches(element.y),
    w: pxToInches(element.w),
    h: pxToInches(element.h),
    chartColors: element.colors.length ? element.colors.map(hex) : ['4F46E5'],
    showLegend: element.chart === 'pie',
    showTitle: Boolean(element.title),
    title: element.title,
    catAxisOrientation: 'minMax',
    valAxisMaxVal: max * 1.2,
    valAxisMinVal: 0,
    rotate: element.rotation ?? 0,
  } as Parameters<Slide['addChart']>[2]);
}

/** Renders the explicit element model so manual editor changes survive export exactly. */
export async function addElementsSlide(
  pptx: PptxApi,
  slide: GeneratedSlide,
  deck: GeneratedDeck,
): Promise<void> {
  const theme = DECK_THEMES[deck.theme] ?? DECK_THEMES.editorial;
  const page = pptx.addSlide();
  const background = slide.background;

  if (background?.kind === 'gradient') {
    page.background = { color: hex(background.color) };
    page.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: background.vertical === false ? 0 : pxToInches(360),
      w: 13.333,
      h: pxToInches(360),
      fill: { color: hex(background.color2 ?? theme.accentSoft), transparency: 45 },
      line: { color: hex(background.color2 ?? theme.accentSoft), transparency: 100 },
    } as Parameters<Slide['addShape']>[1]);
  } else {
    page.background = { color: hex(background?.color ?? theme.background) };
  }

  const elements = [...(slide.elements ?? [])].sort((a, b) => a.z - b.z);
  for (const element of elements as SlideElement[]) {
    switch (element.type) {
      case 'text':
        addText(page, element, backgroundAt(background, theme.background, element));
        break;
      case 'shape':
        addShape(pptx, page, element);
        break;
      case 'image':
        addImage(pptx, page, element);
        break;
      case 'icon':
        await addIcon(page, element);
        break;
      case 'table':
        addTable(pptx, page, element, deck);
        break;
      case 'chart':
        addChart(pptx, page, element);
        break;
      default:
        break;
    }
  }

  if (slide.notes) page.addNotes(slide.notes);
}
