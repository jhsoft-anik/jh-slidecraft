import { BUILTIN_TEMPLATES, listTemplates } from '@/config/themes';
import { createTemplateCoverDeck, createTemplateDeck } from '@/lib/template-preview';

let fail = 0;
const cats: Record<string, number> = {};
const templates = listTemplates();
console.log('listTemplates:', templates.length, 'builtin:', BUILTIN_TEMPLATES.length);

for (const t of templates) {
  cats[t.category] = (cats[t.category] ?? 0) + 1;
  if (!t.palette?.background || !t.palette?.accent) {
    console.log('BAD palette', t.id);
    fail++;
  }
  const cover = createTemplateCoverDeck(t, 'en');
  if (cover.slides.length !== 1 || !cover.slides[0]!.elements.length) {
    console.log('BAD cover', t.id, cover.slides.length, cover.slides[0]?.elements.length);
    fail++;
  }
  const deck = createTemplateDeck(t, 'bn');
  if (deck.slides.length !== 4) {
    console.log('BAD deck slide count', t.id, deck.slides.length);
    fail++;
  }
  for (const s of deck.slides) {
    if (!s.elements.length) {
      console.log('BAD empty slide', t.id, s.id);
      fail++;
    }
    for (const e of s.elements) {
      if (!(e.w > 0) || !(e.h > 0) || !Number.isFinite(e.x) || !Number.isFinite(e.y)) {
        console.log('BAD geometry', t.id, s.id, e.type, e.x, e.y, e.w, e.h);
        fail++;
        break;
      }
    }
  }
  // distinct copy check: every template should show its own first-slide text
  const firstText = cover.slides[0]!.elements.find((e) => e.text && e.text.trim().length > 3);
  if (!firstText) {
    console.log('NO text on cover', t.id);
    fail++;
  }
}

console.log('categories:', JSON.stringify(cats));

// --- the exported .pptx must build from a real template's own shapes ---
const { buildPptx } = await import('@/lib/pptx-export');
const exportTarget = templates.find((t) => t.id.startsWith('clean-layouts')) ?? templates[0]!;
const exportDeck = createTemplateDeck(exportTarget, 'en');
try {
  const out = await buildPptx(exportDeck);
  if (!out.base64 || out.base64.length < 5000) {
    console.log('BAD pptx size', out.base64?.length);
    fail++;
  } else {
    console.log('pptx export OK:', out.fileName, Math.round(out.base64.length / 1024) + 'KB base64');
  }
} catch (err) {
  console.log('pptx export FAILED', String(err));
  fail++;
}

// --- masterShapes must actually reach generated slides ---
import { materializeDeck } from '@/features/studio/slide-elements';
import { getTemplate } from '@/config/themes';

const withDecor = templates.filter((t) => (t.masterShapes?.length ?? 0) > 0);
console.log('templates with masterShapes:', withDecor.length);
if (withDecor.length === 0) {
  console.log('NO template carries masterShapes');
  fail++;
}
for (const t of withDecor.slice(0, 6)) {
  // Simulate an AI/blank deck: slides with copy but no elements yet.
  const blank = {
    title: 'Test',
    language: 'en' as const,
    theme: t.id,
    slides: [1, 2, 3, 4].map((id) => ({
      id,
      title: `Slide ${id}`,
      bullets: ['Point one', 'Point two'],
      notes: '',
      layout: 'content' as const,
    })),
  };
  const out = materializeDeck(blank);
  const first = out.slides[0]!;
  const decor = first.elements.filter((e) => e.id.startsWith(`m${first.id}-`));
  const expected = getTemplate(t.id)!.masterShapes!.filter(
    (el) => el.x < 1280 && el.y < 720 && el.x + el.w > 0 && el.y + el.h > 0 && el.w > 0 && el.h > 0,
  ).length;
  if (decor.length !== expected || decor.length === 0) {
    console.log('BAD decor', t.id, 'got', decor.length, 'want', expected);
    fail++;
  }
  // Decor must sit behind the generated content.
  const maxDecorZ = Math.max(...decor.map((d) => d.z));
  const minContentZ = Math.min(...first.elements.filter((e) => !e.id.startsWith(`m${first.id}-`)).map((e) => e.z));
  if (maxDecorZ >= minContentZ) {
    console.log('BAD z-order', t.id, maxDecorZ, minContentZ);
    fail++;
  }
  // Every decor shape must be inside the canvas.
  for (const d of decor) {
    if (d.x >= 1280 || d.y >= 720 || d.x + d.w <= 0 || d.y + d.h <= 0) {
      console.log('BAD decor geometry', t.id, d.x, d.y, d.w, d.h);
      fail++;
      break;
    }
  }
}

