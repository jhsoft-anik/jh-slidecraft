import { DECK_THEMES } from '@/config/themes';
import type { GeneratedSlide } from '@/features/studio/types';

type PptxApi = import('pptxgenjs').default;
type Slide = ReturnType<PptxApi['addSlide']>;
type TableCellObj = { text: string; options?: Record<string, unknown> };
type TableRowObj = TableCellObj[];

export interface ShapeTheme {
  background: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  accentSoft: string;
}

function getShapeTheme(themeId: string): ShapeTheme {
  const theme = DECK_THEMES[themeId as keyof typeof DECK_THEMES] || DECK_THEMES.editorial;
  return {
    background: theme.background,
    surface: theme.surface,
    text: theme.text,
    muted: theme.muted,
    accent: theme.accent,
    accentSoft: theme.accentSoft,
  };
}

function pptxImage(dataUrl: string): string {
  const match = /^data:([^;]+);base64,(.*)$/s.exec(dataUrl);
  if (!match) return dataUrl;
  return `${match[1]};base64,${match[2] ?? ''}`;
}

function fontFor(language: string): string {
  return language === 'bn' || language === 'bilingual' ? 'Noto Sans Bengali Variable' : 'Manrope';
}

function addSlideHeader(
  pptx: PptxApi,
  page: Slide,
  slide: GeneratedSlide,
  theme: ShapeTheme,
  language: string,
  index: number,
  total: number,
): void {
  const font = fontFor(language);
  page.background = { color: theme.background };

  page.addShape(pptx.ShapeType.roundRect, {
    x: 0.6,
    y: 0.55,
    w: 1.05,
    h: 0.42,
    rectRadius: 0.2,
    fill: { color: theme.accentSoft },
    line: { color: theme.accentSoft, transparency: 100 },
  });
  page.addText(String(index + 1).padStart(2, '0'), {
    x: 0.6,
    y: 0.55,
    w: 1.05,
    h: 0.42,
    fontFace: 'Manrope',
    fontSize: 11,
    bold: true,
    color: theme.accent,
    align: 'center',
    valign: 'middle',
  });
  page.addText(slide.title, {
    x: 0.6,
    y: 1.15,
    w: 12,
    h: 1.1,
    fontFace: font,
    fontSize: 29,
    bold: true,
    color: theme.text,
    valign: 'middle',
  });
  page.addText(`${index + 1} / ${total}`, {
    x: 11.4,
    y: 6.95,
    w: 1.4,
    h: 0.25,
    fontFace: 'Manrope',
    fontSize: 9,
    color: theme.muted,
    align: 'right',
  });
}

export function addArrowFlowSlide(
  pptx: PptxApi,
  slide: GeneratedSlide,
  themeId: string,
  language: string,
  index: number,
  total: number,
): void {
  const theme = getShapeTheme(themeId);
  const page = pptx.addSlide();
  addSlideHeader(pptx, page, slide, theme, language, index, total);
  const font = fontFor(language);

  const steps = slide.bullets.slice(0, 4);
  const stepCount = steps.length;
  const y = 2.8;
  const shapeW = 2.6;
  const shapeH = 1.1;
  const gap = 0.35;
  const totalW = stepCount * shapeW + (stepCount - 1) * gap;
  const offsetX = (13.333 - totalW) / 2;

  steps.forEach((step, i) => {
    const x = offsetX + i * (shapeW + gap);
    const isLast = i === stepCount - 1;

    page.addShape(pptx.ShapeType.chevron, {
      x,
      y,
      w: shapeW,
      h: shapeH,
      fill: { color: i % 2 === 0 ? theme.accent : theme.accentSoft },
      line: { color: theme.accent, width: 0.75 },
    });
    page.addText(step, {
      x,
      y,
      w: shapeW,
      h: shapeH,
      fontFace: font,
      fontSize: 14,
      bold: true,
      color: i % 2 === 0 ? '#FFFFFF' : theme.text,
      align: 'center',
      valign: 'middle',
      margin: 0.15,
    });

    if (!isLast) {
      page.addShape(pptx.ShapeType.rightArrow, {
        x: x + shapeW,
        y: y + shapeH * 0.3,
        w: gap,
        h: shapeH * 0.4,
        fill: { color: theme.accent },
        line: { color: theme.accent, width: 0 },
      });
    }
  });

  if (slide.notes) page.addNotes(slide.notes);
}

