import React from 'react';
import {
  Clock,
  Eye,
  Focus,
  NotebookPen,
  Pause,
  Play,
  Printer,
  Send,
  Stamp,
  Minimize2,
} from 'lucide-react';
import type { PracticeMode } from '../../types/study';
import { formatDuration } from '../../hooks/useQuizTimer';
import { QuizSegmented } from './QuizSegmented';
import {
  FONT_SCALE_OPTIONS,
  PRACTICE_MODE_OPTIONS,
  type QuizFontScale,
} from './quizStudioConfig';

export interface QuizTopBarProps {
  readonly title: string;
  readonly practiceMode: PracticeMode;
  readonly onPracticeModeChange: (mode: PracticeMode) => void;
  readonly elapsedSeconds: number;
  readonly paused: boolean;
  readonly onTogglePause: () => void;
  readonly streak: number;
  readonly answeredCount: number;
  readonly totalCount: number;
  readonly progressPercent: number;
  readonly fontScale: QuizFontScale;
  readonly onFontScaleChange: (scale: QuizFontScale) => void;
  readonly scratchOpen: boolean;
  readonly onToggleScratch: () => void;
  readonly focusMode: boolean;
  readonly onToggleFocus: () => void;
  readonly submitted: boolean;
  readonly onRequestSubmit: () => void;
  readonly needsEyeBreak: boolean;
  readonly className?: string;
}

const TOOL_BTN =
  'inline-flex items-center gap-1.5 rounded-md border-[1.5px] px-2.5 py-1.5 text-xs font-semibold transition-colors';
const TOOL_BTN_IDLE =
  'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface dark:text-dark-on-surface hover:border-primary';
const TOOL_BTN_ACTIVE =
  'border-primary bg-highlighter-soft dark:bg-dark-highlighter-soft text-primary dark:text-highlighter font-bold';

export const QuizTopBar: React.FC<QuizTopBarProps> = ({
  title,
  practiceMode,
  onPracticeModeChange,
  elapsedSeconds,
  paused,
  onTogglePause,
  streak,
  answeredCount,
  totalCount,
  progressPercent,
  fontScale,
  onFontScaleChange,
  scratchOpen,
  onToggleScratch,
  focusMode,
  onToggleFocus,
  submitted,
  onRequestSubmit,
  needsEyeBreak,
  className = '',
}) => {
  const isInstant = practiceMode === 'instant';

  return (
    <section
      className={`stationery-sheet p-3 md:p-4 space-y-3 no-print ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-sm border border-primary/40 bg-primary-container dark:bg-dark-primary-container px-2.5 py-0.5 font-serif text-xs font-bold text-primary dark:text-on-primary">
            {title}
          </span>
          <span className="font-mono text-xs md:text-sm font-semibold text-on-surface dark:text-dark-on-surface tabular-nums">
            已作答 {answeredCount} / {totalCount} 题
          </span>
          {isInstant && !submitted && streak > 0 && (
            <span
              aria-live="polite"
              className="inline-flex items-center gap-1 rounded-sm border-[1.5px] border-success bg-success-container dark:bg-dark-success-container px-2 py-0.5 text-xs font-bold text-success animate-ink-fade"
            >
              <Stamp className="h-3.5 w-3.5" strokeWidth={1.5} />
              连对 <span className="font-mono tabular-nums">{streak}</span> 题
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-1 font-mono text-sm font-bold text-on-surface dark:text-dark-on-surface tabular-nums">
            <Clock className="h-3.5 w-3.5 text-primary dark:text-highlighter" strokeWidth={1.5} />
            <span>{formatDuration(elapsedSeconds)}</span>
          </div>
          {isInstant && !submitted && (
            <button
              type="button"
              onClick={onTogglePause}
              aria-pressed={paused}
              className={`${TOOL_BTN} ${paused ? TOOL_BTN_ACTIVE : TOOL_BTN_IDLE}`}
            >
              {paused ? (
                <Play className="h-3.5 w-3.5" strokeWidth={1.5} />
              ) : (
                <Pause className="h-3.5 w-3.5" strokeWidth={1.5} />
              )}
              {paused ? '继续' : '暂停'}
            </button>
          )}
          {submitted ? (
            <button
              type="button"
              onClick={() => window.print()}
              className="stationery-btn-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
            >
              <Printer className="h-3.5 w-3.5" strokeWidth={1.5} />
              打印本卷 (A4)
            </button>
          ) : (
            <button
              type="button"
              onClick={onRequestSubmit}
              className="stationery-btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-bold"
            >
              <Send className="h-3.5 w-3.5" strokeWidth={1.5} />
              交卷批改
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <QuizSegmented
          ariaLabel="练习模式"
          options={PRACTICE_MODE_OPTIONS.map((m) => ({
            id: m.id,
            label: m.label,
            title: m.hint,
          }))}
          value={practiceMode}
          onChange={onPracticeModeChange}
          disabled={submitted}
        />
        <QuizSegmented
          ariaLabel="字号"
          options={FONT_SCALE_OPTIONS.map((o) => ({ id: o.id, label: o.label }))}
          value={fontScale}
          onChange={onFontScaleChange}
        />
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleScratch}
            aria-pressed={scratchOpen}
            className={`${TOOL_BTN} ${scratchOpen ? TOOL_BTN_ACTIVE : TOOL_BTN_IDLE}`}
          >
            <NotebookPen className="h-3.5 w-3.5" strokeWidth={1.5} />
            演草纸
          </button>
          <button
            type="button"
            onClick={onToggleFocus}
            aria-pressed={focusMode}
            className={`${TOOL_BTN} ${focusMode ? TOOL_BTN_ACTIVE : TOOL_BTN_IDLE}`}
          >
            {focusMode ? (
              <Minimize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
            ) : (
              <Focus className="h-3.5 w-3.5" strokeWidth={1.5} />
            )}
            {focusMode ? '退出专注' : '专注模式'}
          </button>
        </div>
      </div>

      {/* Thin Flat Ruler Progress Bar */}
      <div className="h-1.5 w-full border border-surface-border dark:border-dark-surface-border bg-surface-muted/50 dark:bg-dark-surface-muted">
        <div
          className="h-full bg-primary dark:bg-success transition-all duration-300"
          style={{ width: `${submitted ? 100 : progressPercent}%` }}
        />
      </div>

      {needsEyeBreak && !submitted && (
        <div className="flex items-center gap-2 rounded-sm border border-primary/30 bg-primary-container/50 dark:bg-dark-primary-container/50 px-3 py-1.5 text-xs text-primary dark:text-on-primary">
          <Eye className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
          <span>护眼提醒：本次已专注答题满 15 分钟，建议远眺窗外休息 20 秒再继续作答。</span>
        </div>
      )}
    </section>
  );
};

export default QuizTopBar;
