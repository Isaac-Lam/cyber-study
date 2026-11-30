import React from 'react';
import { SUBJECT_EDITIONS } from '../data/curriculumData';
import type { DailyAccuracyPoint, SubjectId } from '../types/study';

export type TrendFilter = 'overall' | SubjectId;

export interface AccuracyTrendChartProps {
  readonly data: readonly DailyAccuracyPoint[];
  readonly selectedFilter: TrendFilter;
  readonly onFilterChange?: (filter: TrendFilter) => void;
  readonly compact?: boolean;
}

const FILTER_TABS: readonly { readonly id: TrendFilter; readonly label: string }[] = [
  { id: 'overall', label: '全科' },
  { id: 'chinese', label: SUBJECT_EDITIONS.chinese.name },
  { id: 'math', label: SUBJECT_EDITIONS.math.name },
  { id: 'english', label: SUBJECT_EDITIONS.english.name },
];

export const AccuracyTrendChart: React.FC<AccuracyTrendChartProps> = ({
  data,
  selectedFilter,
  onFilterChange,
  compact = false,
}) => {
  return (
    <div className="space-y-4">
      {onFilterChange && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <h3 className="font-serif text-base font-bold text-on-surface dark:text-dark-on-surface">
              近 7 天练习正确率
            </h3>
            <span className="font-mono text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
              / Accuracy Trend
            </span>
          </div>
          <div className="inline-flex rounded-md border border-surface-border dark:border-dark-surface-border bg-surface-muted/50 dark:bg-dark-surface-muted p-0.5">
            {FILTER_TABS.map((tab) => {
              const active = selectedFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onFilterChange(tab.id)}
                  className={`rounded-sm px-2.5 py-1 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant dark:text-dark-on-surface-variant hover:text-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Minimalist Editorial Vertical Bar Chart */}
      <div
        className={`grid grid-cols-7 items-end gap-3 sm:gap-5 border-b border-on-surface/20 dark:border-dark-on-surface/20 pb-2 pt-4 ${
          compact ? 'h-36' : 'h-48'
        }`}
      >
        {data.map((point, idx) => {
          const val = point[selectedFilter];
          const barHeight = val > 0 ? Math.max(12, val) : 6;
          const isLow = val > 0 && val < 85;
          const isLatest = idx === data.length - 1;
          const barColorClass =
            val === 0
              ? 'bg-surface-muted dark:bg-dark-surface-muted'
              : isLatest
                ? 'bg-primary'
                : isLow
                  ? 'bg-warning/85'
                  : 'bg-surface-border dark:bg-dark-surface-border';

          return (
            <div
              key={point.dateLabel}
              className="flex h-full flex-col items-center justify-end gap-1.5"
            >
              <span
                className={`font-mono text-[11px] font-semibold tabular-nums ${
                  isLow
                    ? 'text-warning'
                    : isLatest
                      ? 'text-primary'
                      : 'text-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                {val > 0 ? `${val}%` : '--'}
              </span>
              <div className="flex w-full max-w-[22px] flex-1 items-end">
                <div
                  className={`w-full rounded-t-sm transition-all duration-300 ${barColorClass}`}
                  style={{ height: `${barHeight}%` }}
                  title={`${point.dayLabel} 正确率：${val}%`}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Weekday Baseline Labels */}
      <div className="grid grid-cols-7 gap-3 sm:gap-5 text-center">
        {data.map((point, idx) => {
          const isLatest = idx === data.length - 1;
          return (
            <span
              key={point.dateLabel}
              className={`text-xs ${
                isLatest
                  ? 'font-bold text-primary'
                  : 'text-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              {isLatest ? '今天' : point.dayLabel}
            </span>
          );
        })}
      </div>
    </div>
  );
};

export default AccuracyTrendChart;
