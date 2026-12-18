import { writeFileSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';

/**
 * fetch-real-templates.mjs
 *
 * Downloads real `.pptx` templates from official public catalogs and parses
 * their actual OOXML (ppt/theme/theme1.xml, ppt/slides/slide*.xml,
 * ppt/slideLayouts/*.xml, ppt/charts/*.xml) into JH SlideCraft `SlideElement[]`
 * structures. Saves unique parsed templates to
 * `src/config/templates/real-templates.json`.
 *
 * Sources:
 *   - https://github.com/OtterMind/youclaw (index.json + categories/, 595 pptx)
 *   - https://github.com/MaximeRumpler/Make_Clean_PPTX (library/, assets)
 *
 * No gradle. Pure Node + jszip.
 */

const YOUCLAW_INDEX = 'https://raw.githubusercontent.com/OtterMind/youclaw/main/index.json';

const BUNDLE_COUNT = 50; // bundle top 50+ locally
const PACK_COUNT = 12; // real templates served by the remote pack

const SLIDE_W = 1280;
const SLIDE_H = 720;

const CATEGORY_MAP = [
  [/thesis|academic/i, 'academic'],
  [/education|classroom/i, 'academic'],
  [/medical|health/i, 'medical'],
  [/pitch deck/i, 'pitch'],
  [/technology|product|engineering/i, 'engineering'],
  [/data.*chart|infographic/i, 'business'],
  [/business|corporate|finance|accounting|sales|revenue|marketing|social/i, 'business'],
  [/aesthetic|minimal/i, 'minimal'],
  [/creative|portfolio/i, 'pitch'],
];

function mapCategory(name) {
  for (const [re, cat] of CATEGORY_MAP) if (re.test(name)) return cat;
  return 'minimal';
}

/* ------------------------------------------------------------------ *
 * Minimal OOXML parsing
 * ------------------------------------------------------------------ */

function attr(xml, name) {
  const m = new RegExp(`${name}="([^"]*)"`).exec(xml);
  return m ? m[1] : null;
}

function decodeEntities(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function extractText(xml) {
  const parts = [];
  // `<a:t>` must not match longer tags that merely start with `a:t`
  // (e.g. `<a:defRPr>`), hence the required whitespace/`>` boundary.
  const re = /<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/g;
  let m;
  while ((m = re.exec(xml))) parts.push(decodeEntities(m[1]));
  return parts.join(' ').trim();
}

function srgbIn(fragment) {
  const m = /<a:srgbClr val="([0-9A-Fa-f]{6})"/.exec(fragment);
  return m ? `#${m[1].toUpperCase()}` : null;
}

function schemeIn(fragment) {
  const m = /<a:schemeClr val="([^"]+)"/.exec(fragment);
  return m ? m[1] : null;
}

function resolveColor(fragment, theme) {
  const srgb = srgbIn(fragment);
  if (srgb) return srgb;
  const scheme = schemeIn(fragment);
  if (scheme && theme[scheme]) return theme[scheme];
  return null;
}

/* ------------------------- theme ------------------------- */

function parseTheme(themeXml) {
  const theme = {};
  if (!themeXml) return theme;
  const schemeMatch = /<a:clrScheme[\s\S]*?<\/a:clrScheme>/.exec(themeXml);
  const scheme = schemeMatch ? schemeMatch[0] : '';
  const entries = [
    ['dk1', 'tx1'], ['lt1', 'bg1'], ['dk2', 'tx2'], ['lt2', 'bg2'],
    ['accent1', 'accent1'], ['accent2', 'accent2'], ['accent3', 'accent3'],
    ['accent4', 'accent4'], ['accent5', 'accent5'], ['accent6', 'accent6'],
    ['hlink', 'hlink'], ['folHlink', 'folHlink'],
  ];
  for (const [tag, key] of entries) {
    const tagRe = new RegExp(`<a:${tag}>([\\s\\S]*?)</a:${tag}>`);
    const m = tagRe.exec(scheme);
    if (!m) continue;
    const color = srgbIn(m[1]) || srgbIn(m[0]);
    if (color) {
      theme[key] = color;
      theme[tag] = color;
    }
  }
  // Body typeface: minorFont is what body copy uses; fall back to majorFont.
  // Theme references like "+mj-lt" are unusable — skip them.
  const fontRe = /<a:minorFont>[\s\S]*?<a:latin[^>]*typeface="([^"]*)"/.exec(themeXml)
    || /<a:majorFont>[\s\S]*?<a:latin[^>]*typeface="([^"]*)"/.exec(themeXml);
  const font = fontRe?.[1]?.trim();
  if (font && !font.startsWith('+') && !/^Theme/i.test(font)) theme.font = font;
  return theme;
}

function paletteFromTheme(theme) {
  return {
    background: theme.bg1 || theme.lt1 || '#FFFFFF',
    surface: '#FFFFFF',
    text: theme.tx1 || theme.dk1 || '#0F172A',
    muted: theme.tx2 || theme.dk2 || '#64748B',
    accent: theme.accent1 || '#4F46E5',
    accentSoft: theme.accent2 || theme.lt2 || '#E0E7FF',
    font: theme.font || 'Manrope',
  };
}

/* ------------------------- slide size ------------------------- */

function slideSize(presentationXml) {
  const m = /<p:sldSz cx="(\d+)" cy="(\d+)"/.exec(presentationXml || '');
  const cx = m ? Number(m[1]) : 9144000;
  const cy = m ? Number(m[2]) : 6858000;
  return { cx, cy, sx: SLIDE_W / cx, sy: SLIDE_H / cy };
}