export function addPyramidSlide(
  pptx: PptxApi,
  slide: GeneratedSlide,
  themeId: string,
  language: string,
  index: number,
  total: number,
): void {
  const theme = getShapeTheme(themeId);
  const page = pptx.addSlide();
  addSlideHeader(pptx, page, slide, theme, language, index, total);
  const font = fontFor(language);

  const tiers = slide.bullets.slice(0, 4);
  const baseW = 8.5;
  const tierH = 1.1;
  const startY = 2.6;

  tiers.forEach((tier, i) => {
    const tierW = baseW * (1 - i * 0.22);
    const x = (13.333 - tierW) / 2;
    const y = startY + i * (tierH + 0.15);

    page.addShape(pptx.ShapeType.trapezoid, {
      x,
      y,
      w: tierW,
      h: tierH,
      fill: { color: i % 2 === 0 ? theme.accent : theme.accentSoft },
      line: { color: theme.accent, width: 1 },
    });
    page.addText(tier, {
      x,
      y,
      w: tierW,
      h: tierH,
      fontFace: font,
      fontSize: 15,
      bold: true,
      color: i % 2 === 0 ? '#FFFFFF' : theme.text,
      align: 'center',
      valign: 'middle',
      margin: 0.1,
    });
  });

  if (slide.notes) page.addNotes(slide.notes);
}

export function addTableSlide(
  pptx: PptxApi,
  slide: GeneratedSlide,
  themeId: string,
  language: string,
  index: number,
  total: number,
): void {
  const theme = getShapeTheme(themeId);
  const page = pptx.addSlide();
  addSlideHeader(pptx, page, slide, theme, language, index, total);
  const font = fontFor(language);

  const rows = slide.tableRows && slide.tableRows.length > 0
    ? slide.tableRows
    : slide.bullets.map((b, i) => [String(i + 1), b, '']);

  const tableData: TableRowObj[] = rows.map((row) =>
    row.map((cell) => ({
      text: cell,
      options: {
        fontFace: font,
        fontSize: 13,
        color: theme.text,
        fill: { color: theme.surface },
        border: { pt: 1, color: theme.muted },
        valign: 'middle',
      },
    }))
  );

  if (tableData.length > 0) {
    const headerRow = tableData[0].map((cell) => ({
      ...cell,
      options: { ...cell.options, bold: true, fill: { color: theme.accent }, color: '#FFFFFF' },
    }));
    tableData[0] = headerRow;
  }

  page.addTable(tableData as Parameters<Slide['addTable']>[0], {
    x: 0.8,
    y: 2.6,
    w: 11.7,
    colW: rows[0]?.length ? Array(rows[0].length).fill(11.7 / rows[0].length) : undefined,
    rowH: 0.55,
    fontFace: font,
    fontSize: 13,
    color: theme.text,
    border: { pt: 1, color: theme.muted },
  });

  if (slide.notes) page.addNotes(slide.notes);
}

export function addChartSlide(
  pptx: PptxApi,
  slide: GeneratedSlide,
  themeId: string,
  language: string,
  index: number,
  total: number,
): void {
  const theme = getShapeTheme(themeId);
  const page = pptx.addSlide();
  addSlideHeader(pptx, page, slide, theme, language, index, total);

  const chartData = slide.chartData || {
    labels: slide.bullets.slice(0, 6).map((_, idx) => `Item ${idx + 1}`),
    values: slide.bullets.slice(0, 6).map((_, idx) => 40 + ((idx * 17) % 60)),
    label: 'Values',
  };

  page.addChart(pptx.ChartType.bar, [
    {
      name: chartData.label,
      labels: chartData.labels,
      values: chartData.values,
    },
  ], {
    x: 0.8,
    y: 2.6,
    w: 11.7,
    h: 4.2,
    chartColors: [theme.accent],
    showLegend: false,
    catAxisOrientation: 'minMax',
    valAxisMaxVal: Math.max(...chartData.values) * 1.2,
    valAxisMinVal: 0,
  });

  if (slide.notes) page.addNotes(slide.notes);
}

