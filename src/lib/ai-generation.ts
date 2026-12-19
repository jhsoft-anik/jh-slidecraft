import { PROVIDERS, type ProviderId } from '@/config/providers';
import { getTemplate, type ThemeCategory, type ThemeId } from '@/config/themes';
import type {
  GeneratedDeck,
  GeneratedSlide,
  GenerationInput,
  LayoutPreset,
  ReferenceImage,
  SlideLayout,
  StudioImage,
} from '@/features/studio/types';
import { sourceText } from '@/features/studio/types';
import { chunkText } from './api-resilience';
import { AUTO_THEME, hashSeed, pickAutoTemplate } from './auto-template';
import { skillsFor } from './skills';
import { HttpRequestError, postJson } from './http';

export type GenerationStep = 'analyze' | 'outline' | 'content' | 'polish' | 'export';

export interface ProgressUpdate {
  step: GenerationStep;
  percent: number;
  currentText: string;
}

export interface AiCredentials {
  provider: ProviderId;
  key: string;
  model: string;
}

export class AiGenerationError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'AiGenerationError';
    this.code = code;
  }
}

interface GeminiResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
  }>;
  error?: { message?: string };
}

interface ChatResponse {
  choices?: Array<{ message?: { content?: string } }>;
  error?: { message?: string };
  message?: string;
}

interface OutlinePayload {
  title?: string;
  slides?: Array<{ title?: string; type?: string }>;
}

/** Pass-0 content analysis (see `skillsFor('analyze')`). */
interface AnalysisPayload {
  audience?: string;
  purpose?: string;
  structure?: string;
  messages?: string[];
  charts?: Array<{ title?: string; labels?: unknown[]; values?: unknown[] }>;
  tables?: unknown[][];
  diagrams?: Array<{ kind?: string; items?: unknown[] }>;
  avoid?: string[];
}

function strings(value: unknown, max: number, maxLen = 160): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .slice(0, max)
    .map((item) => item.trim().slice(0, maxLen));
}

/** Renders the analysis pass as a compact brief the later passes can honour. */
function formatAnalysis(payload: AnalysisPayload): string {
  const lines: string[] = [];
  const audience = typeof payload.audience === 'string' ? payload.audience.trim().slice(0, 200) : '';
  const purpose = typeof payload.purpose === 'string' ? payload.purpose.trim().slice(0, 200) : '';
  const structure = typeof payload.structure === 'string' ? payload.structure.trim().slice(0, 40) : '';
  if (audience) lines.push(`Audience: ${audience}`);
  if (purpose) lines.push(`Purpose: ${purpose}`);
  if (structure) lines.push(`Recommended structure: ${structure}`);
  const messages = strings(payload.messages, 3, 200);
  if (messages.length) lines.push(`Key messages (every slide serves one): ${messages.join(' | ')}`);

  const charts = (Array.isArray(payload.charts) ? payload.charts : [])
    .slice(0, 4)
    .map((chart) => {
      const title = typeof chart.title === 'string' ? chart.title.slice(0, 80) : '';
      const labels = strings(chart.labels, 8, 40);
      const values = Array.isArray(chart.values)
        ? chart.values.filter((v): v is number => Number.isFinite(v)).slice(0, 8)
        : [];
      return labels.length >= 2 && values.length >= 2 && labels.length === values.length
        ? `${title}: [${labels.map((l, i) => `${l}=${values[i]}`).join(', ')}]`
        : '';
    })
    .filter(Boolean);
  if (charts.length) lines.push(`Real numbers found (use as charts, never invent more):\n- ${charts.join('\n- ')}`);

  const tables = (Array.isArray(payload.tables) ? payload.tables : [])
    .slice(0, 3)
    .map((row) => (Array.isArray(row) ? strings(row, 4, 40).join(' | ') : ''))
    .filter((row) => row.includes('|'));
  if (tables.length) lines.push(`Comparisons found (2-4 column tables):\n- ${tables.join('\n- ')}`);

  const diagrams = (Array.isArray(payload.diagrams) ? payload.diagrams : [])
    .slice(0, 4)
    .map((d) => {
      const kind = d.kind === 'pyramid' ? 'pyramid' : d.kind === 'arrow_flow' ? 'arrow_flow' : '';
      const items = strings(d.items, 4, 40);
      return kind && items.length >= 3 ? `${kind}: ${items.join(' → ')}` : '';
    })
    .filter(Boolean);
  if (diagrams.length) lines.push(`Sequences/hierarchies found (short labels only):\n- ${diagrams.join('\n- ')}`);

  const avoid = strings(payload.avoid, 5, 160);
  if (avoid.length) lines.push(`Watch out: ${avoid.join('; ')}`);

  return lines.join('\n');
}

interface ContentPayload {
  slides?: Array<{
    title?: string;
    bullets?: unknown[];
    notes?: string;
    imageTags?: unknown[];
    tableRows?: unknown[][];
    chartData?: { labels?: unknown[]; values?: unknown[]; label?: string };
    codeSnippet?: string;
  }>;
}

interface PolishPayload {
  slides?: Array<{
    title?: string;
    bullets?: unknown[];
    notes?: string;
    layout?: string;
    imageIndex?: number | null;
    tableRows?: unknown[][];
    chartData?: { labels?: unknown[]; values?: unknown[]; label?: string };
    codeSnippet?: string;
  }>;
}

interface RawSlide {
  title: string;
  type: SlideLayout;
  bullets: string[];
  notes: string;
  imageTags: string[];
  imageIndex: number | null;
  tableRows?: string[][];
  chartData?: { labels: string[]; values: number[]; label: string };
  codeSnippet?: string;
}

type JsonPart = { text: string } | { inline_data: { mime_type: string; data: string } };
type ChatPart = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };

const MAX_SOURCE_CHARS = 18_000;
const MAX_IMAGES = 3;
const MAX_BULLETS = 12;

function throwIfCancelled(signal?: AbortSignal): void {
  if (signal?.aborted) throw new AiGenerationError('cancelled', 'Generation cancelled.');
}

