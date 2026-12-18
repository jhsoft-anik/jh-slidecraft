import type { LayoutPreset, GeneratedSlide, SlideElement } from '@/features/studio/types';
import realTemplatesJson from '@/config/templates/real-templates.json';

interface RealTemplateJson {
  id: string;
  name: string;
  category: ThemeCategory;
  layoutPreset: LayoutPreset;
  palette: DeckTheme;
  slides: GeneratedSlide[];
  masterShapes: SlideElement[];
  source?: string;
}

/**
 * Category tints. Every extracted .pptx template ships a plain white canvas,
 * so decks generated from different topics all looked identical however the
 * auto-picker varied the id. Each category (except minimal, which keeps its
 * neutral canvas) gets a barely-there tint — applied only over near-white
 * backgrounds — so the chosen template reads at a glance.
 */
const CATEGORY_TINTS: Partial<Record<ThemeCategory, string>> = {
  academic: '#EEF4FF',
  business: '#FFF9EF',
  engineering: '#EEF2F6',
  medical: '#ECF9F3',
  pitch: '#FFF6E9',
};

function isNearWhite(hex: string): boolean {
  const value = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(value)) return false;
  const [r, g, b] = [0, 2, 4].map((i) => Number.parseInt(value.slice(i, i + 2), 16));
  return r >= 245 && g >= 245 && b >= 245;
}

/** Copy of `definition` carrying the category tint on a white canvas. */
function tinted(definition: TemplateDefinition): TemplateDefinition {
  const tint = CATEGORY_TINTS[definition.category];
  if (!tint || !isNearWhite(definition.palette.background)) return definition;
  // Sample slides baked their own white canvas; retint it so gallery
  // previews match what a generated deck will actually look like.
  const slides = definition.slides?.map((slide) => {
    const bg = slide.background;
    if (!bg) return slide;
    if (bg.kind === 'solid' && isNearWhite(bg.color)) {
      return { ...slide, background: { ...bg, color: tint } };
    }
    if (bg.kind === 'gradient' && isNearWhite(bg.color) && (!bg.color2 || isNearWhite(bg.color2))) {
      return { ...slide, background: { ...bg, color: tint, color2: tint } };
    }
    return slide;
  });
  return {
    ...definition,
    palette: { ...definition.palette, background: tint },
    ...(slides ? { slides } : {}),
  };
}

const REAL_TEMPLATES: TemplateDefinition[] = (realTemplatesJson.templates as RealTemplateJson[]).map((t) => ({
  id: t.id,
  name: t.name,
  category: t.category,
  layoutPreset: t.layoutPreset,
  palette: t.palette,
  slides: t.slides,
  masterShapes: t.masterShapes,
  source: t.source ?? 'real-pptx',
}));

/**
 * Template / theme catalog.
 *
 * A template is a lightweight JSON palette (six colours + a font) plus the
 * layout preset the deck should favour. Everything is stored flat so a pack
 * can be fetched from GitHub at runtime and validated without extra tooling.
 *
 * The four original ids (`editorial`, `classroom`, `vivid`, `minimal`) are kept
 * verbatim so decks created before the catalog existed still render.
 */

export type ThemeCategory =
  | 'academic'
  | 'business'
  | 'engineering'
  | 'medical'
  | 'pitch'
  | 'minimal';

export interface DeckTheme {
  background: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  accentSoft: string;
  font: string;
}

export interface TemplateDefinition {
  id: string;
  /** Brand-style name, shown as-is in both languages. */
  name: string;
  category: ThemeCategory;
  palette: DeckTheme;
  /** Layout the deck should favour for detailed content slides. */
  layoutPreset: LayoutPreset;
  /** Optional art-direction override for the AI prompt. */
  tone?: string;
  /** True when the template arrived from a remote GitHub pack. */
  remote?: boolean;
  /** Real extracted slides parsed from the original .pptx (no fake samples). */
  slides?: GeneratedSlide[];
  /** Decorative master shapes extracted from slideLayouts. */
  masterShapes?: SlideElement[];
  /** Origin: 'real-pptx' | 'remote-pack'. */
  source?: string;
}

export const TEMPLATE_CATEGORY_ORDER: ThemeCategory[] = [
  'academic',
  'business',
  'engineering',
  'medical',
  'pitch',
  'minimal',
];

/** `ThemeId` is open-ended because remote packs can add new palettes. */
export type ThemeId = string;

const DEFAULT_FONT = 'Manrope';

function palette(
  background: string,
  surface: string,
  text: string,
  muted: string,
  accent: string,
  accentSoft: string,
  font: string = DEFAULT_FONT,
): DeckTheme {
  return { background, surface, text, muted, accent, accentSoft, font };
}

/**
 * Curated professional templates (v1.5.0).
 *
 * Fresh palettes designed for projector readability: bold dark text on
 * light surfaces, one dominant accent per deck, and a tinted soft surface
 * for cards and pills. The art direction is distilled from the bundled
 * design skills (see `src/lib/skills/`) — content-informed colour, 60–70%
 * dominance, one sharp accent, never faded body text.
 */
