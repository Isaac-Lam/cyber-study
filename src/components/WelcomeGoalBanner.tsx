import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Lock } from 'lucide-react';
import { getGradeLabel } from '../data/curriculumData';
import { TOTAL_BUILTIN_QUESTIONS } from '../data/questionBank';
import {
  getDisplayStreakDays,
  getDisplayTodayAnsweredCount,
} from '../utils/studyStats';
import type { UserAccount } from '../types/study';
import { buildStampLedger } from '../utils/stampLedger';
import { HankoStamp } from './HankoStamp';

export interface WelcomeGoalBannerProps {
  readonly account: UserAccount;
  readonly onOpenParentModal: () => void;
}

export const WelcomeGoalBanner: React.FC<WelcomeGoalBannerProps> = ({
  account,
  onOpenParentModal,
}) => {
  const goal = account.parentSettings.dailyGoalCount;
  const done = getDisplayTodayAnsweredCount(account);
  const streakDays = getDisplayStreakDays(account);
  const percent = Math.min(100, Math.round((done / Math.max(1, goal)) * 100));
  const latestScore = account.records[0]?.score;

  const weeklyLedger = useMemo(
    () =>
      buildStampLedger(account.records, {
        days: 7,
        dailyGoal: goal,
      }),
    [account.records, goal]
  );

  return (
    <section className="border-b border-rule-divider dark:border-dark-rule-divider pb-5 pt-1">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        {/* Left: Editorial Workbook Title & Catalog Meta */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="font-serif text-2xl md:text-[26px] font-bold tracking-tight text-on-surface dark:text-dark-on-surface">
              {account.name} — {getGradeLabel(account.grade)}同步练习册
            </h1>
            <span className="inline-flex items-center rounded-sm border border-primary/40 bg-primary-container dark:bg-dark-primary-container px-2 py-0.5 font-mono text-[11px] font-medium text-primary dark:text-on-primary tabular-nums">
              同步题库 {TOTAL_BUILTIN_QUESTIONS.toLocaleString()} 题
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
            <span className="font-mono font-semibold text-on-surface dark:text-dark-on-surface tabular-nums">
              连续打卡 {streakDays} 天
            </span>
            {(account.parentSettings.lockGrade ||
              account.parentSettings.lockDifficulty) && (
              <>
                <span aria-hidden="true">/</span>
                <button
                  type="button"
                  onClick={onOpenParentModal}
                  className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                >
                  <Lock className="h-3 w-3" strokeWidth={1.5} />
                  家长规则已锁定
                </button>
              </>
            )}
          </div>
        </div>

        {/* Right: Minimalist Ruler Progress + Teacher Red-Pen Score Stamp */}
        <div className="flex flex-wrap items-center gap-5">
          <div className="w-48 sm:w-56 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-on-surface-variant dark:text-dark-on-surface-variant">
                今日练题进度
              </span>
              <span className="font-mono font-semibold text-on-surface dark:text-dark-on-surface tabular-nums">
                {done} / {goal} 题
              </span>
            </div>
            <div className="h-2 w-full border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface">
              <div
                className="h-full bg-primary transition-[width] duration-300"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>

          {typeof latestScore === 'number' && (
            <div className="rounded-md border-[1.5px] border-warning bg-surface dark:bg-dark-surface px-3 py-1.5 text-center leading-tight">
              <span className="block font-mono text-[9px] font-bold tracking-widest text-warning">
                GRADED
              </span>
              <div className="red-pen-score mt-0.5 font-serif text-base font-bold text-warning tabular-nums">
                上次 {latestScore} 分
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Compact 7-Day Mini Hanko Stamp Strip */}
      <div className="mt-4 flex flex-col gap-2.5 border-t border-rule-divider/75 dark:border-dark-rule-divider/75 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-semibold text-on-surface-variant dark:text-dark-on-surface-variant">
            近 7 天集章
          </span>
          <div
            role="list"
            aria-label="近 7 天迷你印章槽"
            className="flex items-center gap-1.5 sm:gap-2"
          >
            {weeklyLedger.cells.map((cell) => (
              <div
                key={cell.dateKey}
                role="listitem"
                title={cell.ariaLabel}
                aria-label={cell.ariaLabel}
                className="flex flex-col items-center gap-1"
              >
                <HankoStamp
                  stamp={cell.stamp}
                  tiltDeg={cell.tiltDeg}
                  size="sm"
                  animateDrop={cell.isToday && cell.stamp !== 'empty'}
                />
                <span
                  className={`font-mono text-[10px] leading-none tabular-nums ${
                    cell.isToday
                      ? 'font-bold text-primary dark:text-dark-success'
                      : 'text-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {cell.isToday ? '今日' : cell.weekdayLabel.replace('周', '')}
                </span>
              </div>
            ))}
          </div>
        </div>

        <Link
          to="/records#stamp-ledger"
          className="inline-flex items-center gap-1 self-start sm:self-center text-xs font-semibold text-primary dark:text-dark-success hover:underline"
        >
          <span>查看 28 天集章册 ({weeklyLedger.stampedDays}/7)</span>
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
        </Link>
      </div>
    </section>
  );
};

export default WelcomeGoalBanner;
