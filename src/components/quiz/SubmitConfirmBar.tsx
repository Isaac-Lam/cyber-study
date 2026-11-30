import React from 'react';
import { AlertTriangle } from 'lucide-react';

export interface SubmitConfirmBarProps {
  readonly unansweredCount: number;
  readonly onJumpToUnanswered: () => void;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
  readonly className?: string;
}

export const SubmitConfirmBar: React.FC<SubmitConfirmBarProps> = ({
  unansweredCount,
  onJumpToUnanswered,
  onConfirm,
  onCancel,
  className = '',
}) => {
  const hasUnanswered = unansweredCount > 0;
  return (
    <div
      role="alertdialog"
      aria-label="交卷确认"
      className={`flex flex-wrap items-center justify-between gap-3 rounded-md border-[1.5px] border-warning bg-warning-container dark:bg-dark-warning-container px-4 py-3 animate-ink-fade no-print ${className}`}
    >
      <div className="flex items-center gap-2 text-sm font-semibold text-on-warning-container dark:text-on-surface">
        <AlertTriangle className="h-4 w-4 shrink-0 text-warning" strokeWidth={1.5} />
        {hasUnanswered ? (
          <span>
            还有 <span className="font-mono tabular-nums">{unansweredCount}</span> 题没有作答，确认交卷吗？
          </span>
        ) : (
          <span>全部题目都作答完毕，确认交卷请老师批改吗？</span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {hasUnanswered && (
          <button
            type="button"
            onClick={onJumpToUnanswered}
            className="stationery-btn-outline px-3 py-1.5 text-xs font-semibold"
          >
            跳转未答题
          </button>
        )}
        <button
          type="button"
          onClick={onCancel}
          className="stationery-btn-outline px-3 py-1.5 text-xs font-semibold"
        >
          再检查一下
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="stationery-btn-red px-3 py-1.5 text-xs font-bold"
        >
          {hasUnanswered ? '坚持交卷' : '确认交卷'}
        </button>
      </div>
    </div>
  );
};

export default SubmitConfirmBar;
