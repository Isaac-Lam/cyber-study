import type { ScratchStroke } from './quizStudioConfig';

export type ScratchpadWidthMode = 'wide' | 'expanded';

export interface ScratchpadWidthPreset {
  readonly ratio: number;
  readonly minWidth: number;
  readonly maxWidth: number;
}

export interface CanvasMetrics {
  readonly cssWidth: number;
  readonly cssHeight: number;
  readonly dpr: number;
  readonly pixelWidth: number;
  readonly pixelHeight: number;
  readonly scaleX: number;
  readonly scaleY: number;
}

export interface ClientRectLike {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface StrokeBounds {
  readonly maxX: number;
  readonly maxY: number;
}

export const SCRATCHPAD_CONTAINER_MAX_WIDTH = 1600;
export const SCRATCHPAD_LAYOUT_GAP = 20;
export const MIN_QUESTION_COLUMN_WIDTH = 420;
export const MIN_SCRATCHPAD_SIDEBAR_WIDTH = 320;
export const MIN_DPR = 1;
export const MAX_DPR = 4;
export const MIN_FIT_SCALE = 0.1;

export const SCRATCHPAD_WIDTH_PRESETS: Readonly<
  Record<ScratchpadWidthMode, ScratchpadWidthPreset>
> = {
  wide: {
    ratio: 0.48,
    minWidth: 480,
    maxWidth: 680,
  },
  expanded: {
    ratio: 0.58,
    minWidth: 560,
    maxWidth: 860,
  },
};

export function normalizeDpr(rawDpr: number | undefined | null): number {
  if (typeof rawDpr !== 'number' || !Number.isFinite(rawDpr) || rawDpr <= 0) {
    return MIN_DPR;
  }
  return Math.min(MAX_DPR, Math.max(MIN_DPR, rawDpr));
}

/**
 * Compute a wide desktop sidebar width for the math scratchpad that provides
 * generous horizontal calculation space while preserving a readable question column
 * and never overflowing the available container width.
 */
export function computeScratchpadSidebarWidth(
  containerWidth: number,
  mode: ScratchpadWidthMode = 'wide'
): number {
  const preset = SCRATCHPAD_WIDTH_PRESETS[mode];
  if (!Number.isFinite(containerWidth) || containerWidth <= 0) {
    return preset.minWidth;
  }

  const available = Math.floor(containerWidth);
  const preferred = Math.min(
    preset.maxWidth,
    Math.max(preset.minWidth, Math.round(available * preset.ratio))
  );
  const maxSafeForQuestion = Math.max(
    MIN_SCRATCHPAD_SIDEBAR_WIDTH,
    available - MIN_QUESTION_COLUMN_WIDTH - SCRATCHPAD_LAYOUT_GAP
  );

  return Math.min(available, preferred, maxSafeForQuestion);
}

/**
 * Compute integer backing-store dimensions and exact CSS-to-backing scale factors
 * so HiDPI and fractional-DPR displays (e.g. 125% / 150% Windows scaling) draw
 * crisp lines without sub-pixel drift.
 */
export function computeCanvasMetrics(
  cssWidth: number,
  cssHeight: number,
  rawDpr: number | undefined | null
): CanvasMetrics {
  const dpr = normalizeDpr(rawDpr);
  const safeCssW =
    Number.isFinite(cssWidth) && cssWidth > 0 ? Math.max(1, Math.round(cssWidth)) : 0;
  const safeCssH =
    Number.isFinite(cssHeight) && cssHeight > 0 ? Math.max(1, Math.round(cssHeight)) : 0;

  if (safeCssW === 0 || safeCssH === 0) {
    return {
      cssWidth: 0,
      cssHeight: 0,
      dpr,
      pixelWidth: 0,
      pixelHeight: 0,
      scaleX: dpr,
      scaleY: dpr,
    };
  }

  const pixelWidth = Math.max(1, Math.round(safeCssW * dpr));
  const pixelHeight = Math.max(1, Math.round(safeCssH * dpr));

  return {
    cssWidth: safeCssW,
    cssHeight: safeCssH,
    dpr,
    pixelWidth,
    pixelHeight,
    scaleX: pixelWidth / safeCssW,
    scaleY: pixelHeight / safeCssH,
  };
}

export function computeStrokeBounds(
  strokes: readonly ScratchStroke[]
): StrokeBounds {
  let maxX = 0;
  let maxY = 0;
  for (const stroke of strokes) {
    for (const [x, y] of stroke.points) {
      if (Number.isFinite(x) && x > maxX) maxX = x;
      if (Number.isFinite(y) && y > maxY) maxY = y;
    }
  }
  return { maxX, maxY };
}

/**
 * Compute an isotropic (uniform) fit scale in `(0, 1]`.
 * - When all existing strokes fit within `(canvasCssWidth, canvasCssHeight)` (including
 *   after widening the scratchpad), returns `1` so existing ink stays at exact 1:1 scale
 *   and newly added width becomes fresh writing area on the right.
 * - When the canvas shrinks below existing stroke extents, scales uniformly on both axes
 *   so strokes stay visible with zero aspect-ratio stretching or clipping.
 */
export function computeStrokeFitScale(
  strokes: readonly ScratchStroke[],
  canvasCssWidth: number,
  canvasCssHeight: number
): number {
  if (
    !Number.isFinite(canvasCssWidth) ||
    !Number.isFinite(canvasCssHeight) ||
    canvasCssWidth <= 0 ||
    canvasCssHeight <= 0
  ) {
    return 1;
  }

  const { maxX, maxY } = computeStrokeBounds(strokes);
  if (maxX <= canvasCssWidth && maxY <= canvasCssHeight) {
    return 1;
  }

  const scaleX = maxX > canvasCssWidth ? canvasCssWidth / maxX : 1;
  const scaleY = maxY > canvasCssHeight ? canvasCssHeight / maxY : 1;
  return Math.max(MIN_FIT_SCALE, Math.min(1, scaleX, scaleY));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Map a client pointer/touch coordinate to logical world CSS coordinates,
 * compensating for bounding-rect sub-pixel differences and active `fitScale`.
 */
export function mapClientToWorldPoint(
  clientX: number,
  clientY: number,
  rect: ClientRectLike,
  canvasCssWidth: number,
  canvasCssHeight: number,
  fitScale: number = 1
): readonly [number, number] {
  const safeRectW = Number.isFinite(rect.width) && rect.width > 0 ? rect.width : 1;
  const safeRectH = Number.isFinite(rect.height) && rect.height > 0 ? rect.height : 1;
  const safeCssW = Number.isFinite(canvasCssWidth) && canvasCssWidth > 0 ? canvasCssWidth : safeRectW;
  const safeCssH = Number.isFinite(canvasCssHeight) && canvasCssHeight > 0 ? canvasCssHeight : safeRectH;
  const safeScale =
    Number.isFinite(fitScale) && fitScale > 0 ? Math.max(MIN_FIT_SCALE, Math.min(1, fitScale)) : 1;

  const localX = clamp(((clientX - rect.left) / safeRectW) * safeCssW, 0, safeCssW);
  const localY = clamp(((clientY - rect.top) / safeRectH) * safeCssH, 0, safeCssH);

  return [localX / safeScale, localY / safeScale] as const;
}

/**
 * Project a stored logical world coordinate back to CSS canvas coordinates
 * using the same isotropic `fitScale`.
 */
export function mapWorldToCanvasPoint(
  point: readonly [number, number],
  fitScale: number = 1
): readonly [number, number] {
  const safeScale =
    Number.isFinite(fitScale) && fitScale > 0 ? Math.max(MIN_FIT_SCALE, Math.min(1, fitScale)) : 1;
  return [point[0] * safeScale, point[1] * safeScale] as const;
}

export function computeEffectiveStrokeWidth(
  baseWidth: number,
  fitScale: number = 1
): number {
  const safeScale =
    Number.isFinite(fitScale) && fitScale > 0 ? Math.max(MIN_FIT_SCALE, Math.min(1, fitScale)) : 1;
  return Math.max(1, baseWidth * safeScale);
}
