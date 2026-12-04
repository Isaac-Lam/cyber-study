import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Eraser,
  Grid3x3,
  Grip,
  Maximize2,
  Minimize2,
  Pencil,
  PenTool,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type { ScratchPaper, ScratchStroke, ScratchTool } from './quizStudioConfig';
import {
  computeCanvasMetrics,
  computeEffectiveStrokeWidth,
  computeStrokeFitScale,
  mapClientToWorldPoint,
  mapWorldToCanvasPoint,
  normalizeDpr,
  type ScratchpadWidthMode,
} from './scratchpadGeometry';

export interface ScratchpadCanvasProps {
  readonly strokes: readonly ScratchStroke[];
  readonly onStrokesChange: (next: readonly ScratchStroke[]) => void;
  readonly title: string;
  readonly onClose: () => void;
  readonly variant?: 'side' | 'drawer';
  readonly widthMode?: ScratchpadWidthMode;
  readonly onToggleWidthMode?: () => void;
  readonly className?: string;
}

interface InkColors {
  readonly paper: string;
  readonly grid: string;
  readonly pencil: string;
  readonly red: string;
}

const GRID_STEP = 24;
const STROKE_WIDTH: Readonly<Record<ScratchTool, number>> = {
  pencil: 2.25,
  red: 2.75,
  eraser: 20,
};

const TOOL_DEFS: readonly {
  readonly id: ScratchTool;
  readonly label: string;
}[] = [
  { id: 'pencil', label: '铅笔' },
  { id: 'red', label: '红笔' },
  { id: 'eraser', label: '橡皮' },
];

