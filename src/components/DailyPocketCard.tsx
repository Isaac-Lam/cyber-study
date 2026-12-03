import React from 'react';
import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import { getGradeLabel, SUBJECT_EDITIONS } from '../data/curriculumData';
import type { DailyChallengeSelection } from '../utils/dailyChallenge';
import type { DailyStampCell } from '../utils/stampLedger';
import { HankoStamp } from './HankoStamp';

export interface DailyPocketCardProps {
  readonly selection: DailyChallengeSelection;
  readonly isLoading: boolean;
  readonly completedToday: boolean;
  readonly todayStampCell: DailyStampCell | null;
  readonly onStartDailyChallenge: () => void;
  readonly className?: string;
}

export const DailyPocketCard: React.FC<DailyPocketCardProps> = ({
  selection,
  isLoading,
  completedToday,
  todayStampCell,
  onStartDailyChallenge,
  className = '',
}) => {
  const questionCount = selection.questions.length;
  const canLaunch = !isLoading && questionCount > 0;
  const subjectNames = selection.subjects
    .map((id) => SUBJECT_EDITIONS[id]?.name ?? id)
    .slice(0, 4);

  const mixHint =
    selection.mistakeCount > 0
      ? `含 ${selection.mistakeCount} 道未掌握错题 + ${selection.freshCount} 道同步热身`
      : questionCount > 0
        ? `${questionCount} 道${getGradeLabel(selection.grade)}跨科同步热身`
        : '正在装订今日 5 题便签...';

  const completedStamp =
    todayStampCell && todayStampCell.stamp !== 'empty'
      ? todayStampCell.stamp
      : 'practiced';
  const completedTilt =
    todayStampCell && todayStampCell.stamp !== 'empty'
      ? todayStampCell.tiltDeg
      : -2;

  return (
    <section
      aria-label="今日 5 题微挑战"
      className={`stationery-sheet relative overflow-hidden border-l-[3px] ${
        completedToday
          ? 'border-l-success dark:border-l-dark-success'
          : 'border-l-primary'
      } px-4 py-4 md:px-5 no-print ${className}`}
    >
      {/* Subtle loose-leaf tear perforation line at top edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-rule-divider/80 dark:border-dark-rule-divider/80"
      />

      <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-sm border border-primary/40 bg-highlighter-soft dark:bg-dark-highlighter-soft px-2 py-0.5 font-mono text-[11px] font-bold text-on-surface dark:text-highlighter tabular-nums">
              <Sparkles className="h-3 w-3 text-primary dark:text-highlighter" strokeWidth={1.5} />
              今日一页 · {selection.dateKey}
            </span>
            <span className="rounded-sm border border-surface-border dark:border-dark-surface-border bg-surface-muted/60 dark:bg-dark-surface-muted px-2 py-0.5 text-[11px] font-medium text-on-surface-variant dark:text-dark-on-surface-variant">
              {getGradeLabel(selection.grade)} · 免配置一键开练
            </span>
            {completedToday && (
              <span className="inline-flex items-center gap-1 rounded-sm border border-success/45 bg-success-container dark:bg-dark-success-container px-2 py-0.5 text-[11px] font-bold text-success dark:text-dark-success">
                <CheckCircle2 className="h-3 w-3" strokeWidth={1.5} />
                今日已落日戳
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="font-serif text-base md:text-lg font-bold text-on-surface dark:text-dark-on-surface">
              今日 {questionCount || 5} 题微挑战
            </h2>
            <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
              {mixHint}
            </p>
          </div>

          {subjectNames.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {subjectNames.map((name) => (
                <span
                  key={name}
                  className="rounded-sm border border-rule-divider dark:border-dark-rule-divider bg-background/70 dark:bg-dark-background/70 px-1.5 py-0.5 text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  {name}
                </span>
              ))}
              <span className="font-mono text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                · 约 3 分钟 · 即时红笔批改
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between md:justify-end gap-3 shrink-0">
          {completedToday && (
            <div className="flex items-center gap-2 pr-1">
              <HankoStamp
                stamp={completedStamp}
                tiltDeg={completedTilt}
                size="md"
                animateDrop
              />
              <div className="hidden sm:block text-left leading-tight">
                <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-success dark:text-dark-success">
                  DAY STAMPED
                </span>
                <span className="text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
                  可随时再热身
                </span>
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={!canLaunch}
            onClick={onStartDailyChallenge}
            className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs md:text-sm font-bold ${
              !canLaunch
                ? 'rounded-md border border-surface-border dark:border-dark-surface-border bg-surface-muted dark:bg-dark-surface-muted text-on-surface-variant dark:text-dark-on-surface-variant cursor-not-allowed'
                : completedToday
                  ? 'stationery-btn-outline text-primary dark:text-dark-success'
                  : 'stationery-btn-primary'
            }`}
          >
            <span className="tabular-nums">
              {isLoading
                ? '备卷中...'
                : completedToday
                  ? `再热身一遍 (${questionCount} 题)`
                  : `开始今日 ${questionCount} 题`}
            </span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </section>
  );
};

export default DailyPocketCard;
