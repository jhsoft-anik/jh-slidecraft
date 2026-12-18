import type { ShapeKind } from './types';

/**
 * Shape geometry shared by every output path.
 *
 * Every shape is described once as an SVG path inside a 0–100 box. The editor
 * renders it as a crisp `<svg>`, the PNG exporter replays the same path through
 * `Path2D`, and the OOXML exporter maps it to a native `pptx.ShapeType` so the
 * deck stays fully editable in PowerPoint.
 */

export type ShapeCategory = 'basic' | 'arrows' | 'callouts' | 'flowchart';

export const SHAPE_CATEGORY_ORDER: ShapeCategory[] = ['basic', 'arrows', 'callouts', 'flowchart'];

/** Shapes kept for backwards compatibility with older decks. */
const LEGACY_SHAPES: ShapeKind[] = ['arrow', 'trapezoid', 'pyramid'];

export const SHAPE_CATEGORIES: Record<ShapeCategory, ShapeKind[]> = {
  basic: [
    'rect',
    'roundRect',
    'ellipse',
    'triangle',
    'rightTriangle',
    'diamond',
    'pentagon',
    'hexagon',
    'octagon',
    'parallelogram',
    'plus',
    'star4',
    'star5',
    'heart',
    'donut',
  ],
  arrows: [
    'rightArrow',
    'leftArrow',
    'upArrow',
    'downArrow',
    'leftRightArrow',
    'chevron',
    'homePlate',
    'bentArrow',
  ],
  callouts: [
    'wedgeRectCallout',
    'wedgeRoundRectCallout',
    'wedgeEllipseCallout',
    'cloudCallout',
    'ribbon',
  ],
  flowchart: [
    'flowChartProcess',
    'flowChartDecision',
    'flowChartTerminator',
    'flowChartDocument',
    'flowChartMagneticDisk',
    'line',
  ],
};

/** Legacy aliases rendered with the geometry of their modern equivalent. */
const LEGACY_ALIAS: Partial<Record<ShapeKind, ShapeKind>> = {
  arrow: 'rightArrow',
  pyramid: 'triangle',
};

export const ALL_SHAPE_KINDS: ShapeKind[] = [
  ...SHAPE_CATEGORIES.basic,
  ...SHAPE_CATEGORIES.arrows,
  ...SHAPE_CATEGORIES.callouts,
  ...SHAPE_CATEGORIES.flowchart,
  ...LEGACY_SHAPES,
];