export function addCodeSlide(
  pptx: PptxApi,
  slide: GeneratedSlide,
  themeId: string,
  language: string,
): void {
  const theme = getShapeTheme(themeId);
  const page = pptx.addSlide();
  const font = 'JetBrains Mono, Consolas, monospace';
  page.background = { color: theme.background };

  page.addShape(pptx.ShapeType.roundRect, {
    x: 0.6,
    y: 0.55,
    w: 1.05,
    h: 0.42,
    rectRadius: 0.2,
    fill: { color: theme.accentSoft },
    line: { color: theme.accentSoft, transparency: 100 },
  });
  page.addText('CODE', {
    x: 0.6,
    y: 0.55,
    w: 1.05,
    h: 0.42,
    fontFace: 'Manrope',
    fontSize: 11,
    bold: true,
    color: theme.accent,
    align: 'center',
    valign: 'middle',
  });

  page.addText(slide.title, {
    x: 0.6,
    y: 1.15,
    w: 12,
    h: 1.1,
    fontFace: fontFor(language),
    fontSize: 29,
    bold: true,
    color: theme.text,
    valign: 'middle',
  });

  const code = slide.codeSnippet || slide.bullets.join('\n');

  page.addShape(pptx.ShapeType.rect, {
    x: 0.8,
    y: 2.4,
    w: 11.7,
    h: 4.3,
    fill: { color: '#1E1E1E' },
    line: { color: theme.accent, width: 1 },
    rectRadius: 0.15,
  });

  const lines = code.split('\n').slice(0, 22);
  lines.forEach((line, i) => {
    page.addText(line, {
      x: 1.0,
      y: 2.5 + i * 0.19,
      w: 11.3,
      h: 0.2,
      fontFace: font,
      fontSize: 10.5,
      color: '#D4D4D4',
      breakLine: true,
    });
  });

  if (slide.notes) page.addNotes(slide.notes);
}

export function addSectionSlide(
  pptx: PptxApi,
  slide: GeneratedSlide,
  themeId: string,
  language: string,
): void {
  const theme = getShapeTheme(themeId);
  const page = pptx.addSlide();
  page.background = { color: theme.background };
  const font = fontFor(language);

  page.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 0.22,
    h: 7.5,
    fill: { color: theme.accent },
    line: { color: theme.accent, transparency: 100 },
  });

  page.addText(slide.title, {
    x: 0.9,
    y: 2.8,
    w: 11.5,
    h: 1.8,
    fontFace: font,
    fontSize: 42,
    bold: true,
    color: theme.text,
    valign: 'middle',
    align: 'center',
  });

  if (slide.bullets[0]) {
    page.addText(slide.bullets[0], {
      x: 0.9,
      y: 4.8,
      w: 11.5,
      h: 0.8,
      fontFace: font,
      fontSize: 18,
      color: theme.muted,
      align: 'center',
    });
  }

  page.addText('JH SLIDECRAFT', {
    x: 0.92,
    y: 6.65,
    w: 4,
    h: 0.3,
    fontFace: 'Manrope',
    fontSize: 10,
    bold: true,
    charSpacing: 2,
    color: theme.accent,
  });

  if (slide.image) {
    page.addImage({
      data: pptxImage(slide.image.dataUrl),
      x: 9.5,
      y: 5.5,
      w: 2.6,
      h: 1.4,
      sizing: { type: 'crop', w: 2.6, h: 1.4 },
    });
  }
  if (slide.notes) page.addNotes(slide.notes);
}

