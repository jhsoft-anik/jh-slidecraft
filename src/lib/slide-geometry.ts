/** One logical slide is always 1280 × 720. Every preview, editor and export path uses these constants. */
export const SLIDE_WIDTH = 1280;
export const SLIDE_HEIGHT = 720;
export const PPTX_WIDTH = 13.333;
export const PPTX_HEIGHT = 7.5;

export function pxToInches(px: number): number {
  return (px / SLIDE_WIDTH) * PPTX_WIDTH;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function fitScale(containerWidth: number, containerHeight: number): number {
  if (containerWidth <= 0 || containerHeight <= 0) return 1;
  return Math.min(containerWidth / SLIDE_WIDTH, containerHeight / SLIDE_HEIGHT);
}

export function ensureWithinSlide<T extends { x: number; y: number; w: number; h: number }>(
  element: T,
): T {
  return {
    ...element,
    w: Math.max(24, Math.min(element.w, SLIDE_WIDTH)),
    h: Math.max(24, Math.min(element.h, SLIDE_HEIGHT)),
    x: clamp(element.x, 0, SLIDE_WIDTH - Math.max(24, Math.min(element.w, SLIDE_WIDTH))),
    y: clamp(element.y, 0, SLIDE_HEIGHT - Math.max(24, Math.min(element.h, SLIDE_HEIGHT))),
  };
}