type Point = [number, number];

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function polygon(points: Point[]): string {
  return (
    points
      .map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${round(x)} ${round(y)}`)
      .join(' ') + ' Z'
  );
}

function regularPolygon(sides: number, rotation = -90): string {
  const points: Point[] = [];
  for (let index = 0; index < sides; index += 1) {
    const angle = ((rotation + (360 / sides) * index) * Math.PI) / 180;
    points.push([50 + 50 * Math.cos(angle), 50 + 50 * Math.sin(angle)]);
  }
  return polygon(points);
}

function starPolygon(spikes: number, innerRatio = 0.46): string {
  const points: Point[] = [];
  for (let index = 0; index < spikes * 2; index += 1) {
    const radius = index % 2 === 0 ? 50 : 50 * innerRatio;
    const angle = ((-90 + (360 / (spikes * 2)) * index) * Math.PI) / 180;
    points.push([50 + radius * Math.cos(angle), 50 + radius * Math.sin(angle)]);
  }
  return polygon(points);
}

const RECT = 'M0 0 H100 V100 H0 Z';

const PATHS: Record<ShapeKind, string> = {
  // --- Basic -------------------------------------------------------------
  rect: RECT,
  roundRect:
    'M16 0 H84 A16 16 0 0 1 100 16 V84 A16 16 0 0 1 84 100 H16 A16 16 0 0 1 0 84 V16 A16 16 0 0 1 16 0 Z',
  ellipse: 'M0 50 A50 50 0 1 0 100 50 A50 50 0 1 0 0 50 Z',
  triangle: 'M50 0 L100 100 L0 100 Z',
  rightTriangle: 'M0 0 L100 100 L0 100 Z',
  diamond: 'M50 0 L100 50 L50 100 L0 50 Z',
  pentagon: regularPolygon(5, -90),
  hexagon: regularPolygon(6, 0),
  octagon: regularPolygon(8, -67.5),
  parallelogram: 'M28 0 H100 V100 H0 Z',
  plus: 'M35 0 H65 V35 H100 V65 H65 V100 H35 V65 H0 V35 H35 Z',
  star4: starPolygon(4, 0.38),
  star5: starPolygon(5, 0.46),
  heart:
    'M50 92 C50 92 6 62 6 32 C6 15 19 3 34 3 C42 3 47 8 50 14 C53 8 58 3 66 3 C81 3 94 15 94 32 C94 62 50 92 50 92 Z',
  donut:
    'M50 0 A50 50 0 1 0 50 100 A50 50 0 1 0 50 0 Z M50 26 A24 24 0 1 1 50 74 A24 24 0 1 1 50 26 Z',

  // --- Arrows ------------------------------------------------------------
  rightArrow: 'M0 30 H60 V0 L100 50 L60 100 V70 H0 Z',
  leftArrow: 'M100 30 H40 V0 L0 50 L40 100 V70 H100 Z',
  upArrow: 'M30 100 V40 H0 L50 0 L100 40 H70 V100 Z',
  downArrow: 'M30 0 V60 H0 L50 100 L100 60 H70 V0 Z',
  leftRightArrow: 'M0 50 L30 18 V36 H70 V18 L100 50 L70 82 V64 H30 V82 Z',
  chevron: 'M0 0 H68 L100 50 L68 100 H0 L32 50 Z',
  homePlate: 'M0 0 H68 L100 50 L68 100 H0 Z',
  bentArrow: 'M60 0 L95 22 L75 22 L75 85 L0 85 L0 62 L45 62 L45 22 L25 22 Z',

  // --- Callouts & banners ------------------------------------------------
  wedgeRectCallout: 'M0 0 H100 V66 H46 L20 100 L30 66 H0 Z',
  wedgeRoundRectCallout:
    'M14 0 H86 A14 14 0 0 1 100 14 V54 A14 14 0 0 1 86 68 H46 L18 100 L30 68 H14 A14 14 0 0 1 0 54 V14 A14 14 0 0 1 14 0 Z',
  wedgeEllipseCallout:
    'M50 0 C78 0 100 17 100 38 C100 59 78 76 50 76 C22 76 0 59 0 38 C0 17 22 0 50 0 Z M32 70 L12 100 L52 78',
  cloudCallout:
    'M24 72 C12 72 3 64 3 54 C3 45 9 37 18 34 C20 19 34 7 51 7 C65 7 77 15 82 27 C90 26 97 32 97 41 C97 50 90 57 81 57 C80 67 72 74 61 74 L24 72 Z M22 74 L4 98 L38 76',
  ribbon:
    'M15 8 H85 V76 H15 Z M0 20 L15 8 V76 L0 90 L7 54 Z M100 16 L85 8 V76 L100 92 L93 54 Z',

  // --- Flowchart ---------------------------------------------------------
  flowChartProcess: RECT,
  flowChartDecision: 'M50 0 L100 50 L50 100 L0 50 Z',
  flowChartTerminator: 'M26 0 H74 A26 50 0 0 1 74 100 H26 A26 50 0 0 1 26 0 Z',
  flowChartDocument:
    'M0 0 H100 V76 C84 92 68 68 50 82 C32 96 16 72 0 86 Z',
  flowChartMagneticDisk:
    'M0 15 C0 7 22 0 50 0 C78 0 100 7 100 15 V85 C100 93 78 100 50 100 C22 100 0 93 0 85 Z M0 15 C0 23 22 30 50 30 C78 30 100 23 100 15',
  line: 'M0 50 H100',

  // --- Legacy aliases ----------------------------------------------------
  arrow: 'M0 30 H60 V0 L100 50 L60 100 V70 H0 Z',
  trapezoid: 'M24 0 H76 L100 100 H0 Z',
  pyramid: 'M50 0 L100 100 L0 100 Z',
};

/** Shapes whose interior must be punched out (evenodd). */
const EVEN_ODD: Partial<Record<ShapeKind, true>> = { donut: true };

/** Resolves a legacy alias so old decks keep rendering. */
export function resolveShapeKind(kind: ShapeKind): ShapeKind {
  return LEGACY_ALIAS[kind] ?? kind;
}

export function shapePath(kind: ShapeKind): string {
  return PATHS[kind] ?? RECT;
}

export function shapeFillRule(kind: ShapeKind): 'evenodd' | 'nonzero' {
  return EVEN_ODD[kind] ? 'evenodd' : 'nonzero';
}

export interface PaintShapeOptions {
  kind: ShapeKind;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation?: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  dash?: 'solid' | 'dashed' | 'dotted';
  /** Corner radius in slide pixels for `rect` / `roundRect`. */
  radius?: number;
}

/**
 * Rounded rectangle authored in the 0–100 box. The radius is converted per
 * axis so the corner keeps an even screen-pixel radius after the box is
 * stretched to the element's real width and height.
 */
function roundedRectPath(radiusX: number, radiusY: number): string {
  const rx = Math.min(50, Math.max(0, radiusX));
  const ry = Math.min(50, Math.max(0, radiusY));
  if (rx <= 0 || ry <= 0) return 'M0 0H100V100H0Z';
  return [
    `M${rx} 0`,
    `H${100 - rx}`,
    `Q100 0 100 ${ry}`,
    `V${100 - ry}`,
    `Q100 100 ${100 - rx} 100`,
    `H${rx}`,
    `Q0 100 0 ${100 - ry}`,
    `V${ry}`,
    `Q0 0 ${rx} 0`,
    'Z',
  ].join(' ');
}

function dashPattern(dash: PaintShapeOptions['dash']): number[] | undefined {
  if (!dash || dash === 'solid') return undefined;
  // Slide pixels — identical to the SVG `stroke-dasharray` on the canvas.
  return dash === 'dashed' ? [10, 6] : [2, 6];
}

/**
 * Paints a shape with the shared SVG geometry.
 *
 * The path is authored in a 0–100 box. When `Path2D.addPath` is available the
 * box is baked into the path with a `DOMMatrix`, so the stroke width stays
 * perfectly uniform in slide pixels — exactly like the canvas's SVG output.
 * Older WebViews fall back to scaling the context instead.
 */
export function paintShape(ctx: CanvasRenderingContext2D, options: PaintShapeOptions): void {
  const { kind, x, y, w, h, rotation = 0 } = options;
  if (w <= 0 || h <= 0) return;

  const fillRule = shapeFillRule(kind);
  const resolved = resolveShapeKind(kind);
  const customRadius = options.radius ?? 0;
  const source = new Path2D(
    customRadius > 0 && (resolved === 'rect' || resolved === 'roundRect')
      ? roundedRectPath((customRadius * 100) / w, (customRadius * 100) / h)
      : shapePath(resolved),
  );
  const canMatrix = typeof DOMMatrix !== 'undefined' && typeof source.addPath === 'function';

  ctx.save();
  if (rotation) {
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.translate(-(w / 2), -(h / 2));
  }

  let path: Path2D;
  let uniformScale = 1;
  if (canMatrix) {
    path = new Path2D();
    path.addPath(source, new DOMMatrix([w / 100, 0, 0, h / 100, x, y]));
  } else {
    ctx.translate(x, y);
    ctx.scale(w / 100, h / 100);
    uniformScale = Math.min(w, h) / 100;
    path = source;
  }

  if (options.fill) {
    ctx.fillStyle = options.fill;
    ctx.fill(path, fillRule);
  }
  if (options.stroke && (options.strokeWidth ?? 0) > 0) {
    ctx.strokeStyle = options.stroke;
    ctx.lineWidth = (options.strokeWidth ?? 1) / uniformScale;
    ctx.setLineDash((dashPattern(options.dash) ?? []).map((value) => value / uniformScale));
    ctx.stroke(path);
    ctx.setLineDash([]);
  }
  ctx.restore();
}

/** Maps every shape to its native PowerPoint preset. */
export const PPTX_SHAPE_MAP: Record<ShapeKind, string> = {
  rect: 'rect',
  roundRect: 'roundRect',
  ellipse: 'ellipse',
  triangle: 'triangle',
  rightTriangle: 'rtTriangle',
  diamond: 'diamond',
  pentagon: 'pentagon',
  hexagon: 'hexagon',
  octagon: 'octagon',
  parallelogram: 'parallelogram',
  plus: 'plus',
  star4: 'star4',
  star5: 'star5',
  heart: 'heart',
  donut: 'donut',

  rightArrow: 'rightArrow',
  leftArrow: 'leftArrow',
  upArrow: 'upArrow',
  downArrow: 'downArrow',
  leftRightArrow: 'leftRightArrow',
  chevron: 'chevron',
  homePlate: 'homePlate',
  bentArrow: 'bentArrow',

  wedgeRectCallout: 'wedgeRectCallout',
  wedgeRoundRectCallout: 'wedgeRoundRectCallout',
  wedgeEllipseCallout: 'wedgeEllipseCallout',
  cloudCallout: 'cloudCallout',
  ribbon: 'ribbon',

  flowChartProcess: 'flowChartProcess',
  flowChartDecision: 'flowChartDecision',
  flowChartTerminator: 'flowChartTerminator',
  flowChartDocument: 'flowChartDocument',
  flowChartMagneticDisk: 'flowChartMagneticDisk',
  line: 'line',

  arrow: 'rightArrow',
  trapezoid: 'trapezoid',
  pyramid: 'triangle',
};
