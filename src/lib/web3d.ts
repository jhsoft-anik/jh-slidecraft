/**
 * 3D Web Studio data model.
 *
 * A web deck is content-only JSON (course info, presenters, slides with a
 * procedural scene kind per slide). The same object drives the in-app
 * preview (standalone HTML), the exported React + Three.js project ZIP,
 * and the AI/manual builders below.
 */

export type WebAccent = 'blue' | 'emerald';
export type WebSceneKind = 'hero' | 'layers' | 'orbit' | 'field' | 'wave';

export const WEB_SCENE_KINDS: WebSceneKind[] = ['hero', 'layers', 'orbit', 'field', 'wave'];

export interface WebPresenter {
  name: string;
  id?: string;
  topic?: string;
  accent?: WebAccent;
}

export interface WebSlideData {
  section?: string;
  title: string;
  bullets: string[];
  notes?: string;
  scene: WebSceneKind;
  accent?: WebAccent;
  presenterIndex?: number;
}

export interface WebDeckData {
  courseName?: string;
  courseCode?: string;
  department?: string;
  mainTitle: string;
  subtitle?: string;
  instructor?: {
    name: string;
    designation?: string;
    qualification?: string;
  };
  presenters: WebPresenter[];
  slides: WebSlideData[];
}

export interface WebDeckFormInput {
  mainTitle: string;
  subtitle?: string;
  courseName?: string;
  courseCode?: string;
  department?: string;
  presentersText: string;
  contentText: string;
  slideCount: number;
}

function asString(value: unknown, max = 300): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function asStringList(value: unknown, maxItems: number, maxLen = 220): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .slice(0, maxItems)
    .map((item) => item.trim().slice(0, maxLen));
}

function asAccent(value: unknown): WebAccent | undefined {
  return value === 'emerald' ? 'emerald' : value === 'blue' ? 'blue' : undefined;
}

function asScene(value: unknown): WebSceneKind {
  const kind = asString(value, 20).toLowerCase();
  return (WEB_SCENE_KINDS as string[]).includes(kind) && kind !== 'hero'
    ? (kind as WebSceneKind)
    : 'orbit';
}

/** "Name | ID | Topic" per line; the id/topic segments are optional. */
export function parsePresenters(text: string): WebPresenter[] {
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 12);
  const half = Math.ceil(lines.length / 2);
  return lines.map((line, index) => {
    const [name = '', id = '', topic = ''] = line.split('|').map((part) => part.trim());
    return {
      name: name.slice(0, 80),
      ...(id ? { id: id.slice(0, 40) } : {}),
      ...(topic ? { topic: topic.slice(0, 140) } : {}),
      accent: index < half ? 'blue' : 'emerald',
    };
  });
}

/**
 * Coerces an AI payload (or any untrusted object) into a valid web deck,
 * falling back to the form values for anything missing.
 */