function emu(v, scale) {
  return Math.round(Number(v || 0) * scale);
}

/* ------------------------- shapes ------------------------- */

function shapeKind(prst) {
  const p = (prst || 'rect').toLowerCase();
  const map = {
    rect: 'rect', roundrect: 'roundRect', ellipse: 'ellipse', triangle: 'triangle',
    righttriangle: 'rightTriangle', diamond: 'diamond', pentagon: 'pentagon',
    hexagon: 'hexagon', octagon: 'octagon', parallelogram: 'parallelogram',
    plus: 'plus', star4: 'star4', star5: 'star5', heart: 'heart', donut: 'donut',
    rightarrow: 'rightArrow', leftarrow: 'leftArrow', uparrow: 'upArrow', downarrow: 'downArrow',
    leftrightarrow: 'leftRightArrow', chevron: 'chevron', homeplate: 'homePlate',
    bentarrow: 'bentArrow', wedgerectcallout: 'wedgeRectCallout',
    wedgeellipsecallout: 'wedgeEllipseCallout', cloudcallout: 'cloudCallout',
    flowchart: 'flowChartProcess', flowchartprocess: 'flowChartProcess',
    flowchartdecision: 'flowChartDecision', flowchartterminator: 'flowChartTerminator',
    line: 'line',
  };
  return map[p] || 'rect';
}