function isCancelled(error: unknown): boolean {
  if (error instanceof AiGenerationError && error.code === 'cancelled') return true;
  if (error instanceof HttpRequestError && error.kind === 'cancelled') return true;
  if (error instanceof Error && error.name === 'AbortError') return true;
  return false;
}

function asText(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function asLines(value: unknown, max = 5): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => asText(item))
    .filter(Boolean)
    .slice(0, max);
}

function layoutFrom(value: unknown): SlideLayout {
  const text = asText(value).toLowerCase();
  const validLayouts: SlideLayout[] = ['title', 'section', 'content', 'arrow_flow', 'pyramid', 'table', 'chart', 'code', 'conclusion'];
  if (validLayouts.includes(text as SlideLayout)) {
    return text as SlideLayout;
  }
  return 'content';
}

/* ------------------------------------------------------------------ *
 * Presentation Architect — built-in design skill
 *
 * Prepended to every prompt that chooses or rewrites a layout so the model
 * classifies the *content type* of a slide before it picks a shape. The same
 * rules are re-checked locally by `enforceDesignSkill` after each pass, so a
 * model that ignores the skill still cannot ship an overflowing slide.
 * ------------------------------------------------------------------ */

/** A pyramid tier / arrow step must be a label, never a sentence. */
const MAX_DIAGRAM_ITEMS = 4;
const MIN_DIAGRAM_ITEMS = 3;
const MAX_DIAGRAM_WORDS = 4;
/** Structured comparisons stay 2–4 columns wide so nothing wraps into mush. */
const MIN_TABLE_COLUMNS = 2;
const MAX_TABLE_COLUMNS = 4;
const MAX_TABLE_ROWS = 10;
/** `content` slides keep a third of the canvas empty on purpose. */
const MAX_CONTENT_BULLETS = 8;
const MAX_CONTENT_WORDS = 18;

const DESIGN_SKILL = `
DESIGN SKILL — PRESENTATION ARCHITECT (mandatory for every slide):
Classify each slide FIRST, then choose the single layout that matches its real content type:
- "chart" — ONLY when the slide holds genuine numeric trends or comparisons (2+ labelled values that are actual numbers). Never for qualitative prose.
- "table" — ONLY for a structured comparison of 2–4 columns. Never for sentences, never for 5+ columns.
- "pyramid" — ONLY for a 3–4 level hierarchy where EVERY tier is a short label of at most 4 words (maximum 4 tiers).
- "arrow_flow" — ONLY for a 3–4 step sequence where EVERY step is a short label of at most 4 words (maximum 4 steps).
  Never put a full sentence, an explanation, or a bilingual (বাংলা + English) paragraph inside a pyramid tier or a chevron arrow step. If the material needs more than 4 words per item, it is not a diagram — use "content".
- "content" — every detailed explanation. Max ${MAX_CONTENT_BULLETS} bullets, max ${MAX_CONTENT_WORDS} words per bullet, and keep at least 30% of the slide as empty whitespace. 11+ bullets are automatically laid out in two columns.
PROJECTOR READABILITY (mandatory): body text must stay bold/dark and crisp on light surfaces — never write copy that depends on faded grey text. One message per slide, at least 30% whitespace, and numbers keep their unit on the same line. Colour-code sections with a single accent hue per part; do not rainbow-code bullets. Every content slide needs a visual element (chart, table, diagram labels, icon-worthy subject, or image) — never title-plus-bullets alone.
- "title" (slide 1), "section" (a divider), "conclusion" (the closing slide), "code" (real code only).
When in doubt, choose "content": a clean readable slide always beats a decorative shape that overflows.
Never repeat the same advanced layout (arrow_flow, pyramid, table, chart, code) twice in a row.
`;

