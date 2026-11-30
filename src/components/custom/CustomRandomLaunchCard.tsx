import React from 'react';
import { CheckSquare, Clock, Shuffle } from 'lucide-react';
import { QUESTION_COUNTS } from '../../data/curriculumData';
import type { PracticeMode } from '../../types/study';
import { PRACTICE_MODE_OPTIONS } from './customPracticeUtils';

export interface CustomRandomLaunchCardProps {
  readonly filteredCount: number;
  readonly randomCount: 5 | 10 | 20;
  readonly practiceMode: PracticeMode;
  readonly onRandomCountChange: (count: 5 | 10 | 20) => void;
  readonly onPracticeModeChange: (mode: PracticeMode) => void;
  readonly onLaunchRandom: () => void;
  readonly className?: string;
}

export const CustomRandomLaunchCard: React.FC<CustomRandomLaunchCardProps> = ({
  filteredCount,
  randomCount,
  practiceMode,
  onRandomCountChange,
  onPracticeModeChange,
  onLaunchRandom,
  className = '',
}) => {
  const actualDrawCount = Math.min(randomCount, filteredCount);
  const canLaunch = filteredCount > 0;
  const activeModeMeta =
    PRACTICE_MODE_OPTIONS.find((m) => m.id === practiceMode) ??
    PRACTICE_MODE_OPTIONS[0];

  return (
    <aside className={`lg:sticky lg:top-24 ${className}`}>
      <div className="stationery-sheet relative p-5 space-y-5">
        <span className="absolute -top-2.5 right-4 rounded-sm border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2 py-0.5 font-mono text-[10px] tracking-wider text-on-surface-variant dark:text-dark-on-surface-variant">
          WORKFLOW · 随机抽练
        </span>

        <div className="border-b border-rule-divider dark:border-dark-rule-divider pb-3.5 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif text-lg font-bold text-on-surface dark:text-dark-on-surface">
              随机抽题开练
            </h2>
            <span className="rounded-sm border border-primary/35 bg-primary-container dark:bg-dark-primary-container px-2 py-0.5 font-mono text-[11px] font-semibold text-primary dark:text-on-primary tabular-nums">
              池内 {filteredCount} 题
            </span>
          </div>
          <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
            按上方筛选条件随机抽取组成新练习卷，适合每日快速抽测。
          </p>
        </div>

        {/* Draw Count Selector */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-on-surface dark:text-dark-on-surface">
              抽取题量
            </span>
            <span className="font-mono text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              实抽 {actualDrawCount} 题
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {QUESTION_COUNTS.map((cnt) => {
              const active = randomCount === cnt;
              return (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => onRandomCountChange(cnt)}
                  aria-pressed={active}
                  className={`rounded-md py-2.5 font-mono text-sm font-bold tabular-nums transition-all ${
                    active
                      ? 'border-[1.5px] border-primary-hover bg-primary text-on-primary'
                      : 'border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface dark:text-dark-on-surface hover:border-primary'
                  }`}
                >
                  {cnt} 题
                </button>
              );
            })}
          </div>
        </div>

        {/* Practice Mode Toggle */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-on-surface dark:text-dark-on-surface">
              批改与作答模式
            </span>
            <span className="text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
              {activeModeMeta.label}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {PRACTICE_MODE_OPTIONS.map((item) => {
              const active = practiceMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onPracticeModeChange(item.id)}
                  aria-pressed={active}
                  className={`flex items-center justify-center gap-1.5 rounded-md py-2.5 px-2 text-xs transition-all ${
                    active
                      ? 'border-[1.5px] border-primary bg-highlighter-soft dark:bg-dark-highlighter-soft font-bold text-on-surface dark:text-highlighter shadow-keycap-soft dark:shadow-keycap-dark'
                      : 'border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface dark:text-dark-on-surface hover:border-primary/60'
                  }`}
                >
                  {item.id === 'instant' ? (
                    <CheckSquare className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                  ) : (
                    <Clock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                  )}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
            {activeModeMeta.hint}
          </p>
        </div>

        {/* Launch CTA */}
        <button
          type="button"
          disabled={!canLaunch}
          onClick={onLaunchRandom}
          className={`w-full flex items-center justify-center gap-2 py-3 px-4 text-sm font-bold ${
            canLaunch
              ? 'stationery-btn-primary'
              : 'rounded-md border border-surface-border dark:border-dark-surface-border bg-surface-muted dark:bg-dark-surface-muted text-on-surface-variant dark:text-dark-on-surface-variant cursor-not-allowed'
          }`}
        >
          <Shuffle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          <span className="tabular-nums">
            {canLaunch
              ? `按筛选条件随机抽题开练 (${actualDrawCount} 题)`
              : '当前筛选无可抽题目'}
          </span>
        </button>
      </div>
    </aside>
  );
};

export default CustomRandomLaunchCard;