export const CURATED_TEMPLATES: TemplateDefinition[] = [
  {
    id: 'academic-pro',
    name: 'Academic Pro',
    category: 'academic',
    layoutPreset: 'twoColumn',
    palette: palette('FFFFFF', 'F8FAFC', '020617', '475569', '1D4ED8', 'DBEAFE', 'Plus Jakarta Sans Variable'),
    tone: 'Institutional and projector-crisp: pure white cards on a white canvas, royal blue (#1D4ED8) as the dominant accent, emerald (#059669) reserved for second-part topics. Bold slate-950 headings, medium-weight body, tabular numbers. Clean academic header rhythm, generous whitespace, no faded text.',
    source: 'curated',
  },
  {
    id: 'emerald-scholar',
    name: 'Emerald Scholar',
    category: 'academic',
    layoutPreset: 'comparison',
    palette: palette('FFFFFF', 'F0FDF9', '022C22', '475569', '059669', 'D1FAE5', 'Plus Jakarta Sans Variable'),
    tone: 'Calm scholarly emerald: deep green ink on white, soft mint card surfaces, side-by-side comparisons preferred. Definitions first, implications second; keep every line readable from the back of a classroom.',
    source: 'curated',
  },
  {
    id: 'lecture-slate',
    name: 'Lecture Slate',
    category: 'academic',
    layoutPreset: 'table',
    palette: palette('F8FAFC', 'FFFFFF', '0F172A', '64748B', '0F766E', 'CCFBF1'),
    tone: 'Neutral lecture slate with a teal accent: structured, note-friendly slides that favour compact tables and clear hierarchies. Quiet, teachable, and easy to read printed as a handout.',
    source: 'curated',
  },
  {
    id: 'boardroom-navy',
    name: 'Boardroom Navy',
    category: 'business',
    layoutPreset: 'twoColumn',
    palette: palette('F8FAFC', 'FFFFFF', '0F172A', '64748B', '1E3A5F', 'E2E8F0'),
    tone: 'Boardroom navy: deep trustworthy blue for covers and headings, white content canvas, slate supporting text. Decision-led business decks — recommendation first, evidence second, owners and deadlines explicit.',
    source: 'curated',
  },
  {
    id: 'warm-boardroom',
    name: 'Warm Boardroom',
    category: 'business',
    layoutPreset: 'comparison',
    palette: palette('FFFBF5', 'FFFFFF', '292524', '78716C', 'B45309', 'FDE68A'),
    tone: 'Warm professional terracotta-amber on soft ivory: human and consultative, with balanced side-by-side comparisons and trade-offs made explicit. Still high-contrast — warm never means faded.',
    source: 'curated',
  },
  {
    id: 'blueprint-grid',
    name: 'Blueprint Grid',
    category: 'engineering',
    layoutPreset: 'twoColumn',
    palette: palette('FFFFFF', 'EFF6FF', '0F172A', '475569', '028090', 'D9F3F0', 'Plus Jakarta Sans Variable'),
    tone: 'Engineering blueprint: petrol-teal accent on white with pale blue diagram surfaces. Precise and procedural — constraint, mechanism, result — with room for labelled diagrams and mono-spaced figures.',
    source: 'curated',
  },
  {
    id: 'signal-lab',
    name: 'Signal Lab',
    category: 'engineering',
    layoutPreset: 'chart',
    palette: palette('FFFFFF', 'F5F3FF', '1E1B4B', '64748B', '6D28D9', 'EDE9FE'),
    tone: 'Signal-lab violet on white: technical and data-forward, favouring real charts with honest axes. Deep violet ink keeps long technical slides legible under bright lab light.',
    source: 'curated',
  },
  {
    id: 'clinical-emerald',
    name: 'Clinical Emerald',
    category: 'medical',
    layoutPreset: 'table',
    palette: palette('FFFFFF', 'F0FDF9', '022C22', '475569', '059669', 'D1FAE5', 'Plus Jakarta Sans Variable'),
    tone: 'Clinical emerald: calm, clean and evidence-led. White canvas, mint surfaces, structured schedules and differential tables. Never sensational; every figure carries its unit.',
    source: 'curated',
  },
  {
    id: 'calm-care',
    name: 'Calm Care',
    category: 'medical',
    layoutPreset: 'kpi',
    palette: palette('F8FAFC', 'FFFFFF', '0F172A', '64748B', '0891B2', 'CFFAFE'),
    tone: 'Calm care cyan: reassuring and precise, with headline numbers set large and clearly labelled. Patient-education friendly — plain language, big targets, no clutter.',
    source: 'curated',
  },
  {
    id: 'ignite-pitch',
    name: 'Ignite Pitch',
    category: 'pitch',
    layoutPreset: 'kpi',
    palette: palette('FFFFFF', 'FFF7ED', '1F2937', '6B7280', 'DC2626', 'FEE2E2', 'Plus Jakarta Sans Variable'),
    tone: 'Ignite pitch red: energetic startup decks with one huge number per slide and short active sentences. Problem, wedge, traction, ask — in that order, with nothing decorative competing.',
    source: 'curated',
  },
  {
    id: 'indigo-launch',
    name: 'Indigo Launch',
    category: 'pitch',
    layoutPreset: 'timeline',
    palette: palette('FFFFFF', 'F1F5F9', '020617', '475569', '4F46E5', 'E0E7FF', 'Plus Jakarta Sans Variable'),
    tone: 'Indigo launch: modern SaaS indigo on white, timeline and roadmap friendly. Confident, minimal copy, crisp product framing — the deck sells one clear before/after story.',
    source: 'curated',
  },
  {
    id: 'quiet-editorial',
    name: 'Quiet Editorial',
    category: 'minimal',
    layoutPreset: 'blank',
    palette: palette('FFFFFF', 'F8FAFC', '111827', '6B7280', '111827', 'E5E7EB', 'Instrument Serif'),
    tone: 'Quiet editorial serif on white: monochrome, literary, and spacious. For essays, talks and reflective decks where typography itself is the visual element. Few words, each one earned.',
    source: 'curated',
  },
  {
    id: 'swiss-grid',
    name: 'Swiss Grid',
    category: 'minimal',
    layoutPreset: 'comparison',
    palette: palette('FFFFFF', 'F8FAFC', '0F172A', '64748B', '334155', 'E2E8F0'),
    tone: 'Swiss grid monochrome: strict alignment, generous margins, slate accent used sparingly. Information-dense but calm — perfect for specifications, dashboards and structured reports.',
    source: 'curated',
  },
];

