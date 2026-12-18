import { Preferences } from '@capacitor/preferences';
import {
  registerTemplate,
  unregisterRemoteTemplates,
  type DeckTheme,
  type TemplateDefinition,
  type ThemeCategory,
} from '@/config/themes';
import { LAYOUT_PRESETS, type GeneratedSlide, type LayoutPreset, type SlideElement } from '@/features/studio/types';
import { STORAGE_KEYS } from './storageKeys';

/**
 * On-demand template packs.
 *
 * The app ships 54 palettes. A pack is a small JSON file (see
 * `templates/README.md`) that can live anywhere on GitHub; syncing validates
 * every entry, registers it in the live theme registry and caches it in
 * Capacitor Preferences so it survives restarts without a network call.
 */

const DEFAULT_PACK_URL =
  'https://raw.githubusercontent.com/jhsoft-anik/jh-slidecraft/master/templates/packs/extra-templates.json';

export const TEMPLATE_PACK_URL =
  (import.meta.env.VITE_TEMPLATE_PACK_URL as string | undefined)?.trim() || DEFAULT_PACK_URL;

export type TemplateSyncErrorCode = 'network' | 'http' | 'invalid' | 'empty';

export class TemplateSyncError extends Error {
  code: TemplateSyncErrorCode;

  constructor(code: TemplateSyncErrorCode, message: string) {
    super(message);
    this.name = 'TemplateSyncError';
    this.code = code;
  }
}

export interface SyncResult {
  added: number;
  total: number;
  source: string;
}

interface StoredPack {
  version: 1;
  source: string;
  fetchedAt: string;
  templates: TemplateDefinition[];
}

const CATEGORIES: ThemeCategory[] = [
  'academic',
  'business',
  'engineering',
  'medical',
  'pitch',
  'minimal',
];

const HEX = /^#?[0-9a-fA-F]{6}$/;
const FONT = /^[A-Za-z0-9][A-Za-z0-9 ,-]{0,39}$/;
const ID = /^[a-z0-9][a-z0-9-]{1,48}$/;