function wordCount(value: string): number {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

function isShortLabel(value: string): boolean {
  const words = wordCount(value);
  return words >= 1 && words <= MAX_DIAGRAM_WORDS;
}

function trimTable(rows: string[][], maxColumns: number, maxRows: number): string[][] {
  return rows.slice(0, maxRows).map((row) => row.slice(0, maxColumns));
}

/** Validates one slide against the Design Skill. See `enforceDesignSkill`. */
function enforceSlide(slide: RawSlide): void {
  const bullets = slide.bullets.map((line) => line.trim()).filter(Boolean);

  // Outline stage: nothing has been written yet, so there is nothing to
  // validate — the guard runs again once the content pass fills the slide.
  if (!bullets.length && !slide.tableRows?.length && !slide.chartData) return;

  if (slide.type === 'pyramid' || slide.type === 'arrow_flow') {
    const items = bullets.slice(0, MAX_DIAGRAM_ITEMS);
    const valid =
      items.length >= MIN_DIAGRAM_ITEMS &&
      items.length <= MAX_DIAGRAM_ITEMS &&
      items.every(isShortLabel);
    if (valid) {
      slide.bullets = items;
    } else {
      // Full sentences / bilingual paragraphs never fit inside a chevron.
      slide.type = 'content';
    }
  }

  if (slide.type === 'table') {
    const rows = slide.tableRows ?? [];
    const columns = rows.length ? Math.max(...rows.map((row) => row.length)) : 0;
    if (!rows.length || columns < MIN_TABLE_COLUMNS) {
      slide.type = 'content';
    } else if (columns > MAX_TABLE_COLUMNS || rows.length > MAX_TABLE_ROWS + 1) {
      slide.tableRows = trimTable(rows, MAX_TABLE_COLUMNS, MAX_TABLE_ROWS + 1);
    }
  }

  if (slide.type === 'chart') {
    const values = slide.chartData?.values ?? [];
    const finite = values.filter((value) => Number.isFinite(value));
    const distinct = new Set(finite).size;
    const labelled = (slide.chartData?.labels ?? []).filter((label) => label.trim()).length;
    if (finite.length < 2 || labelled < 2 || distinct < 2) {
      // No real numeric trend → the "chart" claim was false.
      slide.type = 'content';
    }
  }

  if (slide.type === 'code' && !slide.codeSnippet?.trim()) {
    slide.type = 'content';
  }

  if (slide.type === 'content' || slide.type === 'section' || slide.type === 'conclusion') {
    // Bounded, but never below the writer's own cap: dropping a bullet would
    // lose source content the presenter asked for. The renderer splits >10
    // bullets into two columns and shrinks the type to keep the whitespace.
    slide.bullets = bullets.slice(0, MAX_BULLETS);
  }
}

/**
 * Local zero-overflow guard. Runs after every model pass so the deck obeys the
 * Design Skill even when the model does not: diagrams only survive when they
 * really are short labels, tables only when they are narrow, charts only when
 * they carry real numbers — everything else falls back to a readable `content`
 * slide, which the renderer sizes dynamically.
 */
function enforceDesignSkill(raw: RawSlide[]): void {
  raw.forEach((slide, index) => {
    // Slide 1 is always the title slide; `toDeck` re-asserts this.
    if (index === 0) return;
    enforceSlide(slide);
  });
}

function dataUrlParts(dataUrl: string): { mimeType: string; data: string } {
  const match = /^data:([^;]+);base64,(.*)$/s.exec(dataUrl);
  if (!match) return { mimeType: 'image/jpeg', data: dataUrl };
  return { mimeType: match[1] ?? 'image/jpeg', data: match[2] ?? '' };
}

function imageCatalog(images: StudioImage[]): string {
  if (images.length === 0) return 'No attached images. Use imageIndex: null.';
  return images
    .map((image, index) => `[${index}] ${image.name} — tags: ${image.tags.join(', ') || 'untagged'}`)
    .join('\n');
}

function languageInstruction(language: string): string {
  const known: Record<string, string> = {
    en: 'Write every field in natural English.',
    bn: 'Write every field in natural Bengali (বাংলা).',
    bilingual: 'Pair Bengali and English in every slide: Bengali title, English support line, bilingual bullets and notes.',
    ar: 'Write every field in natural Arabic, right-to-left friendly.',
  };
  return known[language] ?? `Write every field in ${language}.`;
}

/**
 * Template art direction. Falls back to the category tone so a template synced
 * from GitHub (or an older deck id) never produces an empty instruction.
 */
const CATEGORY_TONE: Record<ThemeCategory, string> = {
  academic: 'Formal and teachable: define the idea, explain it, then give the implication.',
  business: 'Decisive and outcome-led: lead with the recommendation, then the numbers behind it.',
  engineering: 'Precise and procedural: the constraint, the mechanism, then the result.',
  medical: 'Calm, evidence-led and clinically precise; never sensational.',
  pitch: 'Confident and energetic: short active sentences, one clear takeaway per slide.',
  minimal: 'Quiet and high-signal: remove filler, prefer plain nouns and short clauses.',
};

/**
 * How a template's preferred layout reads in a prompt. Preset ids such as
 * `twoColumn` are editor compositions, not values of the AI `layout` enum, so
 * they are described as intent rather than emitted as a layout token.
 */
const LAYOUT_INTENT: Record<LayoutPreset, string> = {
  blank: 'a clean content slide with generous whitespace',
  title: 'a strong opening title slide',
  twoColumn: 'two balanced columns of detail on content slides',
  comparison: 'a balanced side-by-side comparison on content slides',
  kpi: 'one or two headline numbers with generous whitespace',
  timeline: 'a left-to-right sequence, only when the content is truly chronological',
  arrowFlow: 'a short 3–4 label flow, only when the content is truly sequential',
  pyramid: 'a 3–4 tier hierarchy, only when the content is truly hierarchical',
  table: 'a compact 2–4 column table, only for structured comparisons',
  chart: 'one chart, only for real numeric trends',
};

function themeInstruction(theme: ThemeId | null): string {
  // `null` means "auto": the concrete template is chosen after pass-0 has
  // classified the source, so this line only keeps the model on neutral ground.
  if (theme === null) {
    return 'Visual direction: Auto — keep the tone neutral for now; the concrete template is chosen from the content analysis and applies from the outline onwards.';
  }
  const template = getTemplate(theme);
  if (!template) return 'Balanced, clear and professional.';
  const tone = template.tone ?? CATEGORY_TONE[template.category];
  const intent = LAYOUT_INTENT[template.layoutPreset] ?? 'clear, well-spaced content slides';
  const p = template.palette;
  const paletteLine = `Colour system — background ${p.background}, surface ${p.surface}, primary text ${p.text}, muted text ${p.muted}, accent ${p.accent}, accent tint ${p.accentSoft}. Body/headline typeface: ${p.font}.`;
  const decor = template.masterShapes?.length
    ? ` Every slide of this template already carries ${template.masterShapes.length} decorative frame shape(s) from its original design (bars, rails or accent blocks) placed behind the content — compose titles and body copy inside the space they leave open, and never cover them with full-bleed blocks.`
    : '';
  return `Visual template "${template.name}" (${template.category}). ${tone} Composition preference: ${intent}. ${paletteLine}${decor} The Design Skill always wins when the slide's real content calls for a different layout.`;
}

function errorFromStatus(status: number, detail: string): AiGenerationError {
  if (status === 401 || status === 403) {
    return new AiGenerationError('invalid_key', `Your API key was rejected. ${detail}`.trim());
  }
  if (status === 429) {
    return new AiGenerationError('rate_limited', `The provider is rate-limiting requests. ${detail}`.trim());
  }
  if (status >= 500) {
    return new AiGenerationError('server', `The provider had a problem. ${detail}`.trim());
  }
  return new AiGenerationError('request_failed', `The generation request failed. ${detail}`.trim());
}

function supportsVision(credentials: AiCredentials): boolean {
  if (credentials.provider === 'gemini') return true;
  if (credentials.provider === 'openrouter') return PROVIDERS.openrouter.vision !== 'no';
  return false;
}

async function callModel(
  credentials: AiCredentials,
  prompt: string,
  images: StudioImage[],
  reference?: ReferenceImage,
  signal?: AbortSignal,
): Promise<string> {
  throwIfCancelled(signal);
  const chosenImages = images.slice(0, MAX_IMAGES);
  const vision = supportsVision(credentials);
  const extras = chosenImages.length > 0 ? `\n\nAttached images:\n${imageCatalog(chosenImages)}` : '';

  if (credentials.provider === 'gemini') {
    const parts: JsonPart[] = [{ text: `${prompt}${extras}` }];
    if (vision && reference) {
      const image = dataUrlParts(reference.dataUrl);
      parts.push({ inline_data: { mime_type: image.mimeType, data: image.data } });
    }
    if (vision) {
      chosenImages.forEach((item) => {
        const image = dataUrlParts(item.dataUrl);
        parts.push({ inline_data: { mime_type: image.mimeType, data: image.data } });
      });
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(credentials.model)}:generateContent?key=${encodeURIComponent(credentials.key)}`;
    // Gemini 3+ models think (medium) by default and thinking tokens count
    // against maxOutputTokens, which made big passes crawl past the request
    // timeout or come back truncated. Ask for the lowest thinking level they
    // accept; older ids (2.x) reject thinkingConfig, so they stay untouched.
    const thinkingLow = /^gemini-[3-9][.-]/.test(credentials.model);
    const buildBody = (jsonMode: boolean) => ({
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: 0.65,
        maxOutputTokens: 16_384,
        ...(thinkingLow ? { thinkingConfig: { thinkingLevel: 'LOW' } } : {}),
        ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
      },
    });
    // Thinking models can legitimately take minutes on a large JSON pass, so
    // give native reads a generous window before giving up.
    const GENERATION_TIMEOUT_MS = 180_000;
    let response = await postJson<GeminiResponse>(endpoint, {}, buildBody(true), GENERATION_TIMEOUT_MS, signal);
    throwIfCancelled(signal);
    if (response.status === 400) {
      response = await postJson<GeminiResponse>(endpoint, {}, buildBody(false), GENERATION_TIMEOUT_MS, signal);
      throwIfCancelled(signal);
    }
    if (response.status < 200 || response.status >= 300) {
      throw errorFromStatus(response.status, asText(response.data?.error?.message));
    }
    const text = response.data?.candidates?.[0]?.content?.parts
      ?.map((part) => asText(part.text))
      .filter(Boolean)
      .join('\n');
    if (!text) throw new AiGenerationError('empty_response', 'The provider returned no content.');
    return text;
  }

  const system = {
    role: 'system',
    content:
      'You are a meticulous presentation writer. Return only valid JSON. Never include markdown fences, commentary, or prose outside the JSON object.',
  };
  const userContent: string | ChatPart[] =
    vision && (chosenImages.length > 0 || reference)
      ? [
          { type: 'text', text: `${prompt}${extras}` },
          ...(reference ? [{ type: 'image_url' as const, image_url: { url: reference.dataUrl } }] : []),
          ...chosenImages.map((item) => ({
            type: 'image_url' as const,
            image_url: { url: item.dataUrl },
          })),
        ]
      : `${prompt}${extras}`;

  const isOpenRouter = credentials.provider === 'openrouter';
  const url = isOpenRouter
    ? 'https://openrouter.ai/api/v1/chat/completions'
    : 'https://api.deepseek.com/chat/completions';
  const headers: Record<string, string> = {
    Authorization: `Bearer ${credentials.key}`,
  };
  if (isOpenRouter) {
    headers['HTTP-Referer'] = 'https://jhsoft.app/slidecraft';
    headers['X-Title'] = 'JH SlideCraft';
  }

  const buildBody = (includeResponseFormat: boolean) => ({
    model: credentials.model,
    messages: [system, { role: 'user', content: userContent }],
    temperature: 0.65,
    max_tokens: 8192,
    ...(includeResponseFormat ? { response_format: { type: 'json_object' } } : {}),
  });

  let response = await postJson<ChatResponse>(url, headers, buildBody(true), 120_000, signal);
  throwIfCancelled(signal);
  if (response.status === 400 && isOpenRouter) {
    response = await postJson<ChatResponse>(url, headers, buildBody(false), 120_000, signal);
    throwIfCancelled(signal);
  }
  if (response.status < 200 || response.status >= 300) {
    const detail = asText(response.data?.error?.message ?? response.data?.message);
    throw errorFromStatus(response.status, detail);
  }
  const text = asText(response.data?.choices?.[0]?.message?.content);
  if (!text) throw new AiGenerationError('empty_response', 'The provider returned no content.');
  return text;
}

export async function extractPhotoNote(
  credentials: AiCredentials,
  dataUrl: string,
  fileName: string,
): Promise<string> {
  if (!supportsVision(credentials)) {
    throw new AiGenerationError('no_vision', 'The active engine does not support image input.');
  }
  const image: StudioImage = {
    id: 'photo-note',
    name: fileName || 'photo-note',
    tags: [],
    dataUrl,
  };
  const text = await callModel(
    credentials,
    'Read this photo of handwritten or printed class notes. Transcribe every readable line exactly in the original language. If the photo shows a process, hierarchy, comparison, numeric data, or code, also include a directive like [DIAGRAM: arrow_flow], [DIAGRAM: pyramid], [DIAGRAM: table], [DIAGRAM: chart], or [DIAGRAM: code]. Return only the extracted text with no commentary.',
    [image],
  );
  return text.trim();
}

function parseJson<T>(raw: string): T {
  const cleaned = raw
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();
  const start = cleaned.search(/[{[]/);
  const lastObject = cleaned.lastIndexOf('}');
  const lastArray = cleaned.lastIndexOf(']');
  const end = Math.max(lastObject, lastArray);
  if (start < 0 || end <= start) {
    throw new AiGenerationError('invalid_json', 'The provider returned an invalid JSON response.');
  }
  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as T;
  } catch {
    throw new AiGenerationError('invalid_json', 'The provider returned an invalid JSON response.');
  }
}

async function jsonPass<T>(
  credentials: AiCredentials,
  prompt: string,
  images: StudioImage[],
  reference: ReferenceImage | undefined,
  expectedShape: string,
  signal?: AbortSignal,
): Promise<T> {
  throwIfCancelled(signal);
  const first = await callModel(credentials, prompt, images, reference, signal);
  try {
    return parseJson<T>(first);
  } catch (error) {
    if (isCancelled(error)) throw error;
    const repair = `${prompt}\n\nYour previous response was not valid JSON. Return only a valid JSON object with this shape: ${expectedShape}. Previous response:\n${first.slice(0, 4000)}`;
    const second = await callModel(credentials, repair, images, reference, signal);
    try {
      return parseJson<T>(second);
    } catch (repairError) {
      if (isCancelled(repairError)) throw repairError;
      throw new AiGenerationError('invalid_json', 'The provider could not return valid JSON after a retry.');
    }
  }
}

function normalizeOutline(payload: OutlinePayload, count: number): { title: string; raw: RawSlide[] } {
  const incoming = Array.isArray(payload.slides) ? payload.slides : [];
  const raw: RawSlide[] = [];
  let lastLayout: SlideLayout = 'title';

  for (let index = 0; index < count; index += 1) {
    const item = incoming[index];
    // Slide 1 is the cover; every other slide keeps the model's classification.
    // The Design Skill decides the type — we never force a decorative layout
    // onto content that does not fit it.
    let slideType = index === 0 ? 'title' : layoutFrom(item?.type);
    if (slideType !== 'content' && slideType === lastLayout && slideType !== 'title') {
      slideType = 'content';
    }
    lastLayout = slideType;

    raw.push({
      title: asText(item?.title, `Slide ${index + 1}`),
      type: slideType,
      bullets: [],
      notes: '',
      imageTags: [],
      imageIndex: null,
    });
  }
  return { title: asText(payload.title, 'Untitled deck'), raw };
}

function mergeContent(raw: RawSlide[], payload: ContentPayload, images: StudioImage[]): void {
  const incoming = Array.isArray(payload.slides) ? payload.slides : [];
  raw.forEach((slide, index) => {
    const item = incoming[index];
    slide.title = asText(item?.title, slide.title);
    slide.bullets = asLines(item?.bullets, MAX_BULLETS);
    slide.notes = asText(item?.notes, `Present ${slide.title}.`);
    slide.imageTags = asLines(item?.imageTags, 3).map((tag) => tag.toLowerCase());
    if (slide.imageTags.length > 0) {
      const found = images.findIndex((image) =>
        image.tags.some((tag) => slide.imageTags.some((wanted) => tag.toLowerCase().includes(wanted))),
      );
      if (found >= 0) slide.imageIndex = found;
    }
    // Handle table rows
    if (Array.isArray(item?.tableRows)) {
      slide.tableRows = item.tableRows.map((row) => row.map(String));
    }
    // Handle chart data
    if (item?.chartData && typeof item.chartData === 'object') {
      const cd = item.chartData as any;
      if (Array.isArray(cd.labels) && Array.isArray(cd.values)) {
        slide.chartData = {
          labels: cd.labels.map(String),
          values: cd.values.map(Number),
          label: asText(cd.label, 'Values'),
        };
      }
    }
    // Handle code snippet
    if (typeof item?.codeSnippet === 'string') {
      slide.codeSnippet = item.codeSnippet;
    }
  });
}

function mergePolish(raw: RawSlide[], payload: PolishPayload): void {
  const incoming = Array.isArray(payload.slides) ? payload.slides : [];
  raw.forEach((slide, index) => {
    const item = incoming[index];
    if (!item) return;
    slide.title = asText(item.title, slide.title);
    const bullets = asLines(item.bullets, MAX_BULLETS);
    if (bullets.length > 0) slide.bullets = bullets;
    slide.notes = asText(item.notes, slide.notes);
    slide.type = layoutFrom(item.layout ?? slide.type);
    if (typeof item.imageIndex === 'number' && Number.isFinite(item.imageIndex)) {
      slide.imageIndex = Math.max(0, Math.floor(item.imageIndex));
    } else if (item.imageIndex === null) {
      slide.imageIndex = null;
    }
    // Preserve advanced layout data
    if (Array.isArray(item?.tableRows)) {
      slide.tableRows = item.tableRows.map((row) => row.map(String));
    }
    if (item?.chartData && typeof item.chartData === 'object') {
      const cd = item.chartData as any;
      if (Array.isArray(cd.labels) && Array.isArray(cd.values)) {
        slide.chartData = {
          labels: cd.labels.map(String),
          values: cd.values.map(Number),
          label: asText(cd.label, 'Values'),
        };
      }
    }
    if (typeof item?.codeSnippet === 'string') {
      slide.codeSnippet = item.codeSnippet;
    }
  });
}

function toDeck(
  title: string,
  raw: RawSlide[],
  input: GenerationInput,
  outlineTypes: SlideLayout[],
  images: StudioImage[],
): GeneratedDeck {
  return {
    title,
    language: input.language,
    theme: input.theme,
    slides: raw.map((slide, index) => ({
      id: index + 1,
      title: slide.title,
      bullets: slide.bullets.length ? slide.bullets : ['Add the key point for this slide.'],
      notes: slide.notes,
      layout: index === 0 ? 'title' : outlineTypes[index] ?? slide.type,
      image: slide.imageIndex !== null ? images[slide.imageIndex] : undefined,
      tableRows: slide.tableRows,
      chartData: slide.chartData,
      codeSnippet: slide.codeSnippet,
    })),
  };
}

const LAYOUT_TYPES = 'title|section|content|arrow_flow|pyramid|table|chart|code|conclusion';

const DIAGRAM_INSTRUCTION = `
DIAGRAM DIRECTIVES: The source text may contain [DIAGRAM: type] markers where type can be: arrow_flow, pyramid, table, chart, code.
When you see [DIAGRAM: arrow_flow] → use "arrow_flow" layout for that slide (sequential steps/process).
[DIAGRAM: pyramid] → use "pyramid" layout (hierarchical tiers).
[DIAGRAM: table] → use "table" layout (comparisons, data rows).
[DIAGRAM: chart] → use "chart" layout (quantitative data with labels/values).
[DIAGRAM: code] → use "code" layout (code snippets, technical examples).
If no directive, choose the most appropriate layout. Vary layouts - never use the same advanced layout twice in a row.`;

function buildShared(
  input: GenerationInput,
  themeLine: string,
  count: number,
  images: StudioImage[],
): string {
  return [
    languageInstruction(input.language),
    themeLine,
    `Deck length: exactly ${count} slides.`,
    `Image catalog:\n${imageCatalog(images)}`,
    input.referenceImage
      ? 'A reference style image is attached. Match its visual tone when choosing slide types and emphasis.'
      : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/** One editable row on the outline review page. */
export interface OutlineSlide {
  title: string;
  type: SlideLayout;
}

/**
 * What passes 0+1 produced, carried across the outline review step so the
 * user's edits survive into the content and polish passes.
 */
export interface OutlineDraft {
  input: GenerationInput;
  /** Concrete template — resolved from the analysis when theme was "auto". */
  theme: ThemeId;
  title: string;
  slides: OutlineSlide[];
  /** Compact pass-0 brief, honoured by the content pass. */
  analysis: string;
}

/** Passes 0+1: analyse the source, resolve the theme, plan the outline. */
export async function generateOutline(
  input: GenerationInput,
  credentials: AiCredentials,
  onProgress: (update: ProgressUpdate) => void,
  signal?: AbortSignal,
): Promise<OutlineDraft> {
  throwIfCancelled(signal);
  const count = Math.min(30, Math.max(5, input.slideCount));
  const source = chunkText(sourceText(input), MAX_SOURCE_CHARS)[0] ?? '';
  const images = input.images.slice(0, MAX_IMAGES);
  if (!source) throw new AiGenerationError('no_source', 'Add a topic or some source content first.');

  const autoTheme = input.theme === AUTO_THEME;
  const themeSeed = hashSeed(source || input.topic);

  let resolvedTheme = input.theme;
  let shared = buildShared(input, themeInstruction(autoTheme ? null : input.theme), count, images);

  // Pass 0 — analyse before building. The bundled Content Analysis skill
  // tells the model to classify the material (audience, purpose, structure
  // type, real numbers, sequences) so later passes choose layouts from
  // evidence instead of guessing.
  onProgress({ step: 'analyze', percent: 6, currentText: 'Analysing your content…' });
  let analysisBrief = '';
  let analysisStructure: string | undefined;
  try {
    const analysisPayload = await jsonPass<AnalysisPayload>(
      credentials,
      `${skillsFor('analyze')}
Analyse the source material below for a ${count}-slide presentation. Return strict JSON with this shape:
{"audience": string, "purpose": string, "structure": "narrative|report|pitch|lecture|technical", "messages": string[], "charts": [{"title": string, "labels": string[], "values": number[]}], "tables": string[][], "diagrams": [{"kind": "arrow_flow|pyramid", "items": string[]}], "avoid": string[]}.
Rules:
- "messages": the three (or fewer) things the audience must remember.
- "charts": ONLY genuine numeric trends from the source (2+ real labelled numbers). Never invent values; return [] when the source has none.
- "tables": ONLY structured 2-4 column comparisons; header row first. [] when absent.
- "diagrams": ONLY 3-4 step sequences or 3-4 level hierarchies where every item is ≤4 words. [] when absent.
- "avoid": content traps you noticed (missing evidence, overloaded sections, mixed-language labels).
${shared}

Source:
${source}`,
      images,
      input.referenceImage,
      '{"audience":string,"purpose":string,"structure":"narrative|report|pitch|lecture|technical","messages":[string],"charts":[{"title":string,"labels":[string],"values":[number]}],"tables":[[string]],"diagrams":[{"kind":"arrow_flow|pyramid","items":[string]}],"avoid":[string]}',
      signal,
    );
    analysisBrief = formatAnalysis(analysisPayload);
    analysisStructure = analysisPayload.structure;
  } catch (error) {
    if (isCancelled(error)) throw error;
    // Analysis is an enhancement: a failed pass must not block generation.
    analysisBrief = '';
  }
  if (autoTheme) {
    // Content-driven template: resolve the pseudo theme now that the source
    // has been classified, and re-issue the shared instructions with it.
    resolvedTheme = pickAutoTemplate(analysisStructure, themeSeed);
    shared = buildShared(input, themeInstruction(resolvedTheme), count, images);
  }
  onProgress({
    step: 'outline',
    percent: 12,
    currentText:
      autoTheme && resolvedTheme !== AUTO_THEME
        ? `Template: ${getTemplate(resolvedTheme)?.name ?? resolvedTheme} · Planning the outline…`
        : 'Planning the outline…',
  });
  const outlinePayload = await jsonPass<OutlinePayload>(
    credentials,
    `${DESIGN_SKILL}
${skillsFor('outline')}
${analysisBrief ? `CONTENT ANALYSIS (from the previous pass — honour it):\n${analysisBrief}\n\n` : ''}Create a presentation outline. Return strict JSON with this shape: {"title": string, "slides": [{"title": string, "type": "${LAYOUT_TYPES}"}]}. ${shared}${DIAGRAM_INSTRUCTION}\n\nSource:\n${source}`,
    images,
    input.referenceImage,
    `{"title":string,"slides":[{"title":string,"type":"${LAYOUT_TYPES}"}]}`,
    signal,
  );
  const outline = normalizeOutline(outlinePayload, count);
  enforceDesignSkill(outline.raw);
  onProgress({ step: 'outline', percent: 34, currentText: `${count} slides planned` });

  return {
    input,
    theme: resolvedTheme,
    title: outline.title,
    slides: outline.raw.map((slide) => ({ title: slide.title, type: slide.type })),
    analysis: analysisBrief,
  };
}

/** Passes 2+3: fill the reviewed outline with content, then polish it. */
export async function finishDeck(
  draft: OutlineDraft,
  credentials: AiCredentials,
  onProgress: (update: ProgressUpdate) => void,
  signal?: AbortSignal,
): Promise<GeneratedDeck> {
  throwIfCancelled(signal);
  const input = draft.input;
  const count = Math.min(30, Math.max(5, input.slideCount));
  const source = chunkText(sourceText(input), MAX_SOURCE_CHARS)[0] ?? '';
  const images = input.images.slice(0, MAX_IMAGES);
  if (!source) throw new AiGenerationError('no_source', 'Add a topic or some source content first.');

  const shared = buildShared(input, themeInstruction(draft.theme), count, images);
  const analysisBrief = draft.analysis;
  const outline: RawSlide[] = draft.slides.map((slide) => ({
    title: slide.title,
    type: slide.type,
    bullets: [],
    notes: '',
    imageTags: [],
    imageIndex: null,
  }));

  onProgress({ step: 'content', percent: 40, currentText: 'Writing slide content…' });
  const contentPayload = await jsonPass<ContentPayload>(
    credentials,
    `${DESIGN_SKILL}
${analysisBrief ? `CONTENT ANALYSIS (honour it — use its numbers, tables and sequences verbatim where they fit):\n${analysisBrief}\n\n` : ''}Write the content for this outline. Return strict JSON with this shape: {"slides": [{"title": string, "bullets": string[], "notes": string, "imageTags": string[], "tableRows": string[][], "chartData": {"labels": string[], "values": number[], "label": string}, "codeSnippet": string}]}.
Include complete, rich content. Keep each bullet to at most ${MAX_CONTENT_WORDS} words and use at most ${MAX_CONTENT_BULLETS} bullets per content slide so the layout keeps its whitespace. Every important argument, example, number and definition from the source must still appear — move detail into speaker notes rather than crowding the slide. Write 2-4 useful speaker-note sentences.
For pyramid and arrow_flow slides: only short labels (max ${MAX_DIAGRAM_WORDS} words, max ${MAX_DIAGRAM_ITEMS} items) — never sentences.
For table slides: include "tableRows" as array of string arrays (header row first) with 2-4 columns and at most ${MAX_TABLE_ROWS} rows.
For chart slides: include "chartData" with labels, values, and label — only when the numbers are real.
For code slides: include "codeSnippet" with the code.
imageTags must reference tags from the image catalog, or be empty.
${shared}${DIAGRAM_INSTRUCTION}

Outline:
${JSON.stringify(outline.map((slide) => ({ title: slide.title, type: slide.type })))}

Source:
${source}`,
    images,
    input.referenceImage,
    '{"slides":[{"title":string,"bullets":string[],"notes":string,"imageTags":string[],"tableRows":string[][],"chartData":{"labels":string[],"values":number[],"label":string},"codeSnippet":string}]}',
    signal,
  );
  mergeContent(outline, contentPayload, images);
  enforceDesignSkill(outline);
  onProgress({ step: 'content', percent: 68, currentText: 'Content ready' });

  onProgress({ step: 'polish', percent: 74, currentText: 'Polishing the deck…' });
  const polishPayload = await jsonPass<PolishPayload>(
    credentials,
    `${DESIGN_SKILL}
${skillsFor('polish')}
Polish this deck for a live presenter. Return strict JSON with this shape: {"slides": [{"title": string, "bullets": string[], "notes": string, "layout": "${LAYOUT_TYPES}", "imageIndex": number|null, "tableRows": string[][], "chartData": {"labels": string[], "values": number[], "label": string}, "codeSnippet": string}]}.
Tighten wording without dropping important content; keep every substantive bullet (up to ${MAX_CONTENT_BULLETS} per content slide, ${MAX_CONTENT_WORDS} words each), rows, values and code lines. Set imageIndex to a valid catalog index or null.
Re-check every "layout" against the DESIGN SKILL: a pyramid or arrow_flow tier/step must stay a ${MAX_DIAGRAM_WORDS}-word-or-shorter label, a table must stay 2-${MAX_TABLE_COLUMNS} columns, a chart needs real numbers. Otherwise use "content".
Preserve tableRows, chartData, and codeSnippet from the draft.
Ensure layout variety - never repeat the same advanced layout (arrow_flow, pyramid, table, chart, code) consecutively.
${shared}${DIAGRAM_INSTRUCTION}

Draft:
${JSON.stringify(outline.map((slide) => ({ title: slide.title, bullets: slide.bullets, notes: slide.notes, layout: slide.type, tableRows: slide.tableRows, chartData: slide.chartData, codeSnippet: slide.codeSnippet })))}`,
    images,
    input.referenceImage,
    `{"slides":[{"title":string,"bullets":string[],"notes":string,"layout":"${LAYOUT_TYPES}","imageIndex":number|null,"tableRows":string[][],"chartData":{"labels":string[],"values":number[],"label":string},"codeSnippet":string}]}`,
    signal,
  );
  mergePolish(outline, polishPayload);
  enforceDesignSkill(outline);
  outline.forEach((slide) => {
    if (slide.imageIndex !== null && slide.imageIndex >= images.length) slide.imageIndex = null;
  });
  onProgress({ step: 'polish', percent: 92, currentText: 'Deck polished' });

  return toDeck(
    draft.title,
    outline,
    { ...input, theme: draft.theme },
    outline.map((slide) => slide.type),
    images,
  );
}

/** One-shot path: outline review + finish in a single call. */
export async function generateDeck(
  input: GenerationInput,
  credentials: AiCredentials,
  onProgress: (update: ProgressUpdate) => void,
  signal?: AbortSignal,
): Promise<GeneratedDeck> {
  const draft = await generateOutline(input, credentials, onProgress, signal);
  return finishDeck(draft, credentials, onProgress, signal);
}

export async function regenerateSlide(
  deck: GeneratedDeck,
  index: number,
  input: GenerationInput,
  credentials: AiCredentials,
  onProgress?: (update: ProgressUpdate) => void,
  signal?: AbortSignal,
): Promise<GeneratedSlide> {
  throwIfCancelled(signal);
  const current = deck.slides[index];
  if (!current) throw new AiGenerationError('no_slide', 'That slide could not be found.');
  onProgress?.({ step: 'content', percent: 45, currentText: `Recreating slide ${index + 1}…` });

  const layoutTypes = 'title|section|content|arrow_flow|pyramid|table|chart|code|conclusion';
  const source = chunkText(sourceText(input), 8_000)[0] ?? '';
  const payload = await jsonPass<PolishPayload>(
    credentials,
    `${DESIGN_SKILL}
Recreate one presentation slide. Return strict JSON with this shape: {"slides": [{"title": string, "bullets": string[], "notes": string, "layout": "${layoutTypes}", "imageIndex": number|null, "tableRows": string[][], "chartData": {"labels": string[], "values": number[], "label": string}, "codeSnippet": string}]}.
Keep the same slide number in mind: ${index + 1} of ${deck.slides.length}.
${languageInstruction(deck.language)} ${themeInstruction(deck.theme)}

Image catalog:
${imageCatalog(input.images)}

Current slide:
${JSON.stringify({ title: current.title, bullets: current.bullets, notes: current.notes, layout: current.layout, tableRows: current.tableRows, chartData: current.chartData, codeSnippet: current.codeSnippet })}

Source:
${source}`,
    input.images.slice(0, MAX_IMAGES),
    input.referenceImage,
    `{"slides":[{"title":string,"bullets":string[],"notes":string,"layout":"${layoutTypes}","imageIndex":number|null,"tableRows":string[][],"chartData":{"labels":string[],"values":number[],"label":string},"codeSnippet":string}]}`,
    signal,
  );
  const item = payload.slides?.[0];
  const bullets = asLines(item?.bullets, MAX_BULLETS);
  const raw: RawSlide = {
    title: asText(item?.title, current.title),
    type: layoutFrom(item?.layout ?? current.layout),
    bullets: bullets.length ? bullets : current.bullets,
    notes: asText(item?.notes, current.notes),
    imageTags: [],
    imageIndex: typeof item?.imageIndex === 'number' ? Math.floor(item.imageIndex) : null,
    tableRows: Array.isArray(item?.tableRows) ? item.tableRows.map((row: any) => row.map(String)) : current.tableRows,
    chartData: item?.chartData && typeof item.chartData === 'object' && Array.isArray((item.chartData as any).labels) && Array.isArray((item.chartData as any).values)
      ? {
          labels: (item.chartData as any).labels.map(String),
          values: (item.chartData as any).values.map(Number),
          label: asText((item.chartData as any).label, 'Values'),
        }
      : current.chartData,
    codeSnippet: typeof item?.codeSnippet === 'string' ? item.codeSnippet : current.codeSnippet,
  };
  // Same zero-overflow guard as the full deck pipeline (slide 1 stays a cover).
  if (index > 0) enforceSlide(raw);
  const image =
    raw.imageIndex !== null && raw.imageIndex >= 0 ? input.images[raw.imageIndex] : undefined;
  onProgress?.({ step: 'polish', percent: 90, currentText: 'Slide recreated' });

  return {
    id: current.id,
    title: raw.title,
    bullets: raw.bullets,
    notes: raw.notes,
    layout: raw.type,
    image: image ?? current.image,
    tableRows: raw.tableRows,
    chartData: raw.chartData,
    codeSnippet: raw.codeSnippet,
  };
}

/** Input for the 3D Web Studio AI builder (see `web3d.ts`). */
export interface Web3dAiInput {
  source: string;
  slideCount: number;
  language: string;
  presenters?: Array<{ name: string; id?: string; topic?: string }>;
  courseName?: string;
  courseCode?: string;
  department?: string;
  mainTitle?: string;
}

/**
 * One AI pass that designs a 3D web deck: cover metadata plus content
 * slides, each with a procedural scene kind and a part accent. The
 * Academic Web Design skill (loaded via the polish phase) carries the
 * AI Studio master-instruction rules — projector-crisp text, one hue per
 * part, a visual element on every slide.
 */
export async function generate3dWebDeck(
  credentials: AiCredentials,
  input: Web3dAiInput,
  onProgress?: (update: ProgressUpdate) => void,
  signal?: AbortSignal,
): Promise<unknown> {
  throwIfCancelled(signal);
  const count = Math.min(15, Math.max(4, Math.round(input.slideCount) || 8));
  const source = input.source.trim().slice(0, MAX_SOURCE_CHARS);
  if (!source && !input.mainTitle?.trim()) {
    throw new AiGenerationError('no_source', 'Add a topic or some source content first.');
  }
  onProgress?.({ step: 'content', percent: 40, currentText: 'Designing 3D web slides…' });

  const presentersLine = input.presenters?.length
    ? `Presenters (in order): ${input.presenters
        .map((p, i) => `${i + 1}. ${p.name}${p.id ? ` (${p.id})` : ''}${p.topic ? ` — ${p.topic}` : ''}`)
        .join('; ')}`
    : 'No presenters listed; treat it as a single-speaker deck.';

  const payload = await jsonPass<Record<string, unknown>>(
    credentials,
    `${DESIGN_SKILL}
${skillsFor('polish')}
${languageInstruction(input.language)}
Design an interactive 16:9 3D web presentation. Return strict JSON with this shape:
{"courseName": string, "courseCode": string, "department": string, "mainTitle": string, "subtitle": string, "instructor": {"name": string, "designation": string, "qualification": string}, "slides": [{"section": string, "title": string, "bullets": string[], "notes": string, "scene": "layers|orbit|field|wave", "accent": "blue|emerald", "presenterIndex": number}]}.
Rules:
- Exactly ${count} content slides, in a sensible teaching/presentation order.
- Each slide: one message, at most 5 short bullets (max 18 words each), plus 1-2 speaker-note sentences.
- "scene" must fit the concept: "layers" for stacked systems or components, "orbit" for interconnected ideas or cycles, "field" for forces/flows/fields of influence, "wave" for signals, time series or processes. Never repeat the same scene twice in a row; never use "hero" in content slides.
- "accent": royal blue for the first part of the deck, emerald for the second part. If presenters are listed, set presenterIndex so slides are split across them in order, and keep each presenter's slides on one accent.
- Titles are bold statements, never ending with a period. Keep body text dark, crisp and projector-readable.
${input.courseName ? `Course name: ${input.courseName}` : ''}
${input.courseCode ? `Course code: ${input.courseCode}` : ''}
${input.department ? `Department/context: ${input.department}` : ''}
${input.mainTitle ? `Main title (keep or improve): ${input.mainTitle}` : ''}
${presentersLine}

Source material:
${source}`,
    [],
    undefined,
    '{"courseName":string,"courseCode":string,"department":string,"mainTitle":string,"subtitle":string,"instructor":{"name":string,"designation":string,"qualification":string},"slides":[{"section":string,"title":string,"bullets":[string],"notes":string,"scene":"layers|orbit|field|wave","accent":"blue|emerald","presenterIndex":number}]}',
    signal,
  );
  onProgress?.({ step: 'polish', percent: 90, currentText: '3D web deck ready' });
  return payload;
}

