import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { DECK_THEMES } from '@/config/themes';
import { fitScale, ensureWithinSlide, SLIDE_HEIGHT, SLIDE_WIDTH } from '@/lib/slide-geometry';
import { ICON_BY_ID } from './icon-library';
import { shapeFillRule, shapePath } from './shape-geometry';
import { elementOpacity, type GeneratedDeck, type GeneratedSlide, type SlideElement } from './types';

type ColorRole = 'text' | 'fill' | 'stroke';

/** Snap tolerance in slide pixels for magnetic guides. */
const MAGNETIC_THRESHOLD = 8;
/** Grid pitch in slide pixels. */
const GRID_SIZE = 16;
/** Academic safe-zone inset in slide pixels. */
const SAFE_MARGIN = 48;

export interface CanvasGuideState {
  vertical: number[];
  horizontal: number[];
}

export interface SlideCanvasProps {
  slide: GeneratedSlide;
  deck: GeneratedDeck;
  projectorMode?: boolean;
  interactive?: boolean;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  onChange?: (element: SlideElement) => void;
  onDragEnd?: (original: SlideElement, final: SlideElement) => void;
  /** Dashed 48px academic safe-zone rectangle. */
  showSafeGuides?: boolean;
  /** 16px grid overlay. */
  showGrid?: boolean;
  /** Round dragged elements to the 16px grid. */
  snapToGrid?: boolean;
  /** Live centre / edge alignment lines with 8px magnetic snap. */
  magneticGuides?: boolean;
  className?: string;
}

function asCss(color: string): string {
  return color.startsWith('#') ? color : `#${color}`;
}

function dashArray(style: string | undefined): string | undefined {
  if (style === 'dashed') return '10 6';
  if (style === 'dotted') return '2 6';
  return undefined;
}

/** Prefixes list lines the way PowerPoint's bullet / numbering toggles do. */
function applyListStyle(value: string, listStyle: string | undefined): string {
  if (!listStyle || listStyle === 'none') return value;
  let index = 0;
  return value
    .split('\n')
    .map((line) => {
      if (!line.trim()) return line;
      index += 1;
      if (listStyle === 'bullet') return line.startsWith('•') ? line : `•  ${line}`;
      return `${index}. ${line}`;
    })
    .join('\n');
}