function parseShapes(slideXml, size, theme, idPrefix, phMap) {
  const elements = [];
  let z = 0;

  // background
  let background = null;
  const bgMatch = /<p:bg[\s\S]*?<\/p:bg>/.exec(slideXml);
  if (bgMatch) {
    const bg = bgMatch[0];
    const grad = /<a:gradFill[\s\S]*?<\/a:gradFill>/.exec(bg);
    if (grad) {
      const colors = [];
      const stopRe = /<a:gs[^>]*>([\s\S]*?)<\/a:gs>/g;
      let sm;
      while ((sm = stopRe.exec(grad[0]))) {
        const c = resolveColor(sm[1], theme);
        if (c) colors.push(c);
      }
      background = {
        kind: 'gradient',
        color: colors[0] || '#FFFFFF',
        color2: colors[1] || colors[0] || '#FFFFFF',
        vertical: !/ang="0"/.test(grad[0]),
      };
    } else {
      const c = resolveColor(bg, theme);
      if (c) background = { kind: 'solid', color: c };
    }
  }

  // shapes <p:sp> — spPr (geometry/fill/stroke) and txBody (text) are parsed
  // separately: a shape's own solidFill lives in spPr, while the first
  // solidFill inside txBody is the *text* colour and must not leak into fill.
  const spRe = /<p:sp>([\s\S]*?)<\/p:sp>/g;
  let m;
  while ((m = spRe.exec(slideXml))) {
    const sp = m[1];
    const spPrM = /<p:spPr>([\s\S]*?)<\/p:spPr>/.exec(sp);
    const spPr = spPrM ? spPrM[1] : '';
    const txBodyM = /<p:txBody>([\s\S]*?)<\/p:txBody>/.exec(sp);
    const txBody = txBodyM ? txBodyM[1] : '';

    // Placeholders carry no box of their own: <p:ph/> inherits x/y/w/h from
    // the slide layout (or master), so look the geometry up by type + idx.
    const phM = /<p:ph\b([^>]*?)\/?>/.exec(sp);
    const phAttrs = phM ? phM[1] : null;
    const phType = phAttrs === null ? '' : (/\btype="([^"]+)"/.exec(phAttrs)?.[1] ?? 'body');
    const phIdx = phAttrs === null ? '' : (/\bidx="(\d+)"/.exec(phAttrs)?.[1] ?? '');

    const xfrm = /<a:xfrm[\s\S]*?<\/a:xfrm>/.exec(spPr) || /<a:xfrm[\s\S]*?<\/a:xfrm>/.exec(sp);
    const xf = xfrm ? xfrm[0] : '';
    const offM = /<a:off x="(-?\d+)" y="(-?\d+)"/.exec(xf);
    const extM = /<a:ext cx="(\d+)" cy="(\d+)"/.exec(xf);

    let x = offM ? emu(offM[1], size.sx) : 0;
    let y = offM ? emu(offM[2], size.sy) : 0;
    let w = extM ? emu(extM[1], size.sx) : 100;
    let h = extM ? emu(extM[2], size.sy) : 100;

    if (!offM && phM && phMap) {
      const geo =
        phMap.get(`${phType}|${phIdx}`) ||
        phMap.get(`${phType}|`) ||
        phMap.get(`|${phIdx}`) ||
        phMap.get('body|');
      if (geo) ({ x, y, w, h } = geo);
    } else if (!offM && !extM && !phM) {
      // Free-floating text with no inherited box: give it a sane full-width strip.
      x = 80;
      y = 80;
      w = 1120;
      h = 96;
    }

    const prstMatch = /<a:prstGeom prst="([^"]+)"/.exec(spPr);
    const prst = prstMatch ? prstMatch[1] : 'rect';

    // --- shape paint (spPr only) ---
    const noFill = /<a:noFill/.test(spPr);
    const gradFill = /<a:gradFill[\s\S]*?<\/a:gradFill>/.exec(spPr);
    let fill = null;
    if (gradFill) {
      const stops = [];
      const stopRe = /<a:gs[^>]*>([\s\S]*?)<\/a:gs>/g;
      let sm;
      while ((sm = stopRe.exec(gradFill[0]))) {
        const c = resolveColor(sm[1], theme);
        if (c) stops.push(c);
      }
      fill = stops[0] || null;
    } else {
      const fillMatch = /<a:solidFill>([\s\S]*?)<\/a:solidFill>/.exec(spPr);
      fill = fillMatch ? resolveColor(fillMatch[1], theme) : null;
    }
    const lnM = /<a:ln(?:\s[^>]*)?>([\s\S]*?)<\/a:ln>/.exec(spPr) || /<a:ln(?:\s[^>]*)?\/>/.exec(spPr);
    const lnXml = lnM ? lnM[0] : '';
    const stroke = /<a:noFill/.test(lnXml) ? null : resolveColor(lnXml, theme);
    const strokeWidthM = /<a:ln[^>]*w="(\d+)"/.exec(spPr);
    const strokeWidth = strokeWidthM ? Math.max(1, Math.round(Number(strokeWidthM[1]) * size.sx)) : stroke ? 1 : 0;

    // --- text (txBody only) ---
    const text = extractText(txBody);
    const rotM = /<a:xfrm rot="(-?\d+)"/.exec(xf);
    const rotation = rotM ? Math.round(Number(rotM[1]) / 60000) : 0;

    // font size: largest run/paragraph size wins (1/100 pt -> slide px)
    let fontPx = 0;
    const szRe = /(?:defRPr|rPr|endParaRPr)[^>]*\bsz="(\d+)"/g;
    let szm;
    while ((szm = szRe.exec(txBody))) {
      fontPx = Math.max(fontPx, Math.round((Number(szm[1]) / 100) * (96 / 72) * size.sx));
    }
    if (!fontPx) fontPx = 24;

    const textColor =
      resolveColor(/<a:rPr[\s\S]*?<\/a:rPr>/.exec(txBody)?.[0] || txBody, theme) ||
      resolveColor(txBody, theme) ||
      theme.tx1 || '#0F172A';

    const alignRaw = txBody.match(/\balgn="([^"]+)"/)?.[1] ?? 'l';
    const align = alignRaw === 'ctr' ? 'center' : alignRaw === 'r' ? 'right' : 'left';

    // A `<a:noFill/>` in spPr only clears the *shape fill*; connectors and
    // outlined frames still render through their `<a:ln>` stroke.
    const hasVisiblePaint = (Boolean(fill) && !noFill) || Boolean(stroke);
    if (hasVisiblePaint) {
      elements.push({
        id: `${idPrefix}-sh${z}`,
        type: 'shape',
        shape: shapeKind(prst),
        x, y, w: Math.max(1, w), h: Math.max(1, h), z: z++,
        rotation,
        fill: fill || 'transparent',
        stroke: stroke || 'transparent',
        strokeWidth,
        text: '',
        textColor,
        textSize: fontPx,
      });
    }

    // Text becomes its own element so the editor can style it independently.
    if (text) {
      elements.push({
        id: `${idPrefix}-tx${z}`,
        type: 'text',
        x, y, w: Math.max(1, w), h: Math.max(1, h), z: z++,
        rotation,
        text,
        fontFamily: 'Manrope, sans-serif',
        fontSize: fontPx,
        bold: /\bb="1"/.test(txBody),
        italic: /\bi="1"/.test(txBody),
        underline: /\bu="(sng|1)"/.test(txBody),
        align,
        color: textColor,
        lineHeight: 1.3,
      });
    }
  }

  // images <p:pic> — kept as an image placeholder rect (binary media is not
  // bundled; the deck's palette still colours the slide correctly).
  const picRe = /<p:pic>([\s\S]*?)<\/p:pic>/g;
  while ((m = picRe.exec(slideXml))) {
    const pic = m[1];
    const xfrm = /<a:xfrm[\s\S]*?<\/a:xfrm>/.exec(pic);
    const xf = xfrm ? xfrm[0] : '';
    const offM = /<a:off x="(-?\d+)" y="(-?\d+)"/.exec(xf);
    const extM = /<a:ext cx="(\d+)" cy="(\d+)"/.exec(xf);
    const px = offM ? emu(offM[1], size.sx) : 0;
    const py = offM ? emu(offM[2], size.sy) : 0;
    const pw = extM ? Math.max(1, emu(extM[1], size.sx)) : 100;
    const ph = extM ? Math.max(1, emu(extM[2], size.sy)) : 100;
    // A full-bleed single picture with no other content is a rasterised
    // template, not an editable one — drop it rather than show a grey slab.
    const isFullBleed = px <= 4 && py <= 4 && pw >= size.cx * size.sx - 8 && ph >= size.cy * size.sy - 8;
    if (isFullBleed) continue;
    elements.push({
      id: `${idPrefix}-pic${z}`,
      type: 'shape',
      shape: 'rect',
      x: px,
      y: py,
      w: pw,
      h: ph,
      z: z++,
      fill: '#E2E8F0',
      stroke: 'transparent',
      strokeWidth: 0,
      text: '',
      textColor: '#0F172A',
      textSize: 18,
    });
  }

  // tables <a:tbl>
  const tblRe = /<a:tbl>([\s\S]*?)<\/a:tbl>/g;
  while ((m = tblRe.exec(slideXml))) {
    const tbl = m[1];
    const rows = [];
    const trRe = /<a:tr[^>]*>([\s\S]*?)<\/a:tr>/g;
    let tr;
    while ((tr = trRe.exec(tbl))) {
      const cells = [];
      const tcRe = /<a:tc[\s\S]*?<\/a:tc>/g;
      let tc;
      while ((tc = tcRe.exec(tr[1]))) cells.push(extractText(tc[0]));
      if (cells.length) rows.push(cells);
    }
    if (rows.length) {
      // find enclosing graphicFrame off/ext
      const before = slideXml.slice(0, tblRe.lastIndex - tbl.length);
      const offM = [...before.matchAll(/<a:off x="(-?\d+)" y="(-?\d+)"/g)].pop();
      const extM = [...before.matchAll(/<a:ext cx="(\d+)" cy="(\d+)"/g)].pop();
      elements.push({
        id: `${idPrefix}-tbl${z}`,
        type: 'table',
        x: offM ? emu(offM[1], size.sx) : 60,
        y: offM ? emu(offM[2], size.sy) : 180,
        w: extM ? Math.max(1, emu(extM[1], size.sx)) : 600,
        h: extM ? Math.max(1, emu(extM[2], size.sy)) : 300,
        z: z++,
        rows,
        headerRow: true,
        fontSize: 16,
        borderColor: '#CBD5E1',
      });
    }
  }

  // charts <c:chart>
  const chartRe = /<c:chart[\s\S]*?r:id="(rId\d+)"/g;
  // We can't resolve rels easily; emit chart placeholder if chartData found later in parseSlide
  // (handled in parseSlide by scanning chart files). Leave empty here.

  return { elements, background };
}

