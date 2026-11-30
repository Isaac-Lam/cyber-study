import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eraser, Grid3x3, Grip, Pencil, PenTool, Trash2, Undo2, X } from 'lucide-react';
import type { ScratchPaper, ScratchStroke, ScratchTool } from './quizStudioConfig';

export interface ScratchpadCanvasProps {
  readonly strokes: readonly ScratchStroke[];
  readonly onStrokesChange: (next: readonly ScratchStroke[]) => void;
  readonly title: string;
  readonly onClose: () => void;
  readonly variant?: 'side' | 'drawer';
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
  width: number,
  colors: InkColors
): void {
  const pts = stroke.points;
  if (pts.length === 0) return;
  const color = stroke.tool === 'red' ? colors.red : colors.pencil;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = STROKE_WIDTH[stroke.tool];
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.globalCompositeOperation = stroke.tool === 'eraser' ? 'destination-out' : 'source-over';

  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0][0] * width, pts[0][1] * width, STROKE_WIDTH[stroke.tool] / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(pts[0][0] * width, pts[0][1] * width);
    for (let i = 1; i < pts.length - 1; i++) {
      const midX = ((pts[i][0] + pts[i + 1][0]) / 2) * width;
      const midY = ((pts[i][1] + pts[i + 1][1]) / 2) * width;
      ctx.quadraticCurveTo(pts[i][0] * width, pts[i][1] * width, midX, midY);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last[0] * width, last[1] * width);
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
  const strokesRef = useRef<readonly ScratchStroke[]>(strokes);

  const [tool, setTool] = useState<ScratchTool>('pencil');
  const [paper, setPaper] = useState<ScratchPaper>('grid');
  const [size, setSize] = useState<{ readonly w: number; readonly h: number }>({ w: 0, h: 0 });
  const [themeTick, setThemeTick] = useState(0);

  useEffect(() => {
    strokesRef.current = strokes;
    inkDirtyRef.current = true;
  }, [strokes]);

  useEffect(() => {
    bgDirtyRef.current = true;
    inkDirtyRef.current = true;
  }, [size, paper, themeTick]);

  // Track container size
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const apply = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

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
    if (!canvas || size.w === 0 || size.h === 0) return;
    const dpr = window.devicePixelRatio || 1;
    const pxW = Math.round(size.w * dpr);
    const pxH = Math.round(size.h * dpr);
    if (canvas.width !== pxW || canvas.height !== pxH) {
      canvas.width = pxW;
      canvas.height = pxH;
      bgDirtyRef.current = true;
      inkDirtyRef.current = true;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const colors = readColors();

    // Cached paper + grid/dot layer (only redrawn on resize, paper toggle, or theme flip)
    let bg = bgLayerRef.current;
    if (!bg) {
      bg = document.createElement('canvas');
      bgLayerRef.current = bg;
      bgDirtyRef.current = true;
    }
    if (bg.width !== pxW || bg.height !== pxH) {
      bg.width = pxW;
      bg.height = pxH;
      bgDirtyRef.current = true;
    }
    if (bgDirtyRef.current) {
      const bgCtx = bg.getContext('2d');
      if (bgCtx) {
        bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        bgCtx.clearRect(0, 0, size.w, size.h);
        bgCtx.fillStyle = colors.paper;
        bgCtx.fillRect(0, 0, size.w, size.h);

        bgCtx.save();
        bgCtx.strokeStyle = colors.grid;
        bgCtx.fillStyle = colors.grid;
        bgCtx.lineWidth = 1;
        if (paper === 'grid') {
          bgCtx.beginPath();
          for (let x = GRID_STEP; x < size.w; x += GRID_STEP) {
            bgCtx.moveTo(Math.round(x) + 0.5, 0);
            bgCtx.lineTo(Math.round(x) + 0.5, size.h);
          }
          for (let y = GRID_STEP; y < size.h; y += GRID_STEP) {
            bgCtx.moveTo(0, Math.round(y) + 0.5);
            bgCtx.lineTo(size.w, Math.round(y) + 0.5);
          }
          bgCtx.stroke();
        } else {
          for (let x = GRID_STEP; x < size.w; x += GRID_STEP) {
            for (let y = GRID_STEP; y < size.h; y += GRID_STEP) {
              bgCtx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
            }
          }
        }
        bgCtx.restore();
      }
      bgDirtyRef.current = false;
    }

    // Cached committed ink layer (only redrawn when strokes, size, or theme changes)
    let ink = inkLayerRef.current;
    if (!ink) {
      ink = document.createElement('canvas');
      inkLayerRef.current = ink;
      inkDirtyRef.current = true;
    }
    if (ink.width !== pxW || ink.height !== pxH) {
      ink.width = pxW;
      ink.height = pxH;
      inkDirtyRef.current = true;
    }
    const inkCtx = ink.getContext('2d');
    if (!inkCtx) return;
    if (inkDirtyRef.current) {
      inkCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      inkCtx.clearRect(0, 0, size.w, size.h);
      for (const stroke of strokesRef.current) {
        drawStroke(inkCtx, stroke, size.w, colors);
      }
      inkDirtyRef.current = false;
    }

    // Composite cached paper + committed ink, then draw only the active draft stroke
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.w, size.h);
    ctx.drawImage(bg, 0, 0, size.w, size.h);
    if (draftRef.current) {
      if (draftRef.current.tool === 'eraser') {
        // Eraser draft must punch through ink without punching through paper
        drawStroke(inkCtx, draftRef.current, size.w, colors);
        inkDirtyRef.current = true;
        ctx.drawImage(ink, 0, 0, size.w, size.h);
      } else {
        ctx.drawImage(ink, 0, 0, size.w, size.h);
        drawStroke(ctx, draftRef.current, size.w, colors);
      }
    } else {
      ctx.drawImage(ink, 0, 0, size.w, size.h);
    }
  }, [size, paper, readColors]);

  useEffect(() => {
    redraw();
  }, [redraw, strokes, themeTick]);

  const toPoint = (e: React.PointerEvent<HTMLCanvasElement>): readonly [number, number] => {
    const rect = e.currentTarget.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    return [(e.clientX - rect.left) / width, (e.clientY - rect.top) / width];
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (activePointerRef.current !== null) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointerRef.current = e.pointerId;
    draftRef.current = { tool, points: [toPoint(e)] };
    redraw();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerRef.current !== e.pointerId || !draftRef.current) return;
    const native = e.nativeEvent;
    const batch =
      typeof native.getCoalescedEvents === 'function' ? native.getCoalescedEvents() : [];
    const rect = e.currentTarget.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const source: readonly { clientX: number; clientY: number }[] =
      batch.length > 0 ? batch : [e];
    const added = source.map(
      (p) =>
        [(p.clientX - rect.left) / width, (p.clientY - rect.top) / width] as const
    );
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

  return (
    <section
      aria-label="演草纸"
      className={`stationery-sheet flex min-h-0 flex-col overflow-hidden no-print ${
        variant === 'drawer' ? 'rounded-b-none border-b-0' : ''
      } ${className}`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-rule-divider dark:border-dark-rule-divider px-3 py-2">
        <h2 className="font-serif text-sm font-bold text-primary dark:text-highlighter">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="收起演草纸"
          className="flex h-7 w-7 items-center justify-center rounded-md border border-surface-border dark:border-dark-surface-border text-on-surface dark:text-dark-on-surface hover:border-primary"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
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

      <div ref={wrapRef} className="relative min-h-[240px] flex-1">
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
