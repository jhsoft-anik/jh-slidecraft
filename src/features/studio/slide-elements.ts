import { DECK_THEMES, getTemplate } from '@/config/themes';
import { hexToRgb, mixHex } from '@/lib/color';
import { SLIDE_HEIGHT, SLIDE_WIDTH, clamp } from '@/lib/slide-geometry';
import {
  newSlideElementId,
  type ChartKind,
  type ChartSlideElement,
  type GeneratedDeck,
  type GeneratedSlide,
  type IconSlideElement,
  type ImageSlideElement,
  type LayoutPreset,
  type ShapeKind,
  type ShapeSlideElement,
  type SlideElement,
  type TableSlideElement,
  type TextAlign,
  type TextSlideElement,
} from './types';

type Palette = {
  background: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  accentSoft: string;
  font: string;
  /** Bengali / bilingual decks need wider glyph advances when measuring. */
  wide: boolean;
};

function palette(deck: GeneratedDeck): Palette {
  const theme = DECK_THEMES[deck.theme] ?? DECK_THEMES.editorial;
  const withHash = (value: string) => (value.startsWith('#') ? value : `#${value}`);
  const wide = deck.language === 'bn' || deck.language === 'bilingual';
  return {
    background: withHash(theme.background),
    surface: withHash(theme.surface),
    text: withHash(theme.text),
    muted: withHash(theme.muted),
    accent: withHash(theme.accent),
    accentSoft: withHash(theme.accentSoft),
    font: wide
      ? '"Noto Sans Bengali Variable", "Nirmala UI", Vrinda, sans-serif'
      : `${theme.font}, sans-serif`,
    wide,
  };
}

/**
 * Text colour that stays readable on top of `bg`. Uses WCAG relative
 * luminance so a bold accent-filled cover slide keeps its contrast in both
 * light and dark accents: white, dark slate and pure black are each tried
 * and the highest-contrast one wins (one of them always clears 4.5:1).
 */
