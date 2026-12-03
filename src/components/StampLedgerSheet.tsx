import React, { useMemo, useState } from 'react';
import { Stamp } from 'lucide-react';
import { SUBJECT_EDITIONS } from '../data/curriculumData';
import type { ExamRecord } from '../types/study';
import {
  buildStampLedger,
  STAMP_META_MAP,
  type ActiveStampGrade,
} from '../utils/stampLedger';
import { HankoStamp } from './HankoStamp';

export interface StampLedgerSheetProps {
  readonly id?: string;
  readonly records: readonly ExamRecord[];
  readonly dailyGoal?: number;
  readonly className?: string;
}

const LEGEND_ORDER: readonly ActiveStampGrade[] = [
  'perfect',
  'excellent',
  'diligent',
  'practiced',
];

const LEGEND_BADGE_CLASS: Readonly<Record<ActiveStampGrade, string>> = {
  perfect:
    'border-warning text-warning dark:border-dark-warning dark:text-dark-warning bg-warning-container/70 dark:bg-dark-warning-container/75',
  excellent:
    'border-success text-success dark:border-dark-success dark:text-dark-success bg-success-container/70 dark:bg-dark-success-container/75',
  diligent:
    'border-primary text-primary dark:border-dark-success/80 dark:text-dark-success bg-primary-container/70 dark:bg-dark-primary-container/80',
  practiced:
    'border-on-surface-variant/50 text-on-surface-variant dark:border-dark-on-surface-variant/60 dark:text-dark-on-surface-variant bg-surface-muted/50 dark:bg-dark-surface-muted/65',
};

function formatModeLabel(mode: ExamRecord['mode'], isDailyChallenge?: boolean): string {
  if (isDailyChallenge) return '今日5题';
  if (mode === 'mistake-retry') return '错题订正';
  if (mode === 'custom') return '自选刷题';
  return '同步练习';
}

