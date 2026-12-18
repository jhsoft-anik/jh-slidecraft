import type { ThemeId } from '@/config/themes';

export type StudioInputMode = 'topic' | 'content';
export type SlideLayout =
  | 'title'
  | 'section'
  | 'content'
  | 'arrow_flow'
  | 'pyramid'
  | 'table'
  | 'chart'
  | 'code'
  | 'conclusion';

export interface StudioImage {
  id: string;
  name: string;
  tags: string[];
  dataUrl: string;
}

export interface ReferenceImage {
  name: string;
  dataUrl: string;
}

export type TextAlign = 'left' | 'center' | 'right';
export type VerticalAlign = 'top' | 'middle' | 'bottom';
export type TextListStyle = 'none' | 'bullet' | 'numbered';
export type BorderStyle = 'solid' | 'dashed' | 'dotted';
export type SlideTransition = 'none' | 'fade' | 'slide' | 'zoom';

/**
 * Every shape the editor can create. Grouped by category in
 * `shape-geometry.ts`, which also owns the SVG path and the PowerPoint preset.
 */
export type ShapeKind =
  // Basic
  | 'rect'
  | 'roundRect'
  | 'ellipse'
  | 'triangle'
  | 'rightTriangle'
  | 'diamond'
  | 'pentagon'
  | 'hexagon'
  | 'octagon'
  | 'parallelogram'
  | 'plus'
  | 'star4'
  | 'star5'
  | 'heart'
  | 'donut'
  // Arrows
  | 'rightArrow'
  | 'leftArrow'
  | 'upArrow'
  | 'downArrow'
  | 'leftRightArrow'
  | 'chevron'
  | 'homePlate'
  | 'bentArrow'
  // Callouts & banners
  | 'wedgeRectCallout'
  | 'wedgeRoundRectCallout'
  | 'wedgeEllipseCallout'
  | 'cloudCallout'
  | 'ribbon'
  // Flowchart
  | 'flowChartProcess'
  | 'flowChartDecision'
  | 'flowChartTerminator'
  | 'flowChartDocument'
  | 'flowChartMagneticDisk'
  | 'line'
  // Legacy aliases kept so older decks still render
  | 'arrow'
  | 'trapezoid'
  | 'pyramid';

export type ChartKind = 'bar' | 'line' | 'pie';

/** Font families offered by the typography picker. */
export const FONT_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '"Noto Sans Bengali Variable", "Nirmala UI", sans-serif', label: 'Noto Sans Bengali' },
  { value: '"Plus Jakarta Sans Variable", "Plus Jakarta Sans", sans-serif', label: 'Plus Jakarta Sans' },
  { value: 'Manrope, sans-serif', label: 'Manrope' },
  { value: '"Instrument Serif", serif', label: 'Instrument Serif' },
  { value: '"IBM Plex Mono", monospace', label: 'IBM Plex Mono' },
  { value: '"JetBrains Mono", monospace', label: 'JetBrains Mono' },
  { value: '"Nirmala UI", sans-serif', label: 'Nirmala UI' },
];

/** Layout presets applied from the editor's Apply Layout drawer. */
export type LayoutPreset =
  | 'blank'
  | 'title'
  | 'twoColumn'
  | 'comparison'
  | 'kpi'
  | 'timeline'
  | 'arrowFlow'
  | 'pyramid'
  | 'table'
  | 'chart';

export const LAYOUT_PRESETS: LayoutPreset[] = [
  'blank',
  'title',
  'twoColumn',
  'comparison',
  'kpi',
  'timeline',
  'arrowFlow',
  'pyramid',
  'table',
  'chart',
];

export interface SlideBackground {
  kind: 'solid' | 'gradient';
  color: string;
  color2?: string;
  vertical?: boolean;
}

interface SlideElementBase {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  /** 0–100. Treated as 100 when omitted. */
  opacity?: number;
  /** Degrees, 0–360. */
  rotation?: number;
  /** Mirrors the element across its vertical axis. */
  flipH?: boolean;
  /** Mirrors the element across its horizontal axis. */
  flipV?: boolean;
  /** Shadow spread in slide pixels. Only used when the element has `shadow`. */
  shadowBlur?: number;
  /** Locked elements cannot be dragged on the canvas. */
  locked?: boolean;
}