function cleanHex(value: unknown): string | null {
  if (typeof value !== 'string' || !HEX.test(value.trim())) return null;
  return value.trim().replace(/^#/, '').toUpperCase();
}

function cleanPalette(value: unknown): DeckTheme | null {
  if (!value || typeof value !== 'object') return null;
  const source = value as Record<string, unknown>;
  const background = cleanHex(source.background);
  const surface = cleanHex(source.surface);
  const text = cleanHex(source.text);
  const muted = cleanHex(source.muted);
  const accent = cleanHex(source.accent);
  const accentSoft = cleanHex(source.accentSoft);
  if (!background || !surface || !text || !muted || !accent || !accentSoft) return null;
  const font =
    typeof source.font === 'string' && FONT.test(source.font.trim())
      ? source.font.trim()
      : 'Manrope';
  return { background, surface, text, muted, accent, accentSoft, font };
}

function cleanTemplate(value: unknown): TemplateDefinition | null {
  if (!value || typeof value !== 'object') return null;
  const source = value as Record<string, unknown>;
  const rawId = typeof source.id === 'string' ? source.id.trim().toLowerCase() : '';
  if (!ID.test(rawId)) return null;
  const name = typeof source.name === 'string' ? source.name.trim().slice(0, 42) : '';
  if (name.length < 2) return null;
  const category = source.category as ThemeCategory;
  if (!CATEGORIES.includes(category)) return null;
  const preset = source.layoutPreset as LayoutPreset;
  const layoutPreset: LayoutPreset = LAYOUT_PRESETS.includes(preset) ? preset : 'twoColumn';
  const palette = cleanPalette(source.palette);
  if (!palette) return null;
  const tone =
    typeof source.tone === 'string' && source.tone.trim()
      ? source.tone.trim().slice(0, 220)
      : undefined;
  return {
    id: rawId.startsWith('gh-') ? rawId : `gh-${rawId}`,
    name,
    category,
    palette,
    layoutPreset,
    tone,
    remote: true,
    slides: cleanSlides(source.slides),
    masterShapes: cleanMasterShapes(source.masterShapes),
    source: 'remote-pack',
  };
}

const ELEMENT_TYPES = new Set(['text', 'shape', 'image', 'icon', 'table', 'chart']);
const NUM_LIMIT = 5000;

function cleanNumber(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (Math.abs(value) > NUM_LIMIT) return null;
  return value;
}

/**
 * Defensive pass over a pack's extracted slides: only geometry and type are
 * validated (every field has a renderer default), so a malformed entry can
 * never throw inside the editor or the PPTX exporter.
 */
function cleanSlides(value: unknown): TemplateDefinition['slides'] {
  if (!Array.isArray(value) || !value.length) return undefined;
  const slides: NonNullable<TemplateDefinition['slides']> = [];
  for (const raw of value.slice(0, 30)) {
    if (!raw || typeof raw !== 'object') continue;
    const s = raw as Record<string, unknown>;
    const elements = cleanElements(s.elements);
    if (!elements.length) continue;
    const id = typeof s.id === 'number' && Number.isFinite(s.id) ? s.id : slides.length + 1;
    const title = typeof s.title === 'string' ? s.title.slice(0, 300) : '';
    const bullets = Array.isArray(s.bullets)
      ? s.bullets.filter((b): b is string => typeof b === 'string').slice(0, 40)
      : [];
    const layout = LAYOUTS.has(s.layout as string) ? (s.layout as NonNullable<GeneratedSlide['layout']>) : 'content';
    const background = cleanBackground(s.background);
    slides.push({
      id,
      title,
      bullets,
      notes: typeof s.notes === 'string' ? s.notes.slice(0, 2000) : '',
      layout,
      ...(background ? { background } : {}),
      elements,
    });
  }
  return slides.length ? slides : undefined;
}

const LAYOUTS = new Set([
  'title', 'section', 'content', 'arrow_flow', 'pyramid', 'table', 'chart', 'code', 'conclusion',
]);

function cleanBackground(value: unknown): GeneratedSlide['background'] | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const b = value as Record<string, unknown>;
  const color = cleanHex(b.color);
  if (!color) return undefined;
  if (b.kind === 'gradient') {
    const color2 = cleanHex(b.color2);
    if (!color2) return { kind: 'solid', color };
    return { kind: 'gradient', color, color2, vertical: Boolean(b.vertical) };
  }
  return { kind: 'solid', color };
}

function cleanElements(value: unknown): SlideElement[] {
  if (!Array.isArray(value)) return [];
  const out: SlideElement[] = [];
  let z = 0;
  for (const raw of value.slice(0, 200)) {
    if (!raw || typeof raw !== 'object') continue;
    const e = raw as Record<string, unknown>;
    if (!ELEMENT_TYPES.has(e.type as string)) continue;
    const x = cleanNumber(e.x);
    const y = cleanNumber(e.y);
    const w = cleanNumber(e.w);
    const h = cleanNumber(e.h);
    if (x === null || y === null || w === null || h === null || w <= 0 || h <= 0) continue;
    // Strip the id: packs are a copy, ids must not collide with bundled decks.
    out.push({ ...(e as unknown as SlideElement), id: `p${z}-${Math.random().toString(36).slice(2, 9)}`, x, y, w, h, z } as SlideElement);
    z++;
  }
  return out;
}

function cleanMasterShapes(value: unknown): TemplateDefinition['masterShapes'] {
  const cleaned = cleanElements(value);
  return cleaned.length ? cleaned : undefined;
}