export function SlideCanvas({
  slide,
  deck,
  projectorMode = false,
  interactive = false,
  selectedId = null,
  onSelect,
  onChange,
  onDragEnd,
  showSafeGuides = false,
  showGrid = false,
  snapToGrid = false,
  magneticGuides = false,
  className,
}: SlideCanvasProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.25);
  const [liveGuides, setLiveGuides] = useState<CanvasGuideState>({ vertical: [], horizontal: [] });

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const update = () => {
      const width = frame.clientWidth;
      const height = frame.clientHeight;
      if (width > 0 && height > 0) setScale(fitScale(width, height));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  const theme = DECK_THEMES[deck.theme] ?? DECK_THEMES.editorial;
  const themeColors = useMemo(
    () => ({
      background: asCss(theme.background),
      surface: asCss(theme.surface),
      text: asCss(theme.text),
      muted: asCss(theme.muted),
      accent: asCss(theme.accent),
      accentSoft: asCss(theme.accentSoft),
    }),
    [theme],
  );

  function projectColor(color: string, role: ColorRole): string {
    if (!projectorMode) return asCss(color);
    const value = asCss(color).toLowerCase();
    if (value === themeColors.accent.toLowerCase()) return '#00FFFF';
    if (value === themeColors.accentSoft.toLowerCase()) return '#003B3B';
    if (value === themeColors.muted.toLowerCase()) return '#AAAAAA';
    // Text never collapses to the canvas colour: a white cover title on a
    // white-background theme must stay white once the canvas goes black.
    if (value === themeColors.background.toLowerCase() && role !== 'text') return '#000000';
    if (role === 'text') return '#FFFFFF';
    if (role === 'stroke') return '#00FFFF';
    return '#111827';
  }

  /**
   * Magnetic snap: the dragged element's centre and edges are attracted to the
   * slide centre (640 / 360) and to every sibling edge within 8px.
   */
  function snapPosition(
    element: SlideElement,
    rawX: number,
    rawY: number,
  ): { x: number; y: number; guides: CanvasGuideState } {
    const guides: CanvasGuideState = { vertical: [], horizontal: [] };
    let x = rawX;
    let y = rawY;

    if (snapToGrid) {
      x = Math.round(x / GRID_SIZE) * GRID_SIZE;
      y = Math.round(y / GRID_SIZE) * GRID_SIZE;
    }

    if (magneticGuides) {
      const siblings = (slide.elements ?? []).filter((item) => item.id !== element.id);
      const xTargets: Array<{ at: number; delta: number }> = [
        { at: SLIDE_WIDTH / 2, delta: element.w / 2 },
        { at: 0, delta: 0 },
        { at: SLIDE_WIDTH, delta: element.w },
      ];
      const yTargets: Array<{ at: number; delta: number }> = [
        { at: SLIDE_HEIGHT / 2, delta: element.h / 2 },
        { at: 0, delta: 0 },
        { at: SLIDE_HEIGHT, delta: element.h },
      ];
      siblings.forEach((sibling) => {
        xTargets.push({ at: sibling.x, delta: 0 }, { at: sibling.x + sibling.w, delta: element.w });
        yTargets.push({ at: sibling.y, delta: 0 }, { at: sibling.y + sibling.h, delta: element.h });
      });

      let bestX: { distance: number; value: number; at: number } | null = null;
      xTargets.forEach((target) => {
        const candidate = target.at - target.delta;
        const distance = Math.abs(candidate - x);
        if (distance <= MAGNETIC_THRESHOLD && (!bestX || distance < bestX.distance)) {
          bestX = { distance, value: candidate, at: target.at };
        }
      });
      if (bestX) {
        const match = bestX as { distance: number; value: number; at: number };
        x = match.value;
        guides.vertical.push(match.at);
      }

      let bestY: { distance: number; value: number; at: number } | null = null;
      yTargets.forEach((target) => {
        const candidate = target.at - target.delta;
        const distance = Math.abs(candidate - y);
        if (distance <= MAGNETIC_THRESHOLD && (!bestY || distance < bestY.distance)) {
          bestY = { distance, value: candidate, at: target.at };
        }
      });
      if (bestY) {
        const match = bestY as { distance: number; value: number; at: number };
        y = match.value;
        guides.horizontal.push(match.at);
      }
    }

    return { x, y, guides };
  }

  function startDrag(
    event: ReactPointerEvent<HTMLElement>,
    element: SlideElement,
    mode: 'move' | 'resize',
  ) {
    if (!interactive || !onChange) return;
    event.preventDefault();
    event.stopPropagation();
    onSelect?.(element.id);
    if (element.locked && mode === 'move') return;
    const startX = event.clientX;
    const startY = event.clientY;
    const origin = { x: element.x, y: element.y, w: element.w, h: element.h };
    let latest = element;

    function handleMove(moveEvent: PointerEvent) {
      const dx = (moveEvent.clientX - startX) / scale;
      const dy = (moveEvent.clientY - startY) / scale;
      if (mode === 'resize') {
        const next = { ...element, w: origin.w + dx, h: origin.h + dy };
        latest = ensureWithinSlide(next);
        onChange?.(latest);
        return;
      }
      const snapped = snapPosition(element, origin.x + dx, origin.y + dy);
      latest = ensureWithinSlide({ ...element, x: snapped.x, y: snapped.y });
      setLiveGuides(snapped.guides);
      onChange?.(latest);
    }
    function handleUp() {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      setLiveGuides({ vertical: [], horizontal: [] });
      if (latest !== element) onDragEnd?.(element, latest);
    }
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp, { once: true });
  }

  const background = slide.background ?? { kind: 'solid' as const, color: themeColors.background };
  const backgroundStyle =
    background.kind === 'gradient'
      ? `linear-gradient(${background.vertical === false ? '90deg' : '180deg'}, ${projectColor(background.color, 'fill')}, ${projectColor(background.color2 ?? themeColors.accentSoft, 'fill')})`
      : projectColor(background.color, 'fill');

  const elements = [...(slide.elements ?? [])].sort((a, b) => a.z - b.z);
  const selectedElement = elements.find((element) => element.id === selectedId) ?? null;

  function renderIcon(element: Extract<SlideElement, { type: 'icon' }>) {
    const icon = ICON_BY_ID[element.icon];
    const stroke = projectColor(element.color, 'stroke');
    return (
      <svg
        viewBox="0 0 24 24"
        width="100%"
        height="100%"
        fill="none"
        stroke={stroke}
        strokeWidth={element.strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        style={{ display: 'block', overflow: 'visible' }}
      >
        {icon
          ? icon.node.map(([tag, attrs], index) => {
              const { key: _key, ...rest } = attrs as Record<string, unknown>;
              const Tag = tag as 'path';
              return <Tag key={index} {...(rest as Record<string, string | number>)} />;
            })
          : <rect x="2" y="2" width="20" height="20" rx="4" />}
      </svg>
    );
  }

  function renderShapeSvg(element: Extract<SlideElement, { type: 'shape' }>) {
    const isLine = element.shape === 'line';
    // A full-bleed shape is the slide's canvas (the bold cover/section
    // slides), not an accent chip: in projector mode it must go dark like
    // every other background so its light text stays readable.
    const isCanvas =
      element.x <= 0 && element.y <= 0 && element.w >= SLIDE_WIDTH && element.h >= SLIDE_HEIGHT;
    const fill = isLine
      ? 'none'
      : projectColor(projectorMode && isCanvas ? themeColors.background : element.fill, 'fill');
    const stroke = projectColor(element.stroke, 'stroke');
    const strokeWidth = Math.max(0, element.strokeWidth);
    // The path lives in a 0–100 box that is stretched to the element size, so
    // the radius is split per axis to keep the corner round in screen pixels.
    const rounded =
      (element.shape === 'rect' || element.shape === 'roundRect') && (element.radius ?? 0) > 0;
    const radius = Math.max(0, element.radius ?? (element.shape === 'roundRect' ? 24 : 0));
    return (
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        width="100%"
        height="100%"
        aria-hidden="true"
        style={{ display: 'block', overflow: 'visible' }}
      >
        {rounded ? (
          <rect
            x={0}
            y={0}
            width={100}
            height={100}
            rx={Math.min(50, (radius * 100) / Math.max(1, element.w))}
            ry={Math.min(50, (radius * 100) / Math.max(1, element.h))}
            fill={fill}
            stroke={strokeWidth > 0 ? stroke : 'none'}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray(element.borderStyle)}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        ) : (
          <path
            d={shapePath(element.shape)}
            fill={fill}
            fillRule={shapeFillRule(element.shape)}
            stroke={strokeWidth > 0 || isLine ? stroke : 'none'}
            strokeWidth={isLine ? Math.max(1, strokeWidth || 1) : strokeWidth}
            strokeDasharray={dashArray(element.borderStyle)}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        )}
      </svg>
    );
  }

  function renderElement(element: SlideElement) {
    const selected = interactive && selectedId === element.id;
    const opacity = elementOpacity(element) / 100;
    const transforms = [
      element.rotation ? `rotate(${element.rotation}deg)` : '',
      element.flipH ? 'scaleX(-1)' : '',
      element.flipV ? 'scaleY(-1)' : '',
    ].filter(Boolean).join(' ');
    const base: CSSProperties = {
      position: 'absolute',
      left: element.x,
      top: element.y,
      width: element.w,
      height: element.h,
      zIndex: element.z + 1,
      opacity,
      transform: transforms || undefined,
      outline: selected ? '3px solid #6366F1' : undefined,
      outlineOffset: 2,
      touchAction: interactive ? 'none' : undefined,
      cursor: interactive ? (element.locked ? 'not-allowed' : 'move') : undefined,
      boxShadow:
        'shadow' in element && element.shadow
          ? `0 8px ${Math.max(0, element.shadowBlur ?? 24)}px rgba(15, 23, 42, 0.28)`
          : undefined,
    };

    if (element.type === 'text') {
      const listText = applyListStyle(element.text, element.listStyle);
      const justify =
        element.valign === 'middle' ? 'center' : element.valign === 'bottom' ? 'flex-end' : 'flex-start';
      return (
        <div
          key={element.id}
          style={{
            ...base,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: justify,
            background: element.backgroundColor || undefined,
            padding: element.padding ?? 0,
            fontFamily: element.fontFamily,
            fontSize: element.fontSize,
            fontWeight: element.bold ? 700 : 400,
            fontStyle: element.italic ? 'italic' : 'normal',
            textDecoration: element.underline ? 'underline' : undefined,
            textAlign: element.align,
            letterSpacing: element.letterSpacing ? `${element.letterSpacing}px` : undefined,
            lineHeight: element.lineHeight,
            color: projectColor(element.color, 'text'),
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
            overflow: 'hidden',
          }}
          onPointerDown={(event) => startDrag(event, element, 'move')}
        >
          {listText}
        </div>
      );
    }

    if (element.type === 'shape') {
      const isLine = element.shape === 'line';
      return (
        <div
          key={element.id}
          style={{
            ...base,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 12,
            textAlign: 'center',
            overflow: 'visible',
          }}
          onPointerDown={(event) => startDrag(event, element, 'move')}
        >
          {renderShapeSvg(element)}
          {!isLine && element.text ? (
            <span
              style={{
                position: 'absolute',
                inset: 12,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: projectColor(element.textColor, 'text'),
                fontSize: element.textSize,
                fontWeight: 700,
                lineHeight: 1.2,
                wordBreak: 'break-word',
                pointerEvents: 'none',
              }}
            >
              {element.text}
            </span>
          ) : null}
        </div>
      );
    }

    if (element.type === 'icon') {
      return (
        <div
          key={element.id}
          style={{ ...base, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          onPointerDown={(event) => startDrag(event, element, 'move')}
        >
          {renderIcon(element)}
        </div>
      );
    }

    if (element.type === 'image') {
      return (
        <img
          key={element.id}
          src={element.src}
          alt=""
          draggable={false}
          style={{
            ...base,
            objectFit: element.objectFit,
            borderRadius: element.borderRadius,
            border: element.borderStyle
              ? `${Math.max(1, element.strokeWidth ?? 1)}px ${element.borderStyle} ${projectColor(element.stroke ?? '#000000', 'stroke')}`
              : undefined,
          }}
          onPointerDown={(event) => startDrag(event, element, 'move')}
        />
      );
    }

    if (element.type === 'table') {
      return (
        <div key={element.id} style={{ ...base, overflow: 'hidden' }} onPointerDown={(event) => startDrag(event, element, 'move')}>
          <table style={{ width: '100%', height: '100%', borderCollapse: 'collapse', fontSize: element.fontSize, tableLayout: 'fixed' }}>
            <tbody>
              {element.rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, cellIndex) => {
                    const isHeader = element.headerRow && rowIndex === 0;
                    const Cell = isHeader ? 'th' : 'td';
                    return (
                      <Cell
                        key={cellIndex}
                        style={{
                          border: `1px solid ${projectColor(element.borderColor, 'stroke')}`,
                          padding: 8,
                          background: isHeader ? projectColor(themeColors.accent, 'fill') : rowIndex % 2 === 0 ? projectColor(themeColors.surface, 'fill') : 'transparent',
                          color: isHeader ? '#FFFFFF' : projectColor(themeColors.text, 'text'),
                          fontWeight: isHeader ? 700 : 400,
                          wordBreak: 'break-word',
                          verticalAlign: 'middle',
                        }}
                      >
                        {cell}
                      </Cell>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    const max = Math.max(1, ...element.values.map((value) => Math.abs(value)));
    const chartColor = projectColor(element.colors[0] ?? themeColors.accent, 'fill');
    const softColor = projectColor(element.colors[1] ?? themeColors.accentSoft, 'fill');

    return (
      <div key={element.id} style={{ ...base, overflow: 'hidden' }} onPointerDown={(event) => startDrag(event, element, 'move')}>
        {element.title ? (
          <div style={{ fontSize: 20, fontWeight: 700, color: projectColor(themeColors.muted, 'text') }}>{element.title}</div>
        ) : null}
        {element.chart === 'bar' ? (
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, height: element.h - 36, padding: '8px 12px 0' }}>
            {element.values.map((value, index) => (
              <div key={index} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, minWidth: 0 }}>
                <div style={{ fontSize: 15, color: chartColor, fontWeight: 700 }}>{value}</div>
                <div style={{ width: '100%', height: `${Math.max(2, (Math.abs(value) / max) * (element.h - 110))}px`, background: chartColor, borderRadius: 8 }} />
                <div style={{ fontSize: 14, color: projectColor(themeColors.muted, 'text'), textAlign: 'center', wordBreak: 'break-word' }}>
                  {element.labels[index] ?? ''}
                </div>
              </div>
            ))}
          </div>
        ) : null}
        {element.chart === 'line' ? (
          <svg viewBox={`0 0 ${element.w} ${element.h - 36}`} style={{ width: '100%', height: element.h - 36 }} aria-hidden="true">
            <polyline
              fill="none"
              stroke={chartColor}
              strokeWidth={6}
              points={element.values.map((value, index) => {
                const x = element.values.length === 1 ? element.w / 2 : (index / (element.values.length - 1)) * (element.w - 60) + 30;
                const y = (element.h - 36) - 24 - (Math.abs(value) / max) * (element.h - 110);
                return `${x},${y}`;
              }).join(' ')}
            />
            {element.values.map((value, index) => {
              const x = element.values.length === 1 ? element.w / 2 : (index / (element.values.length - 1)) * (element.w - 60) + 30;
              const y = (element.h - 36) - 24 - (Math.abs(value) / max) * (element.h - 110);
              return <circle key={index} cx={x} cy={y} r={7} fill={softColor} />;
            })}
          </svg>
        ) : null}
        {element.chart === 'pie' ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 20, padding: 12 }}>
            <div
              style={{
                width: Math.min(element.h - 60, 240),
                height: Math.min(element.h - 60, 240),
                borderRadius: '50%',
                background: `conic-gradient(${element.values.map((value, index) => {
                  const total = Math.max(1, element.values.reduce((sum, item) => sum + Math.abs(item), 0));
                  const before = element.values.slice(0, index).reduce((sum, item) => sum + Math.abs(item), 0);
                  const after = before + Math.abs(value);
                  return `${element.colors[index % element.colors.length] ?? chartColor} ${(before / total) * 100}% ${(after / total) * 100}%`;
                }).join(', ')})`,
              }}
            />
            <div style={{ display: 'grid', gap: 6, fontSize: 18 }}>
              {element.labels.map((label, index) => (
                <span key={index} style={{ color: projectColor(themeColors.text, 'text') }}>{label}: {element.values[index]}</span>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  const gridLines: number[] = [];
  if (showGrid) {
    for (let x = GRID_SIZE; x < SLIDE_WIDTH; x += GRID_SIZE) gridLines.push(x);
  }
  const gridRows: number[] = [];
  if (showGrid) {
    for (let y = GRID_SIZE; y < SLIDE_HEIGHT; y += GRID_SIZE) gridRows.push(y);
  }

  return (
    <div ref={frameRef} className={`flex size-full items-center justify-center overflow-hidden ${className ?? ''}`}>
      <div style={{ width: SLIDE_WIDTH * scale, height: SLIDE_HEIGHT * scale, position: 'relative' }}>
        <div
          style={{
            width: SLIDE_WIDTH,
            height: SLIDE_HEIGHT,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            position: 'absolute',
            inset: 0,
            background: backgroundStyle,
            direction: deck.language === 'ar' ? 'rtl' : 'ltr',
            fontFamily: deck.language === 'bn' || deck.language === 'bilingual'
              ? '"Noto Sans Bengali Variable", "Nirmala UI", Vrinda, sans-serif'
              : `${theme.font}, sans-serif`,
          }}
          onPointerDown={(event) => {
            if (interactive && event.target === event.currentTarget) onSelect?.(null);
          }}
        >
          {elements.map(renderElement)}

          {interactive && showGrid ? (
            <svg
              viewBox={`0 0 ${SLIDE_WIDTH} ${SLIDE_HEIGHT}`}
              width={SLIDE_WIDTH}
              height={SLIDE_HEIGHT}
              aria-hidden="true"
              style={{ position: 'absolute', inset: 0, zIndex: 500, pointerEvents: 'none' }}
            >
              {gridLines.map((x) => (
                <line key={`v${x}`} x1={x} y1={0} x2={x} y2={SLIDE_HEIGHT} stroke="#6366F1" strokeOpacity={0.16} strokeWidth={1} />
              ))}
              {gridRows.map((y) => (
                <line key={`h${y}`} x1={0} y1={y} x2={SLIDE_WIDTH} y2={y} stroke="#6366F1" strokeOpacity={0.16} strokeWidth={1} />
              ))}
            </svg>
          ) : null}

          {interactive && showSafeGuides ? (
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: SAFE_MARGIN,
                top: SAFE_MARGIN,
                width: SLIDE_WIDTH - SAFE_MARGIN * 2,
                height: SLIDE_HEIGHT - SAFE_MARGIN * 2,
                border: '2px dashed #F59E0B',
                zIndex: 520,
                pointerEvents: 'none',
              }}
            />
          ) : null}

          {interactive && (liveGuides.vertical.length > 0 || liveGuides.horizontal.length > 0) ? (
            <svg
              viewBox={`0 0 ${SLIDE_WIDTH} ${SLIDE_HEIGHT}`}
              width={SLIDE_WIDTH}
              height={SLIDE_HEIGHT}
              aria-hidden="true"
              style={{ position: 'absolute', inset: 0, zIndex: 540, pointerEvents: 'none' }}
            >
              {liveGuides.vertical.map((x) => (
                <line key={`mv${x}`} x1={x} y1={0} x2={x} y2={SLIDE_HEIGHT} stroke="#EC4899" strokeWidth={2} strokeDasharray="8 6" />
              ))}
              {liveGuides.horizontal.map((y) => (
                <line key={`mh${y}`} x1={0} y1={y} x2={SLIDE_WIDTH} y2={y} stroke="#EC4899" strokeWidth={2} strokeDasharray="8 6" />
              ))}
            </svg>
          ) : null}

          {interactive && selectedElement ? (
            <div
              role="button"
              aria-label="Resize element"
              onPointerDown={(event) => startDrag(event, selectedElement, 'resize')}
              style={{
                position: 'absolute',
                left: selectedElement.x + selectedElement.w - 10,
                top: selectedElement.y + selectedElement.h - 10,
                width: 22,
                height: 22,
                borderRadius: 6,
                background: '#6366F1',
                border: '3px solid #FFFFFF',
                zIndex: 600,
                touchAction: 'none',
                cursor: 'nwse-resize',
                display: selectedElement.locked ? 'none' : undefined,
              }}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
