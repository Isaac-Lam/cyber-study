import React from 'react';
import { CheckSquare, Clock, PenTool, X } from 'lucide-react';
import type { PracticeMode } from '../../types/study';
import { PRACTICE_MODE_OPTIONS } from './customPracticeUtils';

export interface CustomManualSelectionBarProps {
  readonly selectedCount: number;
  readonly practiceMode: PracticeMode;
  readonly onPracticeModeChange: (mode: PracticeMode) => void;
  readonly onClearSelection: () => void;
  readonly onLaunchManual: () => void;
  readonly className?: string;
}

export const CustomManualSelectionBar: React.FC<CustomManualSelectionBarProps> = ({
  selectedCount,
  practiceMode,
  onPracticeModeChange,
  onClearSelection,
  onLaunchManual,
  className = '',
}) => {
  const canLaunch = selectedCount > 0;

  return (
    <section
      aria-label="手动点选组卷启动栏"
      className={`${
        canLaunch ? 'sticky bottom-[70px]' : ''
      } md:sticky md:bottom-4 z-30 no-print ${className}`}
    >
      <div className="stationery-sheet border-[1.5px] border-primary px-4 py-3 md:px-5 shadow-keycap-pine dark:shadow-keycap-dark flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center rounded-sm border border-primary/40 bg-highlighter-soft dark:bg-dark-highlighter-soft px-2.5 py-1 font-mono text-xs font-bold text-on-surface dark:text-highlighter tabular-nums">
              已点选 {selectedCount} 题
            </span>
            {canLaunch && (
              <button
                type="button"
                onClick={onClearSelection}
                className="inline-flex items-center gap-1 rounded-sm px-2 py-1 text-xs font-medium text-on-surface-variant dark:text-dark-on-surface-variant hover:text-warning transition-colors"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                清空已选
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="手动组卷作答模式"
            className="grid grid-cols-2 gap-1 rounded-md border border-surface-border dark:border-dark-surface-border bg-surface-muted/60 dark:bg-dark-surface-muted p-0.5"
          >
            {PRACTICE_MODE_OPTIONS.map((item) => {
              const active = practiceMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onPracticeModeChange(item.id)}
                  aria-pressed={active}
                  className={`inline-flex items-center justify-center gap-1 rounded-sm px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant dark:text-dark-on-surface-variant hover:text-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  {item.id === 'instant' ? (
                    <CheckSquare className="h-3 w-3 shrink-0" strokeWidth={1.5} />
                  ) : (
                    <Clock className="h-3 w-3 shrink-0" strokeWidth={1.5} />
                  )}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          disabled={!canLaunch}
          onClick={onLaunchManual}
          className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs md:text-sm font-bold ${
            canLaunch
              ? 'stationery-btn-primary'
              : 'rounded-md border border-surface-border dark:border-dark-surface-border bg-surface-muted dark:bg-dark-surface-muted text-on-surface-variant dark:text-dark-on-surface-variant cursor-not-allowed'
          }`}
        >
          <PenTool className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          <span className="tabular-nums">
            用已选 {selectedCount} 题开始刷题
          </span>
        </button>
      </div>
    </section>
  );
};

export default CustomManualSelectionBar;