export function sanitizePack(payload: unknown): TemplateDefinition[] {
  if (!payload || typeof payload !== 'object') {
    throw new TemplateSyncError('invalid', 'Template pack is not a JSON object.');
  }
  const templates = (payload as { templates?: unknown }).templates;
  if (!Array.isArray(templates)) {
    throw new TemplateSyncError('invalid', 'Template pack has no "templates" array.');
  }
  const cleaned: TemplateDefinition[] = [];
  const seen = new Set<string>();
  for (const entry of templates.slice(0, 120)) {
    const definition = cleanTemplate(entry);
    if (!definition || seen.has(definition.id)) continue;
    seen.add(definition.id);
    cleaned.push(definition);
  }
  if (!cleaned.length) {
    throw new TemplateSyncError('invalid', 'Template pack contains no valid templates.');
  }
  return cleaned;
}

async function readStoredPack(): Promise<StoredPack | null> {
  try {
    const { value } = await Preferences.get({ key: STORAGE_KEYS.remoteTemplates });
    if (!value) return null;
    const parsed = JSON.parse(value) as Partial<StoredPack>;
    if (!parsed || !Array.isArray(parsed.templates)) return null;
    return {
      version: 1,
      source: typeof parsed.source === 'string' ? parsed.source : TEMPLATE_PACK_URL,
      fetchedAt: typeof parsed.fetchedAt === 'string' ? parsed.fetchedAt : '',
      templates: parsed.templates
        .map(cleanTemplate)
        .filter((item): item is TemplateDefinition => Boolean(item)),
    };
  } catch {
    return null;
  }
}

async function writeStoredPack(pack: StoredPack | null): Promise<void> {
  try {
    if (!pack) {
      await Preferences.remove({ key: STORAGE_KEYS.remoteTemplates });
      return;
    }
    await Preferences.set({
      key: STORAGE_KEYS.remoteTemplates,
      value: JSON.stringify(pack),
    });
  } catch {
    // A full or unavailable store must not break template selection.
  }
}

/**
 * Registers cached templates at startup. Returns the remote definitions that
 * are now live, so the UI can show them without another network call.
 */
export async function hydrateRemoteTemplates(): Promise<TemplateDefinition[]> {
  const pack = await readStoredPack();
  if (!pack?.templates.length) return [];
  const live: TemplateDefinition[] = [];
  for (const definition of pack.templates) {
    // Refresh the palette if a previous run registered a different version.
    unregisterRemoteTemplates([definition.id]);
    if (registerTemplate(definition)) live.push(definition);
  }
  return live;
}

/** Downloads, validates and caches a pack from GitHub. */
export async function syncTemplatesFromGithub(
  url: string = TEMPLATE_PACK_URL,
): Promise<SyncResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  let response: Response;
  try {
    response = await fetch(url, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
  } catch {
    throw new TemplateSyncError('network', 'Could not reach GitHub.');
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) {
    throw new TemplateSyncError('http', `GitHub returned ${response.status}.`);
  }
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new TemplateSyncError('invalid', 'Template pack is not valid JSON.');
  }

  const definitions = sanitizePack(payload);
  const nextIds = new Set(definitions.map((definition) => definition.id));
  // A re-sync replaces the pack: drop templates that the new pack no longer
  // contains so the library never shows a palette that is no longer cached.
  const previous = await readStoredPack();
  if (previous) {
    unregisterRemoteTemplates(
      previous.templates.filter((item) => !nextIds.has(item.id)).map((item) => item.id),
    );
  }
  let added = 0;
  for (const definition of definitions) {
    unregisterRemoteTemplates([definition.id]);
    if (registerTemplate(definition)) added += 1;
  }
  await writeStoredPack({
    version: 1,
    source: url,
    fetchedAt: new Date().toISOString(),
    templates: definitions,
  });
  return { added, total: definitions.length, source: url };
}

/** Removes every synced template and clears the cache. */
export async function clearRemoteTemplates(): Promise<void> {
  const pack = await readStoredPack();
  if (pack?.templates.length) {
    unregisterRemoteTemplates(pack.templates.map((item) => item.id));
  }
  await writeStoredPack(null);
}

export async function getRemoteTemplateMeta(): Promise<{ count: number; fetchedAt: string }> {
  const pack = await readStoredPack();
  return {
    count: pack?.templates.length ?? 0,
    fetchedAt: pack?.fetchedAt ?? '',
  };
}