/* ------------------------- slide ------------------------- */

function parseSlide(slideXml, slideNum, size, theme, idPrefix, chartXmlByName, phMap) {
  const { elements, background } = parseShapes(slideXml, size, theme, `${idPrefix}-s${slideNum}`, phMap);

  // title heuristic: first text element with largest font
  const textEls = elements.filter((e) => e.type === 'text' || (e.type === 'shape' && e.text));
  let title = `Slide ${slideNum}`;
  if (textEls.length) {
    textEls.sort((a, b) => (b.fontSize || b.textSize || 0) - (a.fontSize || a.textSize || 0));
    const first = textEls[0];
    title = (first.text || title).split('\n')[0].slice(0, 80) || title;
  }

  // chart elements: scan slide xml for chart refs
  let chartRid = null;
  const cm = /<c:chart[\s\S]*?r:id="(rId\d+)"/.exec(slideXml);
  if (cm) chartRid = cm[1];
  if (chartRid && chartXmlByName) {
    // caller passes resolved chart xml
    const chartXml = chartXmlByName.get(chartRid);
    if (chartXml) {
      const chart = parseChart(chartXml, `${idPrefix}-s${slideNum}-chart`, size);
      if (chart) elements.push(chart);
    }
  }

  const layout = slideNum === 1 ? 'title'
    : (elements.some((e) => e.type === 'chart') ? 'chart'
      : (elements.some((e) => e.type === 'table') ? 'table'
        : (slideNum === 4 ? 'conclusion' : 'content')));

  return {
    id: slideNum,
    title,
    bullets: [],
    notes: '',
    layout,
    elements,
    background: background || undefined,
  };
}

function parseChart(chartXml, id, size) {
  let chartType = 'bar';
  if (/<c:lineChart/.test(chartXml)) chartType = 'line';
  else if (/<c:pieChart|<c:doughnutChart/.test(chartXml)) chartType = 'pie';

  const labels = [];
  const values = [];
  const vRe = /<c:v>([^<]*)<\/c:v>/g;
  let m;
  const vs = [];
  while ((m = vRe.exec(chartXml))) vs.push(m[1]);
  // first series values + labels rough split
  const strCache = /<c:strCache>[\s\S]*?<\/c:strCache>/.exec(chartXml);
  const numCache = /<c:numCache>[\s\S]*?<\/c:numCache>/.exec(chartXml);
  if (strCache) {
    const re = /<c:v>([^<]*)<\/c:v>/g; let s;
    while ((s = re.exec(strCache[0]))) labels.push(s[1]);
  }
  if (numCache) {
    const re = /<c:v>([^<]*)<\/c:v>/g; let s;
    while ((s = re.exec(numCache[0]))) { const n = Number(s[1]); if (!Number.isNaN(n)) values.push(n); }
  }
  if (!values.length) return null;

  return {
    id,
    type: 'chart',
    x: 120, y: 180, w: 560, h: 320, z: 999,
    chart: chartType,
    labels: labels.length ? labels : values.map((_, i) => `Series ${i + 1}`),
    values,
    colors: ['#4F46E5', '#7C3AED', '#0EA5E9', '#10B981'],
    title: '',
  };
}

/* ------------------------- slideLayouts ------------------------- */

/**
 * Placeholder geometry inherited from layouts/masters. A `<p:ph/>` inside a
 * slide has no `<a:xfrm>` of its own — PowerPoint resolves its box from the
 * layout (idx first, then type). Keyed as `type|idx`.
 */