export interface TextSlideElement extends SlideElementBase {
  type: 'text';
  text: string;
  fontFamily: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  align: TextAlign;
  color: string;
  lineHeight: number;
  listStyle?: TextListStyle;
  valign?: VerticalAlign;
  /** Inner margin in slide pixels. */
  padding?: number;
  /** Extra tracking in pixels. */
  letterSpacing?: number;
  /** Highlight / box fill. Empty string means transparent. */
  backgroundColor?: string;
}

export interface ShapeSlideElement extends SlideElementBase {
  type: 'shape';
  shape: ShapeKind;
  fill: string;
  stroke: string;
  strokeWidth: number;
  text: string;
  textColor: string;
  textSize: number;
  borderStyle?: BorderStyle;
  shadow?: boolean;
  /** Corner radius in slide pixels — softens `rect` / `roundRect` corners. */
  radius?: number;
}

export interface ImageSlideElement extends SlideElementBase {
  type: 'image';
  src: string;
  objectFit: 'cover' | 'contain';
  borderRadius: number;
  borderStyle?: BorderStyle;
  /** Border colour used when `borderStyle` is set. */
  stroke?: string;
  strokeWidth?: number;
  shadow?: boolean;
}

/** A Lucide vector sticker inserted from the icon library. */
export interface IconSlideElement extends SlideElementBase {
  type: 'icon';
  /** Id inside `icon-library.ts`. */
  icon: string;
  color: string;
  strokeWidth: number;
  shadow?: boolean;
}

export interface TableSlideElement extends SlideElementBase {
  type: 'table';
  rows: string[][];
  headerRow: boolean;
  fontSize: number;
  borderColor: string;
}

export interface ChartSlideElement extends SlideElementBase {
  type: 'chart';
  chart: ChartKind;
  labels: string[];
  values: number[];
  colors: string[];
  title: string;
}

export type SlideElement =
  | TextSlideElement
  | ShapeSlideElement
  | ImageSlideElement
  | IconSlideElement
  | TableSlideElement
  | ChartSlideElement;

export interface GeneratedSlide {
  id: number;
  title: string;
  bullets: string[];
  notes: string;
  layout: SlideLayout;
  image?: StudioImage;
  tableRows?: string[][];
  chartData?: { labels: string[]; values: number[]; label: string };
  codeSnippet?: string;
  /** Explicit, editable canvas objects. Legacy slides are materialised on load. */
  elements?: SlideElement[];
  background?: SlideBackground;
  /** Animated during the full-screen slideshow. */
  transition?: SlideTransition;
}

export interface GeneratedDeck {
  title: string;
  language: string;
  theme: ThemeId;
  slides: GeneratedSlide[];
}

export interface GenerationInput {
  mode: StudioInputMode;
  topic: string;
  content: string;
  slideCount: number;
  language: string;
  theme: ThemeId;
  images: StudioImage[];
  referenceImage?: ReferenceImage;
}

export interface StudentHandoutSlide {
  slideNumber: number;
  title: string;
  keyPoints: string[];
  notes: string;
}

export interface GroupSplitAssignment {
  presenter: string;
  slides: number[];
  whatsappNote: string;
}

export function sourceText(input: GenerationInput): string {
  return (input.mode === 'topic' ? input.topic : input.content).trim();
}

export function newSlideElementId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** Opacity is optional on the model; every renderer treats a missing value as fully opaque. */
export function elementOpacity(element: SlideElement): number {
  const value = element.opacity;
  if (typeof value !== 'number' || !Number.isFinite(value)) return 100;
  return Math.min(100, Math.max(0, value));
}

export const LAYOUT_LABELS: Record<SlideLayout, string> = {
  title: 'Title',
  section: 'Section',
  content: 'Content',
  arrow_flow: 'Arrow Flow',
  pyramid: 'Pyramid',
  table: 'Table',
  chart: 'Chart',
  code: 'Code',
  conclusion: 'Conclusion',
};

export const LAYOUT_ICONS: Record<SlideLayout, string> = {
  title: 'FileText',
  section: 'Square',
  content: 'List',
  arrow_flow: 'ArrowRight',
  pyramid: 'Triangle',
  table: 'Table',
  chart: 'BarChart2',
  code: 'Code',
  conclusion: 'Flag',
};
