import {
  TEMPLATE_CATEGORY_ORDER,
  listTemplates,
  type ThemeCategory,
  type ThemeId,
} from '@/config/themes';

/**
 * Content-driven template selection.
 *
 * `'auto'` is a pseudo theme id the input page can store as the user's
 * choice. `generateDeck` resolves it once pass-0 has classified the source,
 * so consecutive decks made from different material get different templates
 * instead of the same palette every time.
 */
export const AUTO_THEME = 'auto';

/**
 * Which template categories suit each analysis structure. The first entries
 * are preferred; every other category stays in the pool so the choice still
 * varies between decks.
 */
const STRUCTURE_CATEGORY_BIAS: Record<string, ThemeCategory[]> = {
  report: ['business', 'minimal', 'academic'],
  pitch: ['pitch', 'business'],
  lecture: ['academic', 'medical', 'engineering'],
  technical: ['engineering', 'academic'],
  narrative: ['pitch', 'academic', 'business'],
};

/** Deterministic 32-bit hash (FNV-1a) so the same source picks the same template. */
export function hashSeed(text: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Picks a template for the given analysis structure. Categories the
 * structure favours are weighted double, then the pool is sampled with the
 * content seed — same input always lands on the same template, different
 * input usually lands on a different one.
 */
export function pickAutoTemplate(structure: string | undefined, seed: number): ThemeId {
  const all = listTemplates();
  if (all.length === 0) return 'editorial';

  // Auto mode draws from the curated professional set first; the extracted
  // .pptx templates stay available for manual selection in the gallery.
  const curated = all.filter((item) => item.source === 'curated');
  const poolAll = curated.length ? curated : all;

  const bias = (structure && STRUCTURE_CATEGORY_BIAS[structure]) || [];
  const present = new Set(poolAll.map((item) => item.category));
  const preferred = bias.filter((category) => present.has(category));
  const categories = [
    ...preferred,
    ...TEMPLATE_CATEGORY_ORDER.filter(
      (category) => present.has(category) && !preferred.includes(category),
    ),
  ];
  if (categories.length === 0) return poolAll[seed % poolAll.length]!.id;

  // Weighted bag: preferred categories occupy two slots each.
  const bag = categories.flatMap((category) =>
    preferred.includes(category) ? [category, category] : [category],
  );
  const category = bag[seed % bag.length]!;
  const pool = poolAll.filter((item) => item.category === category);
  const offset = Math.floor(seed / bag.length) % pool.length;
  return pool[offset]!.id;
}

export function isAutoTheme(value: string): boolean {
  return value === AUTO_THEME;
}