async function buildPlaceholderMap(zip, size) {
  const map = new Map();
  const files = [
    ...Object.keys(zip.files).filter((p) => /^ppt\/slideLayouts\/slideLayout\d+\.xml$/.test(p)),
    ...Object.keys(zip.files).filter((p) => /^ppt\/slideMasters\/slideMaster\d+\.xml$/.test(p)),
  ];
  // Layouts first: they override the master for the same placeholder key.
  for (const f of files) {
    const xml = await zip.file(f).async('string').catch(() => null);
    if (!xml) continue;
    const spRe = /<p:sp>([\s\S]*?)<\/p:sp>/g;
    let m;
    while ((m = spRe.exec(xml))) {
      const sp = m[1];
      const phM = /<p:ph\b([^>]*?)\/?>/.exec(sp);
      if (!phM) continue;
      const attrs = phM[1] || '';
      const type = /\btype="([^"]+)"/.exec(attrs)?.[1] ?? 'body';
      const idx = /\bidx="(\d+)"/.exec(attrs)?.[1] ?? '';
      const offM = /<a:off x="(-?\d+)" y="(-?\d+)"/.exec(sp);
      const extM = /<a:ext cx="(\d+)" cy="(\d+)"/.exec(sp);
      if (!offM || !extM) continue;
      const geo = {
        x: emu(offM[1], size.sx),
        y: emu(offM[2], size.sy),
        w: Math.max(1, emu(extM[1], size.sx)),
        h: Math.max(1, emu(extM[2], size.sy)),
      };
      const key = `${type}|${idx}`;
      if (!map.has(key)) map.set(key, geo);
      const typeKey = `${type}|`;
      if (!map.has(typeKey)) map.set(typeKey, geo);
      if (!map.has('body|')) map.set('body|', geo);
    }
  }
  return map;
}

async function parseSlideLayouts(zip, size, theme, phMap) {
  const layoutElements = [];
  const layoutPaths = Object.keys(zip.files).filter(
    (p) => p.startsWith('ppt/slideLayouts/') && p.endsWith('.xml') && !p.endsWith('.rels'),
  );
  // Background inherited from the layout/master when the slide has no <p:bg>.
  let inheritedBg = null;
  for (const lp of layoutPaths.slice(0, 12)) {
    const xml = await zip.file(lp).async('string');
    const { elements, background } = parseShapes(xml, size, theme, `layout-${lp.split('/').pop()}`, phMap);
    if (!inheritedBg && background) inheritedBg = background;
    // Keep decorative shapes (no text) as master shapes
    for (const el of elements) {
      if ((el.type === 'shape') && !el.text) layoutElements.push(el);
    }
  }
  if (!inheritedBg) {
    const masterPath = Object.keys(zip.files).find(
      (p) => p.startsWith('ppt/slideMasters/') && p.endsWith('.xml') && !p.endsWith('.rels'),
    );
    if (masterPath) {
      const xml = await zip.file(masterPath).async('string').catch(() => null);
      if (xml) inheritedBg = parseShapes(xml, size, theme, 'master', phMap).background;
    }
  }
  return { elements: layoutElements, background: inheritedBg };
}

/* ------------------------- PPTX ------------------------- */

