import { describe, expect, it } from 'vitest';
import type { ScratchStroke } from './quizStudioConfig';
import {
  computeCanvasMetrics,
  computeEffectiveStrokeWidth,
  computeScratchpadSidebarWidth,
  computeStrokeBounds,
  computeStrokeFitScale,
  mapClientToWorldPoint,
  mapWorldToCanvasPoint,
  MAX_DPR,
  MIN_DPR,
  MIN_QUESTION_COLUMN_WIDTH,
  normalizeDpr,
  SCRATCHPAD_LAYOUT_GAP,
} from './scratchpadGeometry';

describe('scratchpad sidebar layout sizing', () => {
  it('provides significantly wider desktop scratchpad widths than legacy 400px', () => {
    // Typical desktop containers inside max-w-[1600px]
    expect(computeScratchpadSidebarWidth(1232, 'wide')).toBeGreaterThanOrEqual(560);
    expect(computeScratchpadSidebarWidth(1392, 'wide')).toBeGreaterThanOrEqual(640);
    expect(computeScratchpadSidebarWidth(1552, 'wide')).toBe(680);

    // Expanded mode gives even wider horizontal calculation room
    expect(computeScratchpadSidebarWidth(1392, 'expanded')).toBeGreaterThanOrEqual(780);
    expect(computeScratchpadSidebarWidth(1552, 'expanded')).toBe(860);
  });

  it('preserves minimum question column width on tighter desktop screens', () => {
    const containerWidth = 992; // 1024px viewport minus padding
    const wide = computeScratchpadSidebarWidth(containerWidth, 'wide');
    const expanded = computeScratchpadSidebarWidth(containerWidth, 'expanded');

    expect(wide).toBe(480);
    expect(containerWidth - wide - SCRATCHPAD_LAYOUT_GAP).toBeGreaterThanOrEqual(
      MIN_QUESTION_COLUMN_WIDTH
    );
    expect(containerWidth - expanded - SCRATCHPAD_LAYOUT_GAP).toBeGreaterThanOrEqual(
      MIN_QUESTION_COLUMN_WIDTH
    );
  });

  it('never overflows narrow containers and handles invalid inputs safely', () => {
    expect(computeScratchpadSidebarWidth(360, 'wide')).toBeLessThanOrEqual(360);
    expect(computeScratchpadSidebarWidth(280, 'expanded')).toBeLessThanOrEqual(280);
    expect(computeScratchpadSidebarWidth(0, 'wide')).toBe(480);
    expect(computeScratchpadSidebarWidth(-50, 'expanded')).toBe(560);
    expect(computeScratchpadSidebarWidth(Number.NaN, 'wide')).toBe(480);
  });
});

describe('DPR normalization and canvas backing-store metrics', () => {
  it('normalizes standard, fractional, and invalid DPR values', () => {
    expect(normalizeDpr(1)).toBe(1);
    expect(normalizeDpr(1.25)).toBe(1.25);
    expect(normalizeDpr(1.5)).toBe(1.5);
    expect(normalizeDpr(2)).toBe(2);
    expect(normalizeDpr(0)).toBe(MIN_DPR);
    expect(normalizeDpr(-2)).toBe(MIN_DPR);
    expect(normalizeDpr(Number.NaN)).toBe(MIN_DPR);
    expect(normalizeDpr(undefined)).toBe(MIN_DPR);
    expect(normalizeDpr(6)).toBe(MAX_DPR);
  });

  it('computes exact backing dimensions and scale factors without fractional drift', () => {
    const m125 = computeCanvasMetrics(591, 513, 1.25);
    expect(m125.cssWidth).toBe(591);
    expect(m125.cssHeight).toBe(513);
    expect(m125.pixelWidth).toBe(Math.round(591 * 1.25));
    expect(m125.pixelHeight).toBe(Math.round(513 * 1.25));
    expect(m125.cssWidth * m125.scaleX).toBeCloseTo(m125.pixelWidth, 6);
    expect(m125.cssHeight * m125.scaleY).toBeCloseTo(m125.pixelHeight, 6);

    const m2 = computeCanvasMetrics(680, 520, 2);
    expect(m2.pixelWidth).toBe(1360);
    expect(m2.pixelHeight).toBe(1040);
    expect(m2.scaleX).toBe(2);
    expect(m2.scaleY).toBe(2);
  });

  it('handles zero or negative canvas dimensions gracefully', () => {
    const zero = computeCanvasMetrics(0, 400, 2);
    expect(zero.pixelWidth).toBe(0);
    expect(zero.pixelHeight).toBe(0);

    const neg = computeCanvasMetrics(-10, -20, 2);
    expect(neg.pixelWidth).toBe(0);
    expect(neg.pixelHeight).toBe(0);
  });
});