function readableOn(bg: string): string {
  const [r, g, b] = hexToRgb(bg).map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const contrastWith = (ink: string): number => {
    const [ir, ig, ib] = hexToRgb(ink).map((channel) => {
      const c = channel / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    const inkLuminance = 0.2126 * ir + 0.7152 * ig + 0.0722 * ib;
    const [hi, lo] = inkLuminance > luminance ? [inkLuminance, luminance] : [luminance, inkLuminance];
    return (hi + 0.05) / (lo + 0.05);
  };
  const candidates = ['#FFFFFF', '#0F172A', '#000000'];
  let best = candidates[0];
  let bestRatio = 0;
  for (const candidate of candidates) {
    const ratio = contrastWith(candidate);
    if (ratio > bestRatio) {
      bestRatio = ratio;
      best = candidate;
    }
  }
  return best;
}

/** Average glyph advance as a fraction of the font size. */
const LATIN_ADVANCE = 0.52;
/** Bengali matra/kar clusters and mixed BN+EN runs are measurably wider. */
const BENGALI_ADVANCE = 0.62;
/** Text never shrinks below this — past it the layout should change instead. */
const MIN_FONT_SIZE = 10;

/**
 * Dynamic font shrinking. Measures how many wrapped lines the text needs at a
 * given size and steps down (1px at a time) until the block fits the box.
 * Bengali and bilingual decks use a wider per-glyph advance so a BN sentence
 * inside a pyramid tier or chevron step shrinks before it can overflow.
 */
function autoFontSize(
  text: string,
  base: number,
  boxW: number,
  boxH: number,
  p?: Palette,
  lineHeight = 1.38,
): number {
  const advance = p?.wide ? BENGALI_ADVANCE : LATIN_ADVANCE;
  let size = Math.max(MIN_FONT_SIZE, Math.round(base));
  while (size > MIN_FONT_SIZE) {
    const charsPerLine = Math.max(6, Math.floor(boxW / (size * advance)));
    const explicitLines = text.split('\n').length;
    const wrappedLines = text
      .split('\n')
      .reduce((total, line) => total + Math.max(1, Math.ceil(line.length / charsPerLine)), 0);
    const lines = Math.max(explicitLines, wrappedLines);
    if (lines * size * lineHeight <= boxH) break;
    size -= 1;
  }
  return Math.max(MIN_FONT_SIZE, size);
}

function text(
  value: string,
  x: number,
  y: number,
  w: number,
  h: number,
  p: Palette,
  overrides: Partial<TextSlideElement> = {},
): TextSlideElement {
  const lineHeight = overrides.lineHeight ?? 1.3;
  const size = overrides.fontSize ?? autoFontSize(value, 28, w, h, p, lineHeight);
  return {
    id: newSlideElementId(),
    type: 'text',
    x,
    y,
    w,
    h,
    z: 0,
    text: value,
    fontFamily: p.font,
    bold: false,
    italic: false,
    underline: false,
    align: 'left' as TextAlign,
    color: p.text,
    lineHeight,
    ...overrides,
    fontSize: size,
  };
}

function shape(
  kind: ShapeKind,
  x: number,
  y: number,
  w: number,
  h: number,
  p: Palette,
  overrides: Partial<ShapeSlideElement> = {},
): ShapeSlideElement {
  return {
    id: newSlideElementId(),
    type: 'shape',
    x,
    y,
    w,
    h,
    z: 0,
    shape: kind,
    fill: p.accent,
    stroke: p.accent,
    strokeWidth: 1,
    text: '',
    textColor: '#FFFFFF',
    textSize: 22,
    ...overrides,
  };
}

function image(src: string, x: number, y: number, w: number, h: number): ImageSlideElement {
  return {
    id: newSlideElementId(),
    type: 'image',
    x,
    y,
    w,
    h,
    z: 0,
    src,
    objectFit: 'cover',
    borderRadius: 14,
  };
}

function icon(iconId: string, x: number, y: number, size: number, p: Palette): IconSlideElement {
  return {
    id: newSlideElementId(),
    type: 'icon',
    x,
    y,
    w: size,
    h: size,
    z: 0,
    icon: iconId,
    color: p.accent,
    strokeWidth: 2,
  };
}

function table(rows: string[][], x: number, y: number, w: number, h: number, p: Palette): TableSlideElement {
  // Shrink the cell font with the longest entry so a wide table never spills
  // past its column; Bengali cells are measured with the wider advance.
  const longest = rows.reduce((max, row) => Math.max(max, ...row.map((cell) => cell.length)), 0);
  const columns = Math.max(1, ...rows.map((row) => row.length));
  const advance = p.wide ? BENGALI_ADVANCE : LATIN_ADVANCE;
  const perCellW = w / columns;
  const fitted = Math.floor(perCellW / Math.max(1, longest) / advance);
  const rowBudget = Math.floor((h / Math.max(1, rows.length)) / 1.5);
  return {
    id: newSlideElementId(),
    type: 'table',
    x,
    y,
    w,
    h,
    z: 0,
    rows: rows.map((row) => row.map(String)),
    headerRow: true,
    fontSize: clamp(Math.min(rows.length > 7 ? 17 : 21, fitted, rowBudget), 9, 28),
    borderColor: p.muted,
  };
}

function chart(
  labels: string[],
  values: number[],
  title: string,
  x: number,
  y: number,
  w: number,
  h: number,
  p: Palette,
  kind: ChartKind = 'bar',
): ChartSlideElement {
  return {
    id: newSlideElementId(),
    type: 'chart',
    x,
    y,
    w,
    h,
    z: 0,
    chart: kind,
    labels,
    values,
    colors: [p.accent, p.accentSoft, p.muted],
    title,
  };
}

function withZ(elements: SlideElement[]): SlideElement[] {
  return elements.map((element, index) => ({ ...element, z: index }));
}

function bulletLines(slide: GeneratedSlide): string[] {
  return slide.bullets.filter((bullet) => bullet.trim().length > 0);
}

function buildTitleElements(slide: GeneratedSlide, p: Palette): SlideElement[] {
  const subtitle = slide.bullets[0] ?? '';
  const ink = readableOn(p.accent);
  const sub = mixHex(ink, p.accent, 0.15);
  return [
    // Bold cover: the whole canvas takes the accent so the deck's palette
    // reads instantly, whatever topic the auto-picker chose. Filled as a
    // background-role rect so projector mode maps it to black + white text.
    shape('rect', 0, 0, SLIDE_WIDTH, SLIDE_HEIGHT, p, {
      fill: p.accent,
      stroke: p.accent,
      strokeWidth: 0,
      locked: true,
    }),
    text(slide.title, 92, 200, 1040, 230, p, {
      fontSize: autoFontSize(slide.title, 62, 1040, 230, p, 1.1),
      bold: true,
      align: 'center',
      color: ink,
      lineHeight: 1.1,
    }),
    text(subtitle, 160, 450, 960, 100, p, {
      fontSize: autoFontSize(subtitle, 28, 960, 100, p, 1.3),
      align: 'center',
      color: sub,
    }),
    text('JH SLIDECRAFT', 92, 640, 600, 40, p, {
      fontSize: 16,
      bold: true,
      color: ink,
    }),
  ];
}

function buildSectionElements(slide: GeneratedSlide, p: Palette): SlideElement[] {
  const subtitle = slide.bullets[0] ?? '';
  const ink = readableOn(p.accent);
  const sub = mixHex(ink, p.accent, 0.15);
  return [
    shape('rect', 0, 0, SLIDE_WIDTH, SLIDE_HEIGHT, p, {
      fill: p.accent,
      stroke: p.accent,
      strokeWidth: 0,
      locked: true,
    }),
    text(slide.title, 110, 240, 1060, 220, p, {
      fontSize: autoFontSize(slide.title, 58, 1060, 220, p, 1.1),
      bold: true,
      align: 'center',
      color: ink,
      lineHeight: 1.1,
    }),
    text(subtitle, 160, 480, 960, 90, p, {
      fontSize: autoFontSize(subtitle, 27, 960, 90, p, 1.3),
      align: 'center',
      color: sub,
    }),
    text('JH SLIDECRAFT', 110, 640, 600, 40, p, {
      fontSize: 16,
      bold: true,
      color: ink,
    }),
  ];
}

function splitIntoColumns(bullets: string[]): string[][] {
  if (bullets.length <= 6) return [bullets];
  const columns = bullets.length > 10 ? 2 : 1;
  if (columns === 1) return [bullets];
  const per = Math.ceil(bullets.length / 2);
  return [bullets.slice(0, per), bullets.slice(per)];
}

function buildContentElements(slide: GeneratedSlide, p: Palette): SlideElement[] {
  const elements: SlideElement[] = [
    shape('rect', 0, 0, 14, SLIDE_HEIGHT, p, { fill: p.accent, stroke: p.accent, strokeWidth: 0 }),
    shape('roundRect', 68, 52, 104, 52, p, { fill: p.accentSoft, stroke: p.accentSoft, strokeWidth: 0 }),
    text(String(slide.id).padStart(2, '0'), 68, 52, 104, 52, p, {
      fontSize: 21,
      bold: true,
      align: 'center',
      color: p.accent,
      lineHeight: 1,
    }),
    text(slide.title, 68, 128, 1144, 120, p, {
      fontSize: autoFontSize(slide.title, 46, 1144, 120, p, 1.12),
      bold: true,
      lineHeight: 1.12,
    }),
  ];

  const bullets = bulletLines(slide);
  const columns = splitIntoColumns(bullets);
  const width = columns.length === 2 ? 540 : 1120;
  columns.forEach((column, columnIndex) => {
    const x = 68 + columnIndex * (width + 36);
    const value = column.map((line) => `•  ${line}`).join('\n');
    elements.push(
      text(value, x, 276, width, 360, p, {
        fontSize: autoFontSize(value, 29, width, 360, p, 1.38),
        color: p.text,
        lineHeight: 1.38,
      }),
    );
  });

  elements.push(
    text(`${slide.id} / ${slide.id}`, 1070, 662, 140, 30, p, {
      fontSize: 15,
      align: 'right',
      color: p.muted,
    }),
  );

  if (slide.image) {
    elements.push(image(slide.image.dataUrl, 930, 420, 270, 180));
  }
  return elements;
}

function buildArrowFlowElements(slide: GeneratedSlide, p: Palette): SlideElement[] {
  const elements: SlideElement[] = [
    shape('rect', 0, 0, 14, SLIDE_HEIGHT, p, { fill: p.accent, stroke: p.accent, strokeWidth: 0 }),
    text(slide.title, 68, 100, 1144, 130, p, {
      fontSize: autoFontSize(slide.title, 44, 1144, 130, p, 1.12),
      bold: true,
      lineHeight: 1.12,
    }),
  ];
  // The Design Skill allows at most 4 short steps; older decks may hold more,
  // so the grid still adapts (2 rows of 4) rather than clipping them.
  const steps = bulletLines(slide).slice(0, 8);
  const rows = steps.length > 4 ? 2 : 1;
  const perRow = Math.ceil(steps.length / rows);
  const availableHeight = rows === 2 ? 320 : 360;
  const stepHeight = rows === 2 ? 116 : 168;
  steps.forEach((step, index) => {
    const row = Math.floor(index / perRow);
    const inRow = index % perRow;
    const countInRow = Math.min(perRow, steps.length - row * perRow);
    const gap = 18;
    const width = (1120 - gap * (countInRow - 1)) / countInRow;
    const x = 80 + inRow * (width + gap);
    const y = 280 + row * (availableHeight / rows + 16);
    const labelW = Math.max(40, width - 58);
    const labelH = stepHeight - 24;
    elements.push(
      shape('chevron', x, y, width, stepHeight, p, {
        fill: index % 2 === 0 ? p.accent : p.accentSoft,
        stroke: p.accent,
        textColor: index % 2 === 0 ? '#FFFFFF' : p.text,
      }),
      // Zero-overflow guard: the chevron label shrinks until it fits the step.
      text(step, x + 22, y + 12, labelW, labelH, p, {
        fontSize: autoFontSize(step, 22, labelW, labelH, p, 1.18),
        bold: true,
        align: 'center',
        color: index % 2 === 0 ? '#FFFFFF' : p.text,
        lineHeight: 1.18,
      }),
    );
  });
  return elements;
}

function buildPyramidElements(slide: GeneratedSlide, p: Palette): SlideElement[] {
  const elements: SlideElement[] = [
    shape('rect', 0, 0, 14, SLIDE_HEIGHT, p, { fill: p.accent, stroke: p.accent, strokeWidth: 0 }),
    text(slide.title, 68, 100, 1144, 130, p, {
      fontSize: autoFontSize(slide.title, 44, 1144, 130, p, 1.12),
      bold: true,
      lineHeight: 1.12,
    }),
  ];
  const tiers = bulletLines(slide).slice(0, 7);
  const tierHeight = Math.min(96, 360 / Math.max(1, tiers.length));
  tiers.forEach((tier, index) => {
    const width = 980 * (1 - index * (0.62 / Math.max(1, tiers.length)));
    const x = (SLIDE_WIDTH - width) / 2;
    const y = 250 + index * (tierHeight + 8);
    // Inset by 40px per side: the trapezoid narrows towards the top, so the
    // usable label width is the tier width minus both insets.
    const labelW = Math.max(40, width - 80);
    const labelH = tierHeight - 16;
    elements.push(
      shape('trapezoid', x, y, width, tierHeight, p, {
        fill: index % 2 === 0 ? p.accent : p.accentSoft,
        stroke: p.accent,
        textColor: index % 2 === 0 ? '#FFFFFF' : p.text,
      }),
      // Zero-overflow guard: a bilingual tier shrinks rather than spilling out.
      text(tier, x + 40, y + 8, labelW, labelH, p, {
        fontSize: autoFontSize(tier, 22, labelW, labelH, p, 1.12),
        bold: true,
        align: 'center',
        color: index % 2 === 0 ? '#FFFFFF' : p.text,
        lineHeight: 1.12,
      }),
    );
  });
  return elements;
}

function buildTableElements(slide: GeneratedSlide, p: Palette): SlideElement[] {
  const rows = slide.tableRows?.length
    ? slide.tableRows
    : bulletLines(slide).map((bullet, index) => [String(index + 1), bullet, '']);
  return [
    shape('rect', 0, 0, 14, SLIDE_HEIGHT, p, { fill: p.accent, stroke: p.accent, strokeWidth: 0 }),
    text(slide.title, 68, 80, 1144, 130, p, {
      fontSize: autoFontSize(slide.title, 44, 1144, 130, p, 1.12),
      bold: true,
      lineHeight: 1.12,
    }),
    table(rows, 68, 236, 1144, Math.min(410, 110 + rows.length * 52), p),
  ];
}

function buildChartElements(slide: GeneratedSlide, p: Palette): SlideElement[] {
  const data = slide.chartData ?? {
    labels: bulletLines(slide).slice(0, 8).map((_, index) => `Item ${index + 1}`),
    values: bulletLines(slide).slice(0, 8).map((_, index) => 40 + ((index * 17) % 60)),
    label: 'Values',
  };
  return [
    shape('rect', 0, 0, 14, SLIDE_HEIGHT, p, { fill: p.accent, stroke: p.accent, strokeWidth: 0 }),
    text(slide.title, 68, 80, 1144, 130, p, {
      fontSize: autoFontSize(slide.title, 44, 1144, 130, p, 1.12),
      bold: true,
      lineHeight: 1.12,
    }),
    chart(data.labels, data.values, data.label, 96, 236, 1088, 400, p),
  ];
}

function buildCodeElements(slide: GeneratedSlide, p: Palette): SlideElement[] {
  const code = slide.codeSnippet || slide.bullets.join('\n');
  return [
    shape('rect', 0, 0, SLIDE_WIDTH, SLIDE_HEIGHT, p, {
      fill: p.background,
      stroke: p.background,
      strokeWidth: 0,
    }),
    shape('roundRect', 68, 52, 104, 52, p, { fill: p.accentSoft, stroke: p.accentSoft, strokeWidth: 0 }),
    text('CODE', 68, 52, 104, 52, p, {
      fontSize: 21,
      bold: true,
      align: 'center',
      color: p.accent,
      lineHeight: 1,
    }),
    text(slide.title, 68, 128, 1144, 110, p, {
      fontSize: autoFontSize(slide.title, 42, 1144, 110, p, 1.12),
      bold: true,
      lineHeight: 1.12,
    }),
    shape('roundRect', 68, 260, 1144, 388, p, {
      fill: '#1E1E1E',
      stroke: p.accent,
      strokeWidth: 2,
    }),
    text(code, 100, 286, 1080, 336, p, {
      fontFamily: '"JetBrains Mono", Consolas, monospace',
      fontSize: autoFontSize(code, 22, 1080, 336, p, 1.35),
      color: '#D4D4D4',
      lineHeight: 1.35,
    }),
  ];
}

function buildConclusionElements(slide: GeneratedSlide, p: Palette): SlideElement[] {
  const elements: SlideElement[] = [
    shape('rect', 0, 0, SLIDE_WIDTH, SLIDE_HEIGHT, p, {
      fill: p.background,
      stroke: p.background,
      strokeWidth: 0,
    }),
    shape('roundRect', 260, 150, 760, 440, p, {
      fill: p.accentSoft,
      stroke: p.accent,
      strokeWidth: 2,
    }),
    text(slide.title, 310, 190, 660, 120, p, {
      fontSize: autoFontSize(slide.title, 42, 660, 120, p, 1.12),
      bold: true,
      align: 'center',
      lineHeight: 1.12,
    }),
  ];
  const bullets = bulletLines(slide);
  const lines = bullets.length ? bullets.map((line) => `✓  ${line}`).join('\n') : 'Key takeaways go here.';
  elements.push(
    text(lines, 320, 330, 640, 220, p, {
      fontSize: autoFontSize(lines, 26, 640, 220, p, 1.4),
      lineHeight: 1.4,
    }),
  );
  if (slide.image) elements.push(image(slide.image.dataUrl, 950, 480, 240, 150));
  return elements;
}

export function buildElementsForSlide(slide: GeneratedSlide, deck: GeneratedDeck): SlideElement[] {
  const p = palette(deck);
  let elements: SlideElement[];
  switch (slide.layout) {
    case 'title':
      elements = buildTitleElements(slide, p);
      break;
    case 'section':
      elements = buildSectionElements(slide, p);
      break;
    case 'arrow_flow':
      elements = buildArrowFlowElements(slide, p);
      break;
    case 'pyramid':
      elements = buildPyramidElements(slide, p);
      break;
    case 'table':
      elements = buildTableElements(slide, p);
      break;
    case 'chart':
      elements = buildChartElements(slide, p);
      break;
    case 'code':
      elements = buildCodeElements(slide, p);
      break;
    case 'conclusion':
      elements = buildConclusionElements(slide, p);
      break;
    case 'content':
    default:
      elements = buildContentElements(slide, p);
      break;
  }
  return withZ(elements);
}

/**
 * Builds a fresh element set for one of the Apply Layout drawer presets.
 * Existing slide copy (title / bullets) is reused so applying a layout never
 * destroys the presenter's content.
 */
export function buildLayoutPresetElements(
  slide: GeneratedSlide,
  preset: LayoutPreset,
  deck: GeneratedDeck,
): SlideElement[] {
  const p = palette(deck);
  const bullets = bulletLines(slide);
  const title = slide.title || 'Slide title';

  const heading = (fontSize = 46, y = 100, h = 120): TextSlideElement =>
    text(title, 68, y, 1144, h, p, {
      fontSize: autoFontSize(title, fontSize, 1144, h, p, 1.12),
      bold: true,
      lineHeight: 1.12,
    });

  switch (preset) {
    case 'blank':
      return [];

    case 'title':
      return withZ(buildTitleElements({ ...slide, title, bullets }, p));

    case 'twoColumn': {
      const left = bullets.slice(0, Math.ceil(bullets.length / 2));
      const right = bullets.slice(Math.ceil(bullets.length / 2));
      const render = (lines: string[], x: number): SlideElement => {
        const value = lines.map((line) => `•  ${line}`).join('\n') || 'Add a point';
        return text(value, x, 280, 540, 340, p, {
          fontSize: autoFontSize(value, 27, 540, 340, p, 1.4),
          lineHeight: 1.4,
        });
      };
      return withZ([
        shape('rect', 0, 0, 14, SLIDE_HEIGHT, p, { fill: p.accent, stroke: p.accent, strokeWidth: 0 }),
        heading(),
        render(left, 68),
        render(right, 672),
        shape('rect', 640, 260, 2, 380, p, { fill: p.muted, stroke: p.muted, strokeWidth: 0 }),
      ]);
    }

    case 'comparison': {
      const half = Math.ceil(bullets.length / 2);
      const column = (label: string, lines: string[], x: number): SlideElement[] => {
        const value = lines.map((line) => `•  ${line}`).join('\n') || 'Add a point';
        return [
        shape('roundRect', x, 250, 540, 56, p, { fill: p.accent, stroke: p.accent, strokeWidth: 0 }),
        text(label, x + 16, 258, 508, 42, p, {
          fontSize: autoFontSize(label, 24, 508, 42, p, 1.2),
          bold: true,
          align: 'center',
          color: '#FFFFFF',
          lineHeight: 1.2,
        }),
        shape('roundRect', x, 320, 540, 300, p, {
          fill: p.surface,
          stroke: p.muted,
          strokeWidth: 1,
          borderStyle: 'dashed',
        }),
        text(value, x + 24, 344, 492, 252, p, {
          fontSize: autoFontSize(value, 24, 492, 252, p, 1.4),
          lineHeight: 1.4,
        }),
        ];
      };
      return withZ([
        shape('rect', 0, 0, 14, SLIDE_HEIGHT, p, { fill: p.accent, stroke: p.accent, strokeWidth: 0 }),
        heading(44, 90, 110),
        ...column('Option A', bullets.slice(0, half), 68),
        ...column('Option B', bullets.slice(half), 672),
      ]);
    }

    case 'kpi': {
      const primary = bullets[0] ?? '87%';
      const rest = bullets.slice(1, 4);
      return withZ([
        shape('rect', 0, 0, SLIDE_WIDTH, SLIDE_HEIGHT, p, { fill: p.background, stroke: p.background, strokeWidth: 0 }),
        text(title, 68, 70, 1144, 90, p, {
          fontSize: autoFontSize(title, 42, 1144, 90, p, 1.12),
          bold: true,
          align: 'center',
          lineHeight: 1.12,
        }),
        shape('roundRect', 340, 210, 600, 260, p, {
          fill: p.accentSoft,
          stroke: p.accent,
          strokeWidth: 2,
        }),
        text(primary, 370, 250, 540, 130, p, {
          fontSize: autoFontSize(primary, 96, 540, 130, p, 1),
          bold: true,
          align: 'center',
          color: p.accent,
          lineHeight: 1,
        }),
        text(rest.join('  ·  '), 370, 396, 540, 56, p, {
          fontSize: autoFontSize(rest.join('  ·  '), 24, 540, 56, p, 1.3),
          align: 'center',
          color: p.muted,
          lineHeight: 1.3,
        }),
        text(`${slide.id} / ${slide.id}`, 1070, 662, 140, 30, p, {
          fontSize: 15,
          align: 'right',
          color: p.muted,
        }),
      ]);
    }

    case 'timeline': {
      const steps = bullets.slice(0, 5);
      const elements: SlideElement[] = [
        shape('rect', 0, 0, 14, SLIDE_HEIGHT, p, { fill: p.accent, stroke: p.accent, strokeWidth: 0 }),
        heading(44, 90, 110),
        shape('rect', 120, 400, 1040, 4, p, { fill: p.muted, stroke: p.muted, strokeWidth: 0 }),
      ];
      const count = Math.max(1, steps.length);
      steps.forEach((step, index) => {
        const cx = 120 + ((index + 0.5) * 1040) / count;
        elements.push(
          shape('ellipse', cx - 18, 384, 36, 36, p, { fill: p.accent, stroke: p.accent, strokeWidth: 0 }),
          text(`Step ${index + 1}`, cx - 90, 320, 180, 40, p, {
            fontSize: autoFontSize(`Step ${index + 1}`, 20, 180, 40, p, 1.2),
            bold: true,
            align: 'center',
            color: p.accent,
            lineHeight: 1.2,
          }),
          text(step, cx - 95, 444, 190, 140, p, {
            fontSize: autoFontSize(step, 21, 190, 140, p, 1.35),
            align: 'center',
            lineHeight: 1.35,
          }),
        );
      });
      return withZ(elements);
    }

    case 'arrowFlow':
      return withZ(buildArrowFlowElements({ ...slide, title, bullets }, p));

    case 'pyramid':
      return withZ(buildPyramidElements({ ...slide, title, bullets }, p));

    case 'table':
      return withZ(buildTableElements({ ...slide, title, bullets }, p));

    case 'chart':
      return withZ(buildChartElements({ ...slide, title, bullets }, p));

    default:
      return withZ(buildContentElements({ ...slide, title, bullets }, p));
  }
}

/**
 * Decorative shapes lifted from the template's slide layouts (header bars,
 * side rails, accent blocks). They sit *behind whatever the slide already
 * has*, so AI-generated and blank slides pick up the template's framing
 * while the presenter's content stays on top.
 */
function masterDecorFor(slide: GeneratedSlide, deck: GeneratedDeck): SlideElement[] {
  const master = getTemplate(deck.theme)?.masterShapes;
  if (!master?.length) return [];
  return master
    .filter((el) => {
      // Drop shapes that sit entirely outside the 1280×720 canvas.
      if (el.x >= SLIDE_WIDTH || el.y >= SLIDE_HEIGHT) return false;
      if (el.x + el.w <= 0 || el.y + el.h <= 0) return false;
      return el.w > 0 && el.h > 0;
    })
    .map((el, index) => ({
      ...el,
      // Unique per slide so selection/copy never collides across slides.
      id: `m${slide.id}-${index}-${el.id}`,
      z: index,
      locked: true,
    }));
}

/** Elements for a slide with the template's decorative frame underneath. */
function withMasterDecor(slide: GeneratedSlide, deck: GeneratedDeck): SlideElement[] {
  const decor = masterDecorFor(slide, deck);
  if (!decor.length) return buildElementsForSlide(slide, deck);
  const built = buildElementsForSlide(slide, deck);
  const shift = decor.length;
  return [...decor, ...built.map((el) => ({ ...el, z: el.z + shift }))];
}

export function materializeDeck(deck: GeneratedDeck): GeneratedDeck {
  const theme = DECK_THEMES[deck.theme] ?? DECK_THEMES.editorial;
  return {
    ...deck,
    slides: deck.slides.map((slide) => ({
      ...slide,
      background: slide.background ?? {
        kind: 'solid',
        color: theme.background.startsWith('#') ? theme.background : `#${theme.background}`,
      },
      elements: slide.elements?.length ? slide.elements : withMasterDecor(slide, deck),
    })),
  };
}

export function blankSlide(id: number, title: string, themeId: GeneratedDeck['theme']): GeneratedSlide {
  const theme = DECK_THEMES[themeId] ?? DECK_THEMES.editorial;
  const deck: GeneratedDeck = {
    title,
    language: 'en',
    theme: themeId,
    slides: [],
  };
  const base: GeneratedSlide = {
    id,
    title,
    bullets: ['Add your first point here', 'Add a second point here', 'Add a third point here'],
    notes: '',
    layout: 'content',
    background: { kind: 'solid', color: `#${theme.background}` },
  };
  return { ...base, elements: buildElementsForSlide(base, deck) };
}

export function createTextElement(deck: GeneratedDeck, value = 'Double-tap to edit this text'): TextSlideElement {
  const p = palette(deck);
  return {
    id: newSlideElementId(),
    type: 'text',
    x: clamp(180, 0, SLIDE_WIDTH - 480),
    y: clamp(260, 0, SLIDE_HEIGHT - 140),
    w: 480,
    h: 120,
    z: 99,
    text: value,
    fontFamily: p.font,
    fontSize: 32,
    bold: false,
    italic: false,
    underline: false,
    align: 'left',
    color: p.text,
    lineHeight: 1.3,
  };
}

export function createShapeElement(deck: GeneratedDeck, kind: ShapeKind): ShapeSlideElement {
  const p = palette(deck);
  return shape(kind, clamp(480, 0, SLIDE_WIDTH - 280), clamp(300, 0, SLIDE_HEIGHT - 180), 280, 160, p, { z: 99 });
}

export function createImageElement(src: string): ImageSlideElement {
  return image(src, clamp(440, 0, SLIDE_WIDTH - 360), clamp(220, 0, SLIDE_HEIGHT - 260), 360, 240);
}

export function createIconElement(deck: GeneratedDeck, iconId: string): IconSlideElement {
  const p = palette(deck);
  return icon(iconId, clamp(560, 0, SLIDE_WIDTH - 160), clamp(300, 0, SLIDE_HEIGHT - 160), 160, p);
}

export function createTableElement(deck: GeneratedDeck, rows: number, columns: number): TableSlideElement {
  const p = palette(deck);
  const safeRows = Math.min(12, Math.max(2, rows));
  const safeColumns = Math.min(8, Math.max(2, columns));
  const grid = Array.from({ length: safeRows }, (_, rowIndex) =>
    Array.from({ length: safeColumns }, (_, columnIndex) =>
      rowIndex === 0 ? `Header ${columnIndex + 1}` : `Cell ${rowIndex} · ${columnIndex + 1}`,
    ),
  );
  return table(grid, 160, 220, 960, Math.min(420, 80 + safeRows * 48), p);
}

export function createChartElement(deck: GeneratedDeck, labels: string[], values: number[], kind: ChartKind = 'bar'): ChartSlideElement {
  const p = palette(deck);
  return chart(labels, values, 'Values', 150, 220, 980, 400, p, kind);
}