export function normalizeWebDeck(raw: unknown, form: WebDeckFormInput): WebDeckData {
  const source = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const formPresenters = parsePresenters(form.presentersText);

  const rawPresenters = Array.isArray(source.presenters) ? source.presenters : [];
  const presenters: WebPresenter[] = rawPresenters.slice(0, 12).map((item, index) => {
    const p = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
    const fallback = formPresenters[index];
    return {
      name: asString(p.name, 80) || fallback?.name || `Presenter ${index + 1}`,
      ...(asString(p.id, 40) || fallback?.id ? { id: asString(p.id, 40) || fallback!.id } : {}),
      ...(asString(p.topic, 140) || fallback?.topic ? { topic: asString(p.topic, 140) || fallback!.topic } : {}),
      accent: asAccent(p.accent) ?? fallback?.accent,
    };
  });
  if (!presenters.length) presenters.push(...formPresenters);

  const rawSlides = Array.isArray(source.slides) ? source.slides : [];
  const count = Math.max(1, Math.min(20, rawSlides.length));
  const cycle: WebSceneKind[] = ['layers', 'orbit', 'field', 'wave'];
  const slides: WebSlideData[] = rawSlides.slice(0, count).map((item, index) => {
    const s = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
    const presenterIndex =
      typeof s.presenterIndex === 'number' && Number.isFinite(s.presenterIndex)
        ? Math.max(0, Math.min(presenters.length - 1, Math.floor(s.presenterIndex)))
        : presenters.length
          ? Math.min(presenters.length - 1, Math.floor((index * presenters.length) / count))
          : undefined;
    return {
      section: asString(s.section, 80) || undefined,
      title: asString(s.title, 140) || `Slide ${index + 1}`,
      bullets: asStringList(s.bullets, 6),
      notes: asString(s.notes, 600) || undefined,
      scene: asScene(s.scene) === 'orbit' && !asString(s.scene, 20) ? cycle[index % cycle.length]! : asScene(s.scene),
      accent: asAccent(s.accent) ?? (presenterIndex !== undefined ? presenters[presenterIndex]?.accent : undefined),
      ...(presenterIndex !== undefined ? { presenterIndex } : {}),
    };
  });

  const instructorRaw =
    source.instructor && typeof source.instructor === 'object'
      ? (source.instructor as Record<string, unknown>)
      : null;

  return {
    courseName: asString(source.courseName, 120) || form.courseName?.trim() || undefined,
    courseCode: asString(source.courseCode, 40) || form.courseCode?.trim() || undefined,
    department: asString(source.department, 160) || form.department?.trim() || undefined,
    mainTitle: asString(source.mainTitle, 180) || form.mainTitle.trim() || 'Untitled presentation',
    subtitle: asString(source.subtitle, 300) || form.subtitle?.trim() || undefined,
    ...(instructorRaw && asString(instructorRaw.name, 100)
      ? {
          instructor: {
            name: asString(instructorRaw.name, 100),
            designation: asString(instructorRaw.designation, 120) || undefined,
            qualification: asString(instructorRaw.qualification, 200) || undefined,
          },
        }
      : {}),
    presenters,
    slides,
  };
}

/**
 * Deterministic builder used when no AI key is configured: the pasted
 * content lines become slides (three bullets each), scenes cycle, and
 * accents follow the presenter halves (Part 1 blue, Part 2 emerald).
 */
export function buildManualWebDeck(form: WebDeckFormInput): WebDeckData {
  const presenters = parsePresenters(form.presentersText);
  const lines = form.contentText
    .split('\n')
    .map((line) => line.replace(/^[-•\s]+/, '').trim())
    .filter(Boolean)
    .slice(0, 90);

  const wanted = Math.max(1, Math.min(15, form.slideCount || 6));
  const perSlide = Math.max(1, Math.ceil(lines.length / wanted));
  const cycle: WebSceneKind[] = ['layers', 'orbit', 'field', 'wave'];
  const slides: WebSlideData[] = [];

  for (let i = 0; i < wanted; i += 1) {
    const chunk = lines.slice(i * perSlide, (i + 1) * perSlide);
    if (!chunk.length && slides.length) break;
    const presenterIndex = presenters.length
      ? Math.min(presenters.length - 1, Math.floor((i * presenters.length) / wanted))
      : undefined;
    slides.push({
      section: presenters[presenterIndex!]?.topic || `Part ${i + 1}`,
      title: chunk[0] ? chunk[0].slice(0, 90) : `Topic ${i + 1}`,
      bullets: (chunk.length > 1 ? chunk.slice(1) : chunk).slice(0, 5),
      scene: cycle[i % cycle.length]!,
      accent: presenterIndex !== undefined ? presenters[presenterIndex]?.accent : i % 2 ? 'emerald' : 'blue',
      ...(presenterIndex !== undefined ? { presenterIndex } : {}),
    });
  }
  if (!slides.length) {
    slides.push({
      section: 'Introduction',
      title: form.mainTitle.trim() || 'Introduction',
      bullets: ['Add your key points here', 'Explain the concept with the 3D model'],
      scene: 'orbit',
      accent: 'blue',
    });
  }

  return {
    courseName: form.courseName?.trim() || undefined,
    courseCode: form.courseCode?.trim() || undefined,
    department: form.department?.trim() || undefined,
    mainTitle: form.mainTitle.trim() || 'Untitled presentation',
    subtitle: form.subtitle?.trim() || undefined,
    presenters,
    slides,
  };
}
