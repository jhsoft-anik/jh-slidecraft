import type { WebDeckData } from './web3d';
import standaloneTpl from './web3d-templates/standalone.html.txt?raw';
import appTpl from './web3d-templates/app.tsx.txt?raw';
import mainTpl from './web3d-templates/main.tsx.txt?raw';
import cssTpl from './web3d-templates/index.css.txt?raw';
import viteTpl from './web3d-templates/vite.config.ts.txt?raw';
import indexTpl from './web3d-templates/index.html.txt?raw';
import packageTpl from './web3d-templates/package.json.txt?raw';
import tsconfigTpl from './web3d-templates/tsconfig.json.txt?raw';
import vercelTpl from './web3d-templates/vercel.json.txt?raw';
import swTpl from './web3d-templates/sw.js.txt?raw';
import manifestTpl from './web3d-templates/manifest.webmanifest.txt?raw';
import iconTpl from './web3d-templates/icon.svg.txt?raw';
import readmeTpl from './web3d-templates/readme.md.txt?raw';

/** Escapes a title for HTML text/attribute contexts. */
function escHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fill(template: string, replacements: Record<string, string>): string {
  let out = template;
  for (const [token, value] of Object.entries(replacements)) {
    out = out.split(token).join(value);
  }
  return out;
}

/** Short app name for the PWA manifest (max ~12 chars reads best). */
function shortName(data: WebDeckData): string {
  const base = data.courseCode?.trim() || data.mainTitle.trim() || '3D Slides';
  return base.length > 14 ? `${base.slice(0, 13)}…` : base;
}

/**
 * Single-file HTML deck: the in-app preview and the quickest artifact to
 * share. Loads Three.js from a CDN import map, so it needs internet once.
 */
export function buildStandaloneHtml(data: WebDeckData): string {
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return fill(standaloneTpl, {
    __TITLE__: escHtml(data.mainTitle || '3D Web Presentation'),
    __DATA_JSON__: json,
  });
}

/** The typed `src/data.ts` baked into the exported React project. */
function buildDataTs(data: WebDeckData): string {
  return [
    "export type Accent = 'blue' | 'emerald';",
    "export type SceneKind = 'hero' | 'layers' | 'orbit' | 'field' | 'wave';",
    '',
    'export interface Presenter {',
    '  name: string;',
    '  id?: string;',
    '  topic?: string;',
    '  accent?: Accent;',
    '}',
    '',
    'export interface WebSlide {',
    '  section?: string;',
    '  title: string;',
    '  bullets: string[];',
    '  notes?: string;',
    '  scene: SceneKind;',
    '  accent?: Accent;',
    '  presenterIndex?: number;',
    '}',
    '',
    'export interface WebDeckData {',
    '  courseName?: string;',
    '  courseCode?: string;',
    '  department?: string;',
    '  mainTitle: string;',
    '  subtitle?: string;',
    '  instructor?: { name: string; designation?: string; qualification?: string };',
    '  presenters: Presenter[];',
    '  slides: WebSlide[];',
    '}',
    '',
    `export const DATA: WebDeckData = ${JSON.stringify(data, null, 2)};`,
    '',
  ].join('\n');
}

/**
 * Full React + Three.js + Vite project (same shape as the AI Studio
 * export), zipped for GitHub push / Vercel deploy.
 */
export async function buildReactProjectZip(data: WebDeckData): Promise<Blob> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const title = data.mainTitle || '3D Web Presentation';
  const files: Record<string, string> = {
    'package.json': packageTpl,
    'vite.config.ts': viteTpl,
    'tsconfig.json': tsconfigTpl,
    'vercel.json': vercelTpl,
    'index.html': fill(indexTpl, { __TITLE__: escHtml(title) }),
    'public/sw.js': swTpl,
    'public/icon.svg': iconTpl,
    'public/manifest.webmanifest': fill(manifestTpl, {
      __TITLE__: title.replace(/"/g, "'"),
      __SHORT__: shortName(data).replace(/"/g, "'"),
    }),
    'src/main.tsx': mainTpl,
    'src/App.tsx': appTpl,
    'src/index.css': cssTpl,
    'src/data.ts': buildDataTs(data),
    'README.md': fill(readmeTpl, { __TITLE__: title }),
  };
  for (const [path, content] of Object.entries(files)) {
    zip.file(path, content);
  }
  return zip.generateAsync({ type: 'blob' });
}

/** Suggested file name for an exported deck. */
export function webDeckFileBase(data: WebDeckData): string {
  const slug = (data.mainTitle || 'web3d-deck')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || 'web3d-deck';
}