export function addConclusionSlide(
  pptx: PptxApi,
  slide: GeneratedSlide,
  themeId: string,
  language: string,
): void {
  const theme = getShapeTheme(themeId);
  const page = pptx.addSlide();
  page.background = { color: theme.background };
  const font = fontFor(language);

  page.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 13.333,
    h: 7.5,
    fill: { color: theme.background },
  });

  page.addShape(pptx.ShapeType.roundRect, {
    x: 3.5,
    y: 2.0,
    w: 6.333,
    h: 3.5,
    rectRadius: 0.3,
    fill: { color: theme.accentSoft },
    line: { color: theme.accent, width: 1.5 },
  });

  page.addText(slide.title, {
    x: 3.8,
    y: 2.3,
    w: 5.733,
    h: 1.0,
    fontFace: font,
    fontSize: 32,
    bold: true,
    color: theme.text,
    align: 'center',
    valign: 'middle',
  });

  const bullets = slide.bullets.map((b) => ({ text: b, options: { bullet: true } }));
  page.addText(bullets, {
    x: 3.8,
    y: 3.5,
    w: 5.733,
    h: 1.8,
    fontFace: font,
    fontSize: 16,
    color: theme.text,
    align: 'center',
    breakLine: true,
    paraSpaceAfter: 8,
  });

  page.addText('JH SLIDECRAFT', {
    x: 0.92,
    y: 6.65,
    w: 4,
    h: 0.3,
    fontFace: 'Manrope',
    fontSize: 10,
    bold: true,
    charSpacing: 2,
    color: theme.accent,
  });

  if (slide.notes) page.addNotes(slide.notes);
}

export function addContentSlide(
  pptx: PptxApi,
  slide: GeneratedSlide,
  themeId: string,
  language: string,
  index: number,
  total: number,
): void {
  const theme = getShapeTheme(themeId);
  const page = pptx.addSlide();
  addSlideHeader(pptx, page, slide, theme, language, index, total);
  const font = fontFor(language);

  if (slide.image) {
    page.addImage({
      data: pptxImage(slide.image.dataUrl),
      x: 8.35,
      y: 2.4,
      w: 4.35,
      h: 3.2,
      sizing: { type: 'crop', w: 4.35, h: 3.2 },
    });
  }

  const bullets = slide.bullets.map((bullet) => ({ text: bullet, options: { bullet: true } }));
  page.addText(bullets, {
    x: 0.75,
    y: 2.5,
    w: slide.image ? 7.2 : 11.7,
    h: 3.1,
    fontFace: font,
    fontSize: 17,
    color: theme.text,
    breakLine: true,
    paraSpaceAfter: 10,
    valign: 'top',
  });

  if (slide.notes) page.addNotes(slide.notes);
}

export function addTitleSlide(
  pptx: PptxApi,
  slide: GeneratedSlide,
  themeId: string,
  language: string,
): void {
  const theme = getShapeTheme(themeId);
  const page = pptx.addSlide();
  page.background = { color: theme.background };
  const font = fontFor(language);

  page.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 0.22,
    h: 7.5,
    fill: { color: theme.accent },
    line: { color: theme.accent, transparency: 100 },
  });
  page.addText(slide.title, {
    x: 0.9,
    y: 2.1,
    w: 11.5,
    h: 1.6,
    fontFace: font,
    fontSize: 38,
    bold: true,
    color: theme.text,
    valign: 'middle',
  });
  if (slide.bullets[0]) {
    page.addText(slide.bullets[0], {
      x: 0.92,
      y: 3.8,
      w: 10.5,
      h: 0.8,
      fontFace: font,
      fontSize: 18,
      color: theme.muted,
    });
  }
  page.addText('JH SLIDECRAFT', {
    x: 0.92,
    y: 6.65,
    w: 4,
    h: 0.3,
    fontFace: 'Manrope',
    fontSize: 10,
    bold: true,
    charSpacing: 2,
    color: theme.accent,
  });
  if (slide.image) {
    page.addImage({
      data: pptxImage(slide.image.dataUrl),
      x: 9.5,
      y: 5.5,
      w: 2.6,
      h: 1.4,
      sizing: { type: 'crop', w: 2.6, h: 1.4 },
    });
  }
  if (slide.notes) page.addNotes(slide.notes);
}