export async function parsePptx(buffer, id, name, category) {
  const zip = await JSZip.loadAsync(buffer);
  const presentationXml = await zip.file('ppt/presentation.xml')?.async('string').catch(() => null) ?? '';
  const size = slideSize(presentationXml);

  // theme
  const themePath = Object.keys(zip.files).find((p) => /ppt\/theme\/theme\d+\.xml$/.test(p));
  const themeXml = themePath ? await zip.file(themePath).async('string').catch(() => null) : null;
  const theme = parseTheme(themeXml || '');

  // charts
  const chartXmlByName = new Map();
  const relsPaths = Object.keys(zip.files).filter((p) => p.startsWith('ppt/slides/_rels/') && p.endsWith('.rels'));
  for (const rp of relsPaths) {
    const relXml = await zip.file(rp).async('string').catch(() => null);
    if (!relXml) continue;
    const slideName = rp.split('/').pop().replace('.rels', '');
    const relRe = /<Relationship[^>]*Id="(rId\d+)"[^>]*Target="([^"]*chart[^"]*)"/g;
    let rm;
    while ((rm = relRe.exec(relXml))) {
      const target = rm[2].replace(/^\.\.\//, 'ppt/');
      const chartPath = target.startsWith('ppt/') ? target : `ppt/${target}`;
      const chartFile = zip.file(chartPath);
      if (chartFile) {
        const chartXml = await chartFile.async('string').catch(() => null);
        if (chartXml) chartXmlByName.set(`${slideName}:${rm[1]}`, chartXml);
      }
    }
  }

  // Parse every slide, then keep the four most substantial ones so sparse
  // decks (section dividers first) still yield a rich 4-slide preview.
  const allSlidePaths = Object.keys(zip.files)
    .filter((p) => /ppt\/slides\/slide\d+\.xml$/.test(p))
    .sort((a, b) => {
      const na = Number(a.match(/slide(\d+)\.xml$/)?.[1] || 0);
      const nb = Number(b.match(/slide(\d+)\.xml$/)?.[1] || 0);
      return na - nb;
    });

  const phMap = await buildPlaceholderMap(zip, size);
  // Layouts first: their decorative shapes and inherited background apply to
  // every slide that does not declare its own <p:bg>.
  const { elements: masterShapes, background: inheritedBg } = await parseSlideLayouts(zip, size, theme, phMap);

  const parsed = [];
  for (let i = 0; i < allSlidePaths.length; i++) {
    const sp = allSlidePaths[i];
    const slideXml = await zip.file(sp).async('string').catch(() => null);
    if (!slideXml) continue;
    const slideName = sp.split('/').pop().replace('.xml', '');
    const localCharts = new Map();
    for (const [key, val] of chartXmlByName) {
      if (key.startsWith(`${slideName}:`)) localCharts.set(key.split(':')[1], val);
    }
    const slide = parseSlide(slideXml, i + 1, size, theme, id, localCharts, phMap);
    if (!slide.background && inheritedBg) slide.background = inheritedBg;
    parsed.push(slide);
  }

  // Keep every slide: main() decides how to chunk or trim them.
  const slides = parsed;

  if (!slides.length) {
    // Fallback minimal slide so template is still valid
    slides.push({ id: 1, title: name, bullets: [], notes: '', layout: 'title', elements: [], });
  }

  return {
    id,
    name,
    category,
    layoutPreset: slides[2]?.layout === 'chart' ? 'chart' : slides[1]?.layout === 'table' ? 'table' : 'twoColumn',
    palette: paletteFromTheme(theme),
    slides,
    masterShapes,
    source: 'real-pptx',
  };
}

/* ------------------------- fetch ------------------------- */

async function fetchJson(url) {
  const res = await fetch(url, { cache: 'no-store', headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

function slugify(s) {
  return String(s || 'template')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'template';
}

/* ------------------------- local-cache build ------------------------- */

/** Human-friendly label for a cached deck id (`beamer-annarbor-lily` → …). */
function deckLabel(id) {
  return id
    .replace(/^beamer-/, '')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Curated display names + categories for the decks we know by heart. Keeps
 * the gallery readable ("How We Refactor" instead of a raw file slug) and
 * spreads templates across every filter chip.
 */
const DECK_META = {
  'clean-layouts': { name: 'Editorial', category: 'minimal' },
  'thesis-midterm': { name: 'Thesis Defense', category: 'academic' },
  'poi-2411-performance-up': { name: 'Apache Performance', category: 'engineering' },
  'poi-45541-footer': null, // same deck as 45541-header, footer-test copy
  'poi-45541-header': { name: 'Project Finance', category: 'business' },
  'poi-45545-comment': null, // same deck as 45541-header, comment-test copy
  'poi-60810': { name: 'Talent Review', category: 'pitch' },
  'poi-aascu-org-hbcu-leadershipsummit-cooper': { name: 'HBCU Leadership', category: 'business' },
  'poi-aascu-org-workarea-downloadasset-aspx-id-5': { name: 'Excellence with Equity', category: 'academic' },
  'poi-ae-ac-uaeu-faculty-nafaachbili-geomlec1': { name: 'Euclidean Geometry', category: 'academic' },
  'poi-alterman-security': { name: 'Identity Management', category: 'engineering' },
  'poi-aptia': { name: 'Award Modernisation', category: 'pitch' },
  'poi-at-ecodesign-www-downloads-vertiefungsvort': { name: 'Product Ecodesign', category: 'engineering' },
  'poi-au-asn-aes-www-conferences-2011-presentati': { name: 'Evaluation Marketing', category: 'pitch' },
  'poi-backgrounds': { name: 'Background Studies', category: 'minimal' },
  'poi-bug62513': { name: 'CNIA Annual Meeting', category: 'business' },
  'poi-ca-ubc-cs-people-emhill-presentations-howw': { name: 'How We Refactor', category: 'engineering' },
  'poi-customgeo': { name: 'Learning Standards', category: 'academic' },
  'poi-ececapstonespring2012': { name: 'Accessible Sound Interpreter', category: 'medical' },
  'poi-keyframes': { name: 'Plant Biology', category: 'academic' },
  'poi-layouts': { name: 'Outline Layouts', category: 'minimal' },
  'poi-libre-office-100610-0': { name: 'Vehicle Preference Survey', category: 'business' },
  'poi-overlappingrelations': null, // "POI cannot read this" test stub
  'poi-shapes': { name: 'Shape Workshop', category: 'minimal' },
  'poi-themes': { name: 'Office Theme Lab', category: 'minimal' },
};

/** Rough category by deck provenance + title keywords (fallback only). */
function categoryFor(id, name) {
  const meta = DECK_META[id];
  if (meta) return meta.category;
  const s = `${id} ${name}`.toLowerCase();
  if (/thesis|academic|beamer|lecture|seminar|defen/.test(s)) return 'academic';
  if (/poi-/.test(id) && /market|business|sales|company|strategy|finance|bank/.test(s)) return 'business';
  if (/poi-/.test(id) && /engineer|tech|software|cloud|data|devops|security/.test(s)) return 'engineering';
  if (/poi-/.test(id) && /medic|health|clinic|patient|nurse|hospital|pharma/.test(s)) return 'medical';
  if (/pitch|startup|pitchdeck|product/.test(s)) return 'pitch';
  if (/clean/.test(id)) return 'minimal';
  return 'business';
}

/** Display name for a deck (curated first, then a humanised slug). */
function deckName(id) {
  return DECK_META[id]?.name ?? deckLabel(id);
}

/**
 * A signature used to skip decks whose slides we already bundle. Content
 * matters more than palette: two beamer decks with identical copy are the
 * same template even if their accent colours differ.
 */
export function contentSignature(tpl) {
  return tpl.slides
    .map((s) => s.elements.map((e) => `${e.type}:${(e.text || e.shape || '').trim().slice(0, 40)}`).join('~'))
    .join('|')
    .slice(0, 400);
}

/**
 * Geometry-only signature: catches templates that are the same design in a
 * different palette (shape types and positions match, colours do not).
 */
export function geometrySignature(tpl) {
  return tpl.slides
    .map((s) =>
      s.elements
        .map((e) => `${e.type}:${e.shape || ''}:${Math.round(e.x / 40)},${Math.round(e.y / 40)},${Math.round(e.w / 60)},${Math.round(e.h / 60)}`)
        .sort()
        .join('~'),
    )
    .join('|');
}

/**
 * A chunk counts as visually decorated when it carries a real background,
 * several shapes, or layout master shapes — i.e. it looks designed rather
 * than like a bare white page of text.
 */
export function isDecorated(tpl) {
  const bgSlides = tpl.slides.filter((s) => s.background).length;
  const shapes = tpl.slides.reduce((s, sl) => s + sl.elements.filter((e) => e.type === 'shape').length, 0);
  return bgSlides >= 1 || shapes >= 4 || tpl.masterShapes.length >= 2;
}

/** Ranking: more shapes and more real text = a template worth showing. */
export function score(tpl) {
  const els = tpl.slides.reduce((s, sl) => s + sl.elements.length, 0);
  const txt = tpl.slides.reduce(
    (s, sl) => s + sl.elements.reduce((x, e) => x + (e.text ? e.text.trim().length : 0), 0),
    0,
  );
  const decorated = tpl.slides.reduce(
    (s, sl) => s + sl.elements.filter((e) => e.type === 'shape' && !e.text).length,
    0,
  );
  const bgSlides = tpl.slides.filter((s) => s.background).length;
  return els * 10 + decorated * 5 + txt + (tpl.masterShapes.length ? 20 : 0) + bgSlides * 30;
}

/** Splits a dense deck into consecutive 4-slide template chunks. */
export function splitIntoChunks(tpl, chunkSize = 4) {
  const out = [];
  for (let i = 0; i < tpl.slides.length; i += chunkSize) {
    const slides = tpl.slides.slice(i, i + chunkSize);
    // The preview carousel shows four slides — only ship full chunks.
    if (slides.length < chunkSize) continue;
    const n = i / chunkSize + 1;
    out.push({
      ...tpl,
      id: `${tpl.id}-${n}`,
      name: `${deckName(tpl.id)} ${n}`,
      slides: slides.map((s, idx) => ({ ...s, id: idx + 1 })),
    });
  }
  return out;
}

/**
 * A chunk is only worth bundling if every slide carries real content: at
 * least two renderable elements each, and enough actual prose that the
 * preview never shows a bare white rectangle.
 */
export function isSubstantial(tpl) {
  if (tpl.slides.length !== 4) return false;
  const els = tpl.slides.map((s) => s.elements.length);
  const total = els.reduce((a, b) => a + b, 0);
  let textChars = 0;
  let latin = 0;
  let cjk = 0;
  for (const s of tpl.slides) {
    for (const e of s.elements) {
      const t = e.text ? e.text.trim() : '';
      textChars += t.length;
      if (/[一-鿿]/.test(t)) cjk++;
      else if (/[A-Za-z]{3}/.test(t)) latin++;
    }
  }
  // Latin-script decks only: the gallery shows English/Bengali copy, so CJK
  // sample decks would read as broken text to our users.
  return Math.min(...els) >= 2 && total >= 8 && textChars >= 300 && latin > cjk;
}

async function main() {
  const outDir = resolve(process.cwd(), 'src/config/templates');
  mkdirSync(outDir, { recursive: true });
  const cacheDir = resolve(process.cwd(), '.template-cache');

  const deckFiles = readdirSync(cacheDir).filter((f) => f.endsWith('.pptx'));
  console.log(`Local cache: ${deckFiles.length} decks`);

  // Parse every deck once.
  const parsed = [];
  for (const f of deckFiles) {
    const id = f.replace(/\.pptx$/, '');
    if (DECK_META[id] === null) continue; // known test stub
    try {
      const tpl = await parsePptx(readFileSync(resolve(cacheDir, f)), id, deckName(id), categoryFor(id, id));
      parsed.push(tpl);
    } catch (e) {
      console.warn(`  skip ${id}: ${e.message}`);
    }
  }

  // Every deck becomes 4-slide template chunks (preview shows four slides).
  const candidates = [];
  for (const tpl of parsed) candidates.push(...splitIntoChunks(tpl));

  // Keep only chunks where every slide has real, renderable content.
  const substantial = candidates.filter(isSubstantial);

  // Never bundle two templates whose slide content is identical, nor the
  // same design recoloured (geometry signature).
  const seenContent = new Set();
  const seenGeometry = new Set();
  const unique = [];
  for (const tpl of substantial) {
    const sig = contentSignature(tpl);
    const geo = geometrySignature(tpl);
    if (seenContent.has(sig) || seenGeometry.has(geo)) continue;
    seenContent.add(sig);
    seenGeometry.add(geo);
    unique.push(tpl);
  }

  // Decorated templates first: the gallery must lead with designs that look
  // designed (backgrounds, shapes, master framing), not bare text pages.
  const ordered = [...unique].sort((a, b) => {
    const da = isDecorated(a) ? 1 : 0;
    const db = isDecorated(b) ? 1 : 0;
    if (da !== db) return db - da;
    return score(b) - score(a);
  });

  const decoratedCount = ordered.filter(isDecorated).length;
  console.log(`Decorated candidates: ${decoratedCount}/${ordered.length}`);

  // Category-balanced fill: round-robin across the six categories (each
  // queue already sorted decorated-first) so the gallery never loses a
  // filter chip. Decorated templates are taken before bare ones; the second
  // pass tops up with whatever substantial candidates remain.
  const bundled = [];
  const usedNames = new Set();
  const usedIds = new Set();
  const tryAdd = (cand) => {
    if (!cand || bundled.length >= BUNDLE_COUNT) return false;
    // Gallery entries must be distinguishable: unique id and unique name.
    if (usedIds.has(cand.id) || usedNames.has(cand.name)) return false;
    usedIds.add(cand.id);
    usedNames.add(cand.name);
    bundled.push(cand);
    return true;
  };
  const categoryQueues = new Map();
  for (const tpl of ordered) {
    const cat = tpl.category;
    if (!categoryQueues.has(cat)) categoryQueues.set(cat, new Map());
    const byDeckCat = categoryQueues.get(cat);
    const deck = tpl.id.replace(/-\d+$/, '');
    if (!byDeckCat.has(deck)) byDeckCat.set(deck, []);
    byDeckCat.get(deck).push(tpl);
  }
  // Interleave decks inside each category so one 48-slide deck cannot own a
  // whole filter chip (queues are already decorated-first per deck).
  const queues = new Map();
  for (const [cat, byDeckCat] of categoryQueues) {
    const deckKeys = [...byDeckCat.keys()];
    const list = [];
    for (let round = 0; ; round++) {
      let added = false;
      for (const deck of deckKeys) {
        const cand = byDeckCat.get(deck)[round];
        if (cand) {
          list.push(cand);
          added = true;
        }
      }
      if (!added) break;
    }
    // Decorated chunks first (stable: deck interleaving survives within
    // each band), so the 50 slots fill with designed-looking templates.
    queues.set(cat, [...list].sort((a, b) => Number(isDecorated(b)) - Number(isDecorated(a))));
  }
  const categoryOrder = [...queues.keys()].sort((a, b) => queues.get(b).length - queues.get(a).length);
  console.log(
    'candidates per category:',
    JSON.stringify(Object.fromEntries(categoryOrder.map((c) => [c, queues.get(c).length]))),
  );
  // Seed one template per category first so every filter chip keeps at
  // least one entry, then fill decorated-first, then top up. Each category
  // walks its own cursor so a used/seeded entry is skipped, not retried.
  for (const cat of categoryOrder) tryAdd(queues.get(cat)[0]);
  const cursors = new Map(categoryOrder.map((cat) => [cat, 1]));
  const takeNext = (cat) => {
    const list = queues.get(cat);
    while (cursors.get(cat) < list.length) {
      const at = cursors.get(cat);
      cursors.set(cat, at + 1);
      if (tryAdd(list[at])) return true;
    }
    return false;
  };
  // Round-robin until the gallery is full; queues already lead with each
  // deck's best (decorated) chunk, so decoration priority is preserved.
  for (let round = 0; bundled.length < BUNDLE_COUNT; round++) {
    let added = false;
    for (const cat of categoryOrder) {
      if (takeNext(cat)) added = true;
    }
    if (!added) break;
  }

  // Guardrail: every bundled slide must carry something renderable.
  let thin = 0;
  for (const t of bundled) {
    for (const s of t.slides) {
      if (!s.elements.length) thin++;
    }
  }

  const output = {
    version: 2,
    source: 'Apache POI test-data + wzpan/BeamerStyleSlides + Make_Clean_PPTX + public GitHub decks',
    generatedAt: new Date().toISOString(),
    count: unique.length,
    bundled: bundled.length,
    thinSlides: thin,
    templates: bundled,
  };

  writeFileSync(resolve(outDir, 'real-templates.json'), JSON.stringify(output, null, 2));
  console.log(`Wrote ${bundled.length} bundled templates (${unique.length} unique candidates, ${thin} empty slides}`);

  // Remote pack: the next best real templates beyond the bundled 50, served
  // from templates/packs/extra-templates.json so the in-app sync adds real
  // designs instead of the old palette-only presets.
  const bundledIds = new Set(bundled.map((t) => t.id));
  const pack = [];
  const packNames = new Set(bundled.map((t) => t.name));
  for (const cand of ordered) {
    if (pack.length >= PACK_COUNT) break;
    if (bundledIds.has(cand.id) || packNames.has(cand.name)) continue;
    if (!isDecorated(cand)) continue;
    packNames.add(cand.name);
    pack.push(cand);
  }
  const packOut = {
    version: 2,
    name: 'JH SlideCraft Real Templates',
    description: 'Real .pptx-parsed presentation templates (GitHub commons).',
    generatedAt: new Date().toISOString(),
    templates: pack,
  };
  const packPath = resolve(process.cwd(), 'templates/packs/extra-templates.json');
  mkdirSync(dirname(packPath), { recursive: true });
  writeFileSync(packPath, JSON.stringify(packOut, null, 2));
  console.log(`Wrote remote pack (${pack.length} real templates)`);

  // On-demand catalog: the youclaw index (metadata only — those decks are
  // rasterized, so we keep them for listing/cover art, not for editing).
  let index = [];
  try {
    index = await fetchJson(YOUCLAW_INDEX);
  } catch (e) {
    console.error('Failed to fetch youclaw index:', e.message);
  }
  const catalog = {
    version: 1,
    source: YOUCLAW_INDEX,
    total: index.length,
    templates: index
      .filter((x) => x.pptx_url)
      .map((x) => ({
        id: `real-${slugify(x.slug || x.title)}`,
        name: x.title || x.slug,
        category: mapCategory(x.category_name || 'General Purpose'),
        pptx_url: x.pptx_url,
        slide_count: x.slide_count || 0,
        tags: x.tags || [],
        cover: x.cover || null,
      })),
  };
  writeFileSync(resolve(outDir, 'real-templates-catalog.json'), JSON.stringify(catalog, null, 2));
  console.log(`Wrote on-demand catalog (${catalog.templates.length})`);
}

const isMain =
  process.argv[1] &&
  fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (isMain) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