/** Real .pptx templates parsed from official catalogs + a neutral default. */
const editorialDefault: TemplateDefinition = {
  id: 'editorial',
  name: 'Editorial',
  category: 'minimal',
  layoutPreset: 'twoColumn',
  palette: palette('F8FAFC', 'FFFFFF', '0F172A', '64748B', '4F46E5', 'E0E7FF'),
};

export const BUILTIN_TEMPLATES: TemplateDefinition[] = [
  ...CURATED_TEMPLATES,
  editorialDefault,
  ...REAL_TEMPLATES,
];

export const REAL_PPTX_TEMPLATES: TemplateDefinition[] = REAL_TEMPLATES;

/* ------------------------------------------------------------------ *
 * Runtime registry
 *
 * `DECK_THEMES` / `THEME_IDS` stay mutable so a GitHub pack can extend the
 * catalog at runtime and every renderer (canvas, PNG, PPTX, handout) picks
 * the new palette up through the same lookup it already used.
 * ------------------------------------------------------------------ */

export const DECK_THEMES: Record<string, DeckTheme> = {};
export const TEMPLATE_BY_ID: Record<string, TemplateDefinition> = {};
export const THEME_IDS: string[] = [];

const registry = new Map<string, TemplateDefinition>();
const builtinIds = new Set(BUILTIN_TEMPLATES.map((item) => item.id));

function indexTemplate(definition: TemplateDefinition): void {
  const def = tinted(definition);
  registry.set(def.id, def);
  TEMPLATE_BY_ID[def.id] = def;
  DECK_THEMES[def.id] = def.palette;
  if (!THEME_IDS.includes(def.id)) THEME_IDS.push(def.id);
}

for (const definition of BUILTIN_TEMPLATES) indexTemplate(definition);

/** Adds a validated template to the live registry. No-op when it exists. */
export function registerTemplate(definition: TemplateDefinition): boolean {
  if (registry.has(definition.id)) return false;
  indexTemplate(definition);
  return true;
}

/** Removes remote templates (built-in ids are never removed). */
export function unregisterRemoteTemplates(ids: string[]): void {
  for (const id of ids) {
    if (builtinIds.has(id)) continue;
    registry.delete(id);
    delete TEMPLATE_BY_ID[id];
    delete DECK_THEMES[id];
    const index = THEME_IDS.indexOf(id);
    if (index >= 0) THEME_IDS.splice(index, 1);
  }
}

export function listTemplates(): TemplateDefinition[] {
  return Array.from(registry.values());
}

export function getTemplate(id: string): TemplateDefinition | undefined {
  return registry.get(id);
}

/** Theme lookup with the same editorial fallback every renderer expects. */
export function getTheme(id: string): DeckTheme {
  return DECK_THEMES[id] ?? DECK_THEMES.editorial ?? BUILTIN_TEMPLATES[0]!.palette;
}

export function isThemeId(value: string): boolean {
  return registry.has(value);
}

export function themeLabel(id: string): string {
  return registry.get(id)?.name ?? id;
}

export function templatesInCategory(category: ThemeCategory): TemplateDefinition[] {
  return listTemplates().filter((item) => item.category === category);
}