// Real parsed templates now carry their masterShapes too — assert the decor
// sits behind their own content and nothing is double-drawn.
const real = templates.find((t) => t.id.startsWith('clean-layouts') && t.masterShapes?.length);
if (real) {
  const deck = createTemplateDeck(real, 'en');
  for (const s of deck.slides) {
    const decor = s.elements.filter((e) => e.id.startsWith(`m${s.id}-`));
    const content = s.elements.filter((e) => !e.id.startsWith(`m${s.id}-`));
    if (decor.length && content.length) {
      const maxDecorZ = Math.max(...decor.map((d) => d.z));
      const minContentZ = Math.min(...content.map((c) => c.z));
      if (maxDecorZ >= minContentZ) {
        console.log('BAD real-template z-order', real.id, s.id, maxDecorZ, minContentZ);
        fail++;
      }
    }
    // No duplicate decor at the same position.
    const seen = new Set<string>();
    for (const d of s.elements) {
      if (!d.id.startsWith(`m${s.id}-`)) continue;
      const key = `${d.type}:${Math.round(d.x)}:${Math.round(d.y)}`;
      if (seen.has(key)) {
        console.log('BAD double-drawn decor', real.id, s.id, key);
        fail++;
      }
      seen.add(key);
    }
  }
}

// --- remote pack: palette-only presets must be gone, real slides must pass ---
import packJson from '../templates/packs/extra-templates.json';
import { sanitizePack } from '@/lib/template-sync';

const rawPack = packJson as { templates?: unknown[] };
const packDefs = sanitizePack(rawPack);
if (packDefs.length !== (rawPack.templates?.length ?? -1)) {
  console.log('BAD pack: dropped entries', packDefs.length, 'of', rawPack.templates?.length);
  fail++;
}
if (packDefs.length < 12) {
  console.log('BAD pack size', packDefs.length);
  fail++;
}
for (const def of packDefs) {
  if (!def.slides?.length) {
    console.log('BAD pack entry (palette-only)', def.id);
    fail++;
    continue;
  }
  const deck = createTemplateDeck(def, 'en');
  if (deck.slides.length !== 4) {
    console.log('BAD pack deck slides', def.id, deck.slides.length);
    fail++;
  }
  for (const s of deck.slides) {
    if (!s.elements.length) {
      console.log('BAD pack empty slide', def.id, s.id);
      fail++;
      break;
    }
    for (const e of s.elements) {
      if (!(e.w > 0) || !(e.h > 0) || !Number.isFinite(e.x) || !Number.isFinite(e.y)) {
        console.log('BAD pack geometry', def.id, e.type, e.x, e.y, e.w, e.h);
        fail++;
        break;
      }
    }
  }
}

// --- design skills: bundled markdown must load and reach the prompts ---
import { DESIGN_SKILLS, skillsFor } from '@/lib/skills';

if (DESIGN_SKILLS.length !== 3) {
  console.log('BAD skill count', DESIGN_SKILLS.length);
  fail++;
}
for (const skill of DESIGN_SKILLS) {
  if (skill.body.length < 400) {
    console.log('BAD skill body', skill.id, skill.body.length);
    fail++;
  }
  if (!skill.body.includes('\n')) {
    console.log('BAD skill not markdown', skill.id);
    fail++;
  }
}
for (const phase of ['analyze', 'outline', 'polish'] as const) {
  const text = skillsFor(phase);
  if (text.length < 400) {
    console.log('BAD skillsFor', phase, text.length);
    fail++;
  }
}

console.log(fail === 0 ? 'SMOKE OK' : `SMOKE FAILED: ${fail}`);
if (fail) process.exit(1);