export const StampLedgerSheet: React.FC<StampLedgerSheetProps> = ({
  id = 'stamp-ledger',
  records,
  dailyGoal,
  className = '',
}) => {
  const ledger = useMemo(
    () => buildStampLedger(records, { days: 28, dailyGoal }),
    [records, dailyGoal]
  );

  const defaultSelectedKey = useMemo(() => {
    for (let i = ledger.cells.length - 1; i >= 0; i -= 1) {
      if (ledger.cells[i].stamp !== 'empty') {
        return ledger.cells[i].dateKey;
      }
    }
    return ledger.todayKey;
  }, [ledger]);

  const [selectedDateKey, setSelectedDateKey] = useState<string>(defaultSelectedKey);

  const activeCell = useMemo(
    () =>
      ledger.cells.find((c) => c.dateKey === selectedDateKey) ??
      ledger.cells.find((c) => c.dateKey === defaultSelectedKey) ??
      ledger.cells[ledger.cells.length - 1],
    [ledger.cells, selectedDateKey, defaultSelectedKey]
  );

  const visibleSessions = activeCell ? activeCell.sessions.slice(0, 3) : [];
  const hiddenSessionCount = activeCell
    ? Math.max(0, activeCell.sessions.length - visibleSessions.length)
    : 0;

  return (
    <section
      id={id}
      aria-labelledby="stamp-ledger-heading"
      className={`stationery-sheet stamp-ledger-sheet p-4 sm:p-5 md:p-6 space-y-4 ${className}`}
    >
      {/* Header Row + Stamp Legend */}
      <div className="flex flex-col gap-3 border-b border-rule-divider dark:border-dark-rule-divider pb-3.5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Stamp
              className="h-4 w-4 text-warning dark:text-dark-warning shrink-0"
              strokeWidth={1.5}
            />
            <h2
              id="stamp-ledger-heading"
              className="font-serif text-base font-bold text-on-surface dark:text-dark-on-surface"
            >
              28 天练习集章卡
            </h2>
            <span className="rounded-sm border border-primary/35 bg-primary-container dark:bg-dark-primary-container px-2 py-0.5 font-mono text-[11px] font-semibold text-primary dark:text-on-primary tabular-nums">
              已盖章 {ledger.stampedDays} / 28 天
            </span>
          </div>
          <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
            按每日最高表现自动落章 · 点击或键盘聚焦任意印槽查看当日归档明细
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
          {LEGEND_ORDER.map((grade) => {
            const meta = STAMP_META_MAP[grade];
            return (
              <span
                key={grade}
                title={meta.shortRule}
                className="inline-flex items-center gap-1.5"
              >
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-[3px] border font-serif text-[11px] font-black leading-none ${LEGEND_BADGE_CLASS[grade]}`}
                >
                  {meta.glyph}
                </span>
                <span>{meta.label}</span>
                <span className="font-mono font-semibold tabular-nums text-on-surface dark:text-dark-on-surface">
                  {ledger.counts[grade]}
                </span>
              </span>
            );
          })}
        </div>
      </div>

      {/* 4×7 Loose-Leaf Grid */}
      <div
        role="group"
        aria-label="近 28 天练习集章网格"
        className="grid grid-cols-7 border-t border-l border-rule-divider dark:border-dark-rule-divider"
      >
        {ledger.cells.map((cell) => {
          const isSelected = activeCell?.dateKey === cell.dateKey;
          return (
            <button
              key={cell.dateKey}
              type="button"
              aria-label={cell.ariaLabel}
              aria-pressed={isSelected}
              onClick={() => setSelectedDateKey(cell.dateKey)}
              onFocus={() => setSelectedDateKey(cell.dateKey)}
              className={`group relative flex flex-col items-center justify-between gap-1.5 border-r border-b border-rule-divider dark:border-dark-rule-divider px-0.5 py-2 sm:px-2 sm:py-3 text-center transition-colors focus:outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-primary dark:focus-visible:ring-dark-success ${
                isSelected
                  ? 'bg-highlighter-soft/80 dark:bg-dark-highlighter-soft/75'
                  : 'bg-surface dark:bg-dark-surface hover:bg-background/80 dark:hover:bg-dark-surface-muted/70'
              }`}
            >
              <div className="flex items-center justify-center gap-1 font-mono text-[10px] leading-none tabular-nums">
                <span
                  className={
                    cell.isToday
                      ? 'font-bold text-primary dark:text-dark-success'
                      : 'text-on-surface-variant dark:text-dark-on-surface-variant'
                  }
                >
                  {cell.dayOfMonth === 1 || cell.isToday
                    ? cell.monthDayLabel
                    : String(cell.dayOfMonth).padStart(2, '0')}
                </span>
                {cell.isToday && (
                  <span className="hidden sm:inline rounded-sm border border-primary/40 dark:border-dark-success/50 px-1 py-[1px] text-[9px] font-bold text-primary dark:text-dark-success">
                    今
                  </span>
                )}
              </div>

              <HankoStamp
                stamp={cell.stamp}
                tiltDeg={cell.tiltDeg}
                size="md"
                animateDrop={cell.isToday && cell.stamp !== 'empty'}
              />

              <span className="font-mono text-[10px] leading-none text-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {cell.totalQuestions > 0 ? `${cell.totalQuestions}题` : '—'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Fixed-Height Mono Archive Slip (CLS = 0) */}
      <div
        aria-live="polite"
        className="h-[100px] sm:h-[78px] overflow-hidden border-t border-rule-divider dark:border-dark-rule-divider pt-3 font-mono text-xs tabular-nums flex flex-col justify-between"
      >
        {activeCell && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="font-bold text-on-surface dark:text-dark-on-surface">
                  {activeCell.dateKey} · {activeCell.weekdayLabel}
                </span>
                <span
                  className={`rounded-sm border px-1.5 py-0.5 text-[11px] font-bold leading-none ${
                    activeCell.stamp === 'empty'
                      ? 'border-dashed border-surface-border dark:border-dark-surface-border text-on-surface-variant dark:text-dark-on-surface-variant'
                      : LEGEND_BADGE_CLASS[activeCell.stamp]
                  }`}
                >
                  {activeCell.stamp === 'empty'
                    ? '空印槽'
                    : `「${activeCell.glyph}」${activeCell.stampLabel}`}
                </span>
              </div>

              <div className="flex items-center gap-3 text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                <span>
                  题量{' '}
                  <strong className="text-on-surface dark:text-dark-on-surface">
                    {activeCell.totalQuestions}
                  </strong>
                </span>
                <span>
                  正确率{' '}
                  <strong
                    className={
                      activeCell.accuracy !== null && activeCell.accuracy >= 80
                        ? 'text-success dark:text-dark-success'
                        : 'text-on-surface dark:text-dark-on-surface'
                    }
                  >
                    {activeCell.accuracy !== null ? `${activeCell.accuracy}%` : '--'}
                  </strong>
                </span>
                <span>
                  场次{' '}
                  <strong className="text-on-surface dark:text-dark-on-surface">
                    {activeCell.sessionCount}
                  </strong>
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 overflow-hidden whitespace-nowrap text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
              {visibleSessions.length === 0 ? (
                <span className="truncate">
                  当日暂无归档答卷，完成任意练习或今日 5 题微挑战即可落章归档。
                </span>
              ) : (
                <>
                  {visibleSessions.map((s) => (
                    <span
                      key={s.id}
                      className="inline-flex items-center gap-1 rounded-sm border border-surface-border dark:border-dark-surface-border bg-background/70 dark:bg-dark-surface-muted/70 px-1.5 py-0.5 text-on-surface dark:text-dark-on-surface shrink-0"
                    >
                      <span>{s.isDailyChallenge ? '今日微挑战' : SUBJECT_EDITIONS[s.subject].name}</span>
                      <span className="text-on-surface-variant dark:text-dark-on-surface-variant">
                        ·{formatModeLabel(s.mode, s.isDailyChallenge)}
                      </span>
                      <span className="font-bold text-warning dark:text-dark-warning">
                        {s.score}分
                      </span>
                      <span className="text-on-surface-variant dark:text-dark-on-surface-variant">
                        ({s.correctCount}/{s.totalCount})
                      </span>
                    </span>
                  ))}
                  {hiddenSessionCount > 0 && (
                    <span className="shrink-0 font-semibold text-primary dark:text-dark-success">
                      +{hiddenSessionCount} 场
                    </span>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
};

export default StampLedgerSheet;