describe('isotropic stroke fit scaling and pointer coordinate mapping', () => {
  const sampleStrokes: readonly ScratchStroke[] = [
    {
      tool: 'pencil',
      points: [
        [40, 60],
        [400, 60],
        [400, 420],
        [40, 420],
      ],
    },
  ];

  it('keeps existing strokes at 1:1 size and position when widening the scratchpad', () => {
    expect(computeStrokeBounds(sampleStrokes)).toEqual({ maxX: 400, maxY: 420 });

    // Original width 480x500 -> widened to 760x500: scale stays 1.0, zero vertical shift or clipping
    const beforeScale = computeStrokeFitScale(sampleStrokes, 480, 500);
    const afterScale = computeStrokeFitScale(sampleStrokes, 760, 500);
    expect(beforeScale).toBe(1);
    expect(afterScale).toBe(1);
    expect(mapWorldToCanvasPoint([400, 420], afterScale)).toEqual([400, 420]);
  });

  it('scales isotropically when shrinking below stroke bounds to preserve aspect ratio and visibility', () => {
    // Shrink width from 760 down to 300 while height stays 500
    const fitScale = computeStrokeFitScale(sampleStrokes, 300, 500);
    expect(fitScale).toBeCloseTo(300 / 400, 6);

    // Square of side 360 in world space remains an exact square in canvas space (no stretching!)
    const [x0, y0] = mapWorldToCanvasPoint([40, 60], fitScale);
    const [x1, y1] = mapWorldToCanvasPoint([400, 420], fitScale);
    expect(x1 - x0).toBeCloseTo(y1 - y0, 6);
    expect(x1).toBeLessThanOrEqual(300 + 1e-6);
    expect(y1).toBeLessThanOrEqual(500 + 1e-6);
  });

  it('maps pointer coordinates to world space and back with zero offset across rect offsets, sub-pixel widths, and fitScale', () => {
    const rect = { left: 612.5, top: 148.25, width: 590.5, height: 500.5 };
    const cssWidth = 591;
    const cssHeight = 501;

    for (const fitScale of [1, 0.75, 0.5]) {
      const clientX = rect.left + rect.width * 0.4;
      const clientY = rect.top + rect.height * 0.65;

      const world = mapClientToWorldPoint(
        clientX,
        clientY,
        rect,
        cssWidth,
        cssHeight,
        fitScale
      );
      const [renderedX, renderedY] = mapWorldToCanvasPoint(world, fitScale);

      expect(renderedX).toBeCloseTo(cssWidth * 0.4, 5);
      expect(renderedY).toBeCloseTo(cssHeight * 0.65, 5);
    }
  });

  it('clamps out-of-bounds pointer drags to the canvas boundary', () => {
    const rect = { left: 100, top: 50, width: 600, height: 400 };
    expect(mapClientToWorldPoint(50, 20, rect, 600, 400, 1)).toEqual([0, 0]);
    expect(mapClientToWorldPoint(900, 600, rect, 600, 400, 1)).toEqual([600, 400]);
  });

  it('computes effective stroke width proportionally with a safe 1px minimum', () => {
    expect(computeEffectiveStrokeWidth(2.25, 1)).toBe(2.25);
    expect(computeEffectiveStrokeWidth(20, 0.5)).toBe(10);
    expect(computeEffectiveStrokeWidth(2.25, 0.2)).toBe(1);
  });
});