function drawStroke(
  ctx: CanvasRenderingContext2D,
  stroke: ScratchStroke,
  fitScale: number,
  colors: InkColors
): void {
  const pts = stroke.points;
  if (pts.length === 0) return;
  const color = stroke.tool === 'red' ? colors.red : colors.pencil;
  const lineWidth = computeEffectiveStrokeWidth(STROKE_WIDTH[stroke.tool], fitScale);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.globalCompositeOperation = stroke.tool === 'eraser' ? 'destination-out' : 'source-over';

  if (pts.length === 1) {
    const [x, y] = mapWorldToCanvasPoint(pts[0], fitScale);
    ctx.beginPath();
    ctx.arc(x, y, lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const [startX, startY] = mapWorldToCanvasPoint(pts[0], fitScale);
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    for (let i = 1; i < pts.length - 1; i++) {
      const [currX, currY] = mapWorldToCanvasPoint(pts[i], fitScale);
      const [nextX, nextY] = mapWorldToCanvasPoint(pts[i + 1], fitScale);
      const midX = (currX + nextX) / 2;
      const midY = (currY + nextY) / 2;
      ctx.quadraticCurveTo(currX, currY, midX, midY);
    }
    const [lastX, lastY] = mapWorldToCanvasPoint(pts[pts.length - 1], fitScale);
    ctx.lineTo(lastX, lastY);
    ctx.stroke();
  }
  ctx.restore();
}

export const ScratchpadCanvas: React.FC<ScratchpadCanvasProps> = ({
  strokes,
  onStrokesChange,
  title,
  onClose,
  variant = 'side',
  widthMode = 'wide',
  onToggleWidthMode,
  className = '',
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgLayerRef = useRef<HTMLCanvasElement | null>(null);
  const inkLayerRef = useRef<HTMLCanvasElement | null>(null);
  const bgDirtyRef = useRef<boolean>(true);
  const inkDirtyRef = useRef<boolean>(true);
  const paperProbeRef = useRef<HTMLSpanElement | null>(null);
  const gridProbeRef = useRef<HTMLSpanElement | null>(null);
  const pencilProbeRef = useRef<HTMLSpanElement | null>(null);
  const redProbeRef = useRef<HTMLSpanElement | null>(null);
  const draftRef = useRef<ScratchStroke | null>(null);
  const activePointerRef = useRef<number | null>(null);
  const activeFitScaleRef = useRef<number>(1);
  const strokesRef = useRef<readonly ScratchStroke[]>(strokes);

  const [tool, setTool] = useState<ScratchTool>('pencil');
  const [paper, setPaper] = useState<ScratchPaper>('grid');
  const [size, setSize] = useState<{ readonly w: number; readonly h: number }>({ w: 0, h: 0 });
  const [dpr, setDpr] = useState<number>(() =>
    normalizeDpr(typeof window !== 'undefined' ? window.devicePixelRatio : 1)
  );
  const [themeTick, setThemeTick] = useState(0);

  useEffect(() => {
    strokesRef.current = strokes;
    inkDirtyRef.current = true;
  }, [strokes]);

  useEffect(() => {
    bgDirtyRef.current = true;
    inkDirtyRef.current = true;
  }, [size, dpr, paper, themeTick]);

  // Track container size smoothly via ResizeObserver
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const apply = () => {
      const rect = el.getBoundingClientRect();
      const nextW = Math.max(0, Math.round(rect.width || el.clientWidth));
      const nextH = Math.max(0, Math.round(rect.height || el.clientHeight));
      setSize((prev) =>
        prev.w === nextW && prev.h === nextH ? prev : { w: nextW, h: nextH }
      );
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Track devicePixelRatio changes (browser zoom or moving between monitors)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncDpr = () => {
      const next = normalizeDpr(window.devicePixelRatio);
      setDpr((prev) => (prev === next ? prev : next));
    };
    window.addEventListener('resize', syncDpr);
    const mq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia(`(resolution: ${dpr}dppx)`)
        : null;
    if (mq && typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', syncDpr);
    }
    return () => {
      window.removeEventListener('resize', syncDpr);
      if (mq && typeof mq.removeEventListener === 'function') {
        mq.removeEventListener('change', syncDpr);
      }
    };
  }, [dpr]);

  // Re-resolve ink colors when the light/dark theme class flips
  useEffect(() => {
    const observer = new MutationObserver(() => setThemeTick((n) => n + 1));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => observer.disconnect();
  }, []);

  const readColors = useCallback((): InkColors => {
    const bg = (el: HTMLElement | null) =>
      el ? window.getComputedStyle(el).backgroundColor : 'Canvas';
    const fg = (el: HTMLElement | null) =>
      el ? window.getComputedStyle(el).color : 'CanvasText';
    return {
      paper: bg(paperProbeRef.current),
      grid: fg(gridProbeRef.current),
      pencil: fg(pencilProbeRef.current),
      red: fg(redProbeRef.current),
    };
  }, []);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    const metrics = computeCanvasMetrics(size.w, size.h, dpr);
    if (!canvas || metrics.pixelWidth === 0 || metrics.pixelHeight === 0) return;

    const { cssWidth, cssHeight, pixelWidth, pixelHeight, scaleX, scaleY } = metrics;
    const fitScale =
      activePointerRef.current !== null
        ? activeFitScaleRef.current
        : computeStrokeFitScale(strokesRef.current, cssWidth, cssHeight);

    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
      bgDirtyRef.current = true;
      inkDirtyRef.current = true;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const colors = readColors();

    // Cached paper + grid/dot layer (only redrawn on resize, DPR change, paper toggle, or theme flip)
    let bg = bgLayerRef.current;
    if (!bg) {
      bg = document.createElement('canvas');
      bgLayerRef.current = bg;
      bgDirtyRef.current = true;
    }
    if (bg.width !== pixelWidth || bg.height !== pixelHeight) {
      bg.width = pixelWidth;
      bg.height = pixelHeight;
      bgDirtyRef.current = true;
    }
    if (bgDirtyRef.current) {
      const bgCtx = bg.getContext('2d');
      if (bgCtx) {
        bgCtx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
        bgCtx.clearRect(0, 0, cssWidth, cssHeight);
        bgCtx.fillStyle = colors.paper;
        bgCtx.fillRect(0, 0, cssWidth, cssHeight);

        bgCtx.save();
        bgCtx.strokeStyle = colors.grid;
        bgCtx.fillStyle = colors.grid;
        bgCtx.lineWidth = 1;
        if (paper === 'grid') {
          bgCtx.beginPath();
          for (let x = GRID_STEP; x < cssWidth; x += GRID_STEP) {
            bgCtx.moveTo(Math.round(x) + 0.5, 0);
            bgCtx.lineTo(Math.round(x) + 0.5, cssHeight);
          }
          for (let y = GRID_STEP; y < cssHeight; y += GRID_STEP) {
            bgCtx.moveTo(0, Math.round(y) + 0.5);
            bgCtx.lineTo(cssWidth, Math.round(y) + 0.5);
          }
          bgCtx.stroke();
        } else {
          for (let x = GRID_STEP; x < cssWidth; x += GRID_STEP) {
            for (let y = GRID_STEP; y < cssHeight; y += GRID_STEP) {
              bgCtx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
            }
          }
        }
        bgCtx.restore();
      }
      bgDirtyRef.current = false;
    }

    // Cached committed ink layer (redrawn when strokes, size, DPR, or theme changes)
    let ink = inkLayerRef.current;
    if (!ink) {
      ink = document.createElement('canvas');
      inkLayerRef.current = ink;
      inkDirtyRef.current = true;
    }
    if (ink.width !== pixelWidth || ink.height !== pixelHeight) {
      ink.width = pixelWidth;
      ink.height = pixelHeight;
      inkDirtyRef.current = true;
    }
    const inkCtx = ink.getContext('2d');
    if (!inkCtx) return;
    if (inkDirtyRef.current) {
      inkCtx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
      inkCtx.clearRect(0, 0, cssWidth, cssHeight);
      for (const stroke of strokesRef.current) {
        drawStroke(inkCtx, stroke, fitScale, colors);
      }
      inkDirtyRef.current = false;
    }

    // Exact 1:1 backing-pixel blit for cached layers (zero fractional DPR resampling blur)
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pixelWidth, pixelHeight);
    ctx.drawImage(bg, 0, 0);

    if (draftRef.current) {
      if (draftRef.current.tool === 'eraser') {
        // Eraser draft punches through ink without punching through paper
        inkCtx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
        drawStroke(inkCtx, draftRef.current, fitScale, colors);
        inkDirtyRef.current = true;
        ctx.drawImage(ink, 0, 0);
      } else {
        ctx.drawImage(ink, 0, 0);
        ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
        drawStroke(ctx, draftRef.current, fitScale, colors);
      }
    } else {
      ctx.drawImage(ink, 0, 0);
    }
  }, [size, dpr, paper, readColors]);

  useEffect(() => {
    redraw();
  }, [redraw, strokes, themeTick]);

  const mapPointer = (
    clientX: number,
    clientY: number,
    rect: DOMRect,
    fitScale: number
  ): readonly [number, number] => {
    const cssW = size.w > 0 ? size.w : rect.width;
    const cssH = size.h > 0 ? size.h : rect.height;
    return mapClientToWorldPoint(clientX, clientY, rect, cssW, cssH, fitScale);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (activePointerRef.current !== null) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointerRef.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    const cssW = size.w > 0 ? size.w : rect.width;
    const cssH = size.h > 0 ? size.h : rect.height;
    const fitScale = computeStrokeFitScale(strokesRef.current, cssW, cssH);
    activeFitScaleRef.current = fitScale;
    draftRef.current = {
      tool,
      points: [mapPointer(e.clientX, e.clientY, rect, fitScale)],
    };
    redraw();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerRef.current !== e.pointerId || !draftRef.current) return;
    const native = e.nativeEvent;
    const batch =
      typeof native.getCoalescedEvents === 'function' ? native.getCoalescedEvents() : [];
    const rect = e.currentTarget.getBoundingClientRect();
    const fitScale = activeFitScaleRef.current;
    const source: readonly { clientX: number; clientY: number }[] =
      batch.length > 0 ? batch : [e];
    const added = source.map((p) => mapPointer(p.clientX, p.clientY, rect, fitScale));
    draftRef.current = {
      tool: draftRef.current.tool,
      points: [...draftRef.current.points, ...added],
    };
    redraw();
  };

  const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    activePointerRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const draft = draftRef.current;
    draftRef.current = null;
    if (draft) {
      onStrokesChange([...strokesRef.current, draft]);
    } else {
      redraw();
    }
  };

  const handleUndo = () => {
    if (strokes.length === 0) return;
    onStrokesChange(strokes.slice(0, -1));
  };

  const handleClear = () => {
    if (strokes.length === 0) return;
    onStrokesChange([]);
  };

  const toolButtonClass = (id: ScratchTool): string => {
    const active = tool === id;
    if (active && id === 'red') {
      return 'border-warning bg-warning-container dark:bg-dark-warning-container text-warning font-bold';
    }
    if (active) {
      return 'border-primary bg-highlighter-soft dark:bg-dark-highlighter-soft text-primary dark:text-highlighter font-bold';
    }
    return 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface dark:text-dark-on-surface hover:border-primary';
  };

  const iconFor = (id: ScratchTool) => {
    if (id === 'pencil') return <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />;
    if (id === 'red') return <PenTool className="h-3.5 w-3.5" strokeWidth={1.5} />;
    return <Eraser className="h-3.5 w-3.5" strokeWidth={1.5} />;
  };

  const isExpanded = widthMode === 'expanded';

  return (
    <section
      aria-label="演草纸"
      className={`stationery-sheet flex min-h-0 min-w-0 max-w-full flex-col overflow-hidden no-print ${
        variant === 'drawer' ? 'rounded-b-none border-b-0' : ''
      } ${className}`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-rule-divider dark:border-dark-rule-divider px-3 py-2">
        <h2 className="truncate font-serif text-sm font-bold text-primary dark:text-highlighter">
          {title}
        </h2>
        <div className="flex items-center gap-1.5 shrink-0">
          {variant === 'side' && onToggleWidthMode && (
            <button
              type="button"
              onClick={onToggleWidthMode}
              aria-pressed={isExpanded}
              aria-label={isExpanded ? '恢复标准宽幅演草纸' : '切换超宽演草纸'}
              title={isExpanded ? '恢复标准宽幅' : '切换超宽演算区'}
              className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs font-semibold transition-colors ${
                isExpanded
                  ? 'border-primary bg-highlighter-soft dark:bg-dark-highlighter-soft text-primary dark:text-highlighter'
                  : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface dark:text-dark-on-surface hover:border-primary'
              }`}
            >
              {isExpanded ? (
                <Minimize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              )}
              <span>{isExpanded ? '标准宽' : '超宽'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="收起演草纸"
            className="flex h-7 w-7 items-center justify-center rounded-md border border-surface-border dark:border-dark-surface-border text-on-surface dark:text-dark-on-surface hover:border-primary"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-b border-rule-divider dark:border-dark-rule-divider px-3 py-2">
        {TOOL_DEFS.map((def) => (
          <button
            key={def.id}
            type="button"
            aria-pressed={tool === def.id}
            onClick={() => setTool(def.id)}
            className={`inline-flex items-center gap-1 rounded-md border-[1.5px] px-2.5 py-1 text-xs font-semibold transition-colors ${toolButtonClass(def.id)}`}
          >
            {iconFor(def.id)}
            {def.label}
          </button>
        ))}
        <span className="mx-1 h-5 w-px bg-rule-divider dark:bg-dark-rule-divider" aria-hidden="true" />
        <button
          type="button"
          onClick={handleUndo}
          disabled={strokes.length === 0}
          className="inline-flex items-center gap-1 rounded-md border-[1.5px] border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2.5 py-1 text-xs font-semibold text-on-surface dark:text-dark-on-surface hover:border-primary disabled:opacity-40"
        >
          <Undo2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          撤销
        </button>
        <button
          type="button"
          onClick={handleClear}
          disabled={strokes.length === 0}
          className="inline-flex items-center gap-1 rounded-md border-[1.5px] border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2.5 py-1 text-xs font-semibold text-warning hover:border-warning disabled:opacity-40"
        >
          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          清空
        </button>
        <button
          type="button"
          onClick={() => setPaper((p) => (p === 'grid' ? 'dot' : 'grid'))}
          aria-label={paper === 'grid' ? '切换为点阵纸' : '切换为方格纸'}
          title={paper === 'grid' ? '切换为点阵纸' : '切换为方格纸'}
          className="ml-auto inline-flex h-7 w-7 items-center justify-center rounded-md border-[1.5px] border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface-variant dark:text-dark-on-surface-variant hover:border-primary"
        >
          {paper === 'grid' ? (
            <Grip className="h-3.5 w-3.5" strokeWidth={1.5} />
          ) : (
            <Grid3x3 className="h-3.5 w-3.5" strokeWidth={1.5} />
          )}
        </button>
      </div>

      <div ref={wrapRef} className="relative min-h-[260px] flex-1 w-full overflow-hidden">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="方格演草纸，可用手指或鼠标书写"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className={`absolute inset-0 h-full w-full touch-none select-none ${
            tool === 'eraser' ? 'cursor-cell' : 'cursor-crosshair'
          }`}
        />
        {/* Theme colour probes: resolve Tailwind tokens for canvas drawing */}
        <span ref={paperProbeRef} aria-hidden="true" className="hidden bg-surface dark:bg-dark-surface" />
        <span ref={gridProbeRef} aria-hidden="true" className="hidden text-surface-border dark:text-dark-surface-border" />
        <span ref={pencilProbeRef} aria-hidden="true" className="hidden text-on-surface dark:text-dark-on-surface" />
        <span ref={redProbeRef} aria-hidden="true" className="hidden text-warning dark:text-warning" />
      </div>
    </section>
  );
};

export default ScratchpadCanvas;
