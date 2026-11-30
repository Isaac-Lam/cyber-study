import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { AccuracyTrendChart } from './AccuracyTrendChart';
import { SUBJECT_EDITIONS } from '../data/curriculumData';
import { getKnowledgeTagLabel } from '../data/taxonomy';
import type { MistakeEntry, UserAccount } from '../types/study';

export interface QuickDashboardStripProps {
  readonly account: UserAccount;
  readonly onQuickRetryMistakes: (mistakes: readonly MistakeEntry[]) => void;
}

export const QuickDashboardStrip: React.FC<QuickDashboardStripProps> = ({
  account,
  onQuickRetryMistakes,
}) => {
  const totalPracticed = account.records.reduce(
    (sum, rec) => sum + rec.totalCount,
    0
  );
  const totalCorrect = account.records.reduce(
    (sum, rec) => sum + rec.correctCount,
    0
  );
  const avgAccuracy =
    totalPracticed > 0
      ? ((totalCorrect / totalPracticed) * 100).toFixed(1)
      : '0.0';

  const topMistakes = account.mistakes.slice(0, 2);

  return (
    <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Left: Minimalist Accuracy Record Sheet */}
      <div className="stationery-sheet p-5 md:p-6 flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between gap-2 border-b border-rule-divider dark:border-dark-rule-divider pb-3">
          <div className="flex items-baseline gap-2">
            <h3 className="font-serif text-base font-bold text-on-surface dark:text-dark-on-surface">
              近 7 天练习正确率
            </h3>
            <span className="font-mono text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
              / Accuracy
            </span>
          </div>
          <span className="rounded-sm border border-primary/35 bg-primary-container dark:bg-dark-primary-container px-2 py-0.5 font-mono text-xs font-semibold text-primary dark:text-on-primary tabular-nums">
            均率 {avgAccuracy}%
          </span>
        </div>

        <AccuracyTrendChart
          data={account.weeklyTrend}
          selectedFilter="overall"
          compact
        />

        <div className="flex items-center justify-between border-t border-rule-divider dark:border-dark-rule-divider pt-3 text-xs">
          <span className="font-mono text-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            累计 {totalPracticed + account.todayAnsweredCount} 题 · 共 {account.records.length} 场
          </span>
          <Link
            to="/records"
            className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
          >
            完整成绩档案
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
          </Link>
        </div>
      </div>

      {/* Right: Red-Pen Mistake Excerpt Sheet */}
      <div className="stationery-sheet p-5 md:p-6 flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between gap-2 border-b border-rule-divider dark:border-dark-rule-divider pb-3">
          <div className="flex items-center gap-2">
            <h3 className="font-serif text-base font-bold text-on-surface dark:text-dark-on-surface">
              红笔错题本摘录
            </h3>
            <span className="h-2 w-2 rounded-full bg-warning" />
          </div>
          <span className="font-mono text-xs font-semibold text-warning tabular-nums">
            待攻克：{account.mistakes.length} 道
          </span>
        </div>

        {topMistakes.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
            <p className="font-serif text-sm font-bold text-success">
              当前错题本已全部清空
            </p>
            <p className="mt-1 text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
              保持好状态，继续挑战同步提升与培优拓展题目吧
            </p>
          </div>
        ) : (
          <div className="divide-y divide-rule-divider dark:divide-dark-rule-divider">
            {topMistakes.map((entry) => (
              <div key={entry.questionId} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-medium text-on-surface dark:text-dark-on-surface line-clamp-2">
                    {entry.question.stem}
                  </p>
                  <span className="shrink-0 rounded-sm border border-warning/40 bg-warning-container dark:bg-dark-warning-container px-2 py-0.5 font-mono text-[11px] font-semibold text-warning tabular-nums">
                    曾错 {entry.wrongCount} 次
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
                  <span className="rounded-sm border border-surface-border dark:border-dark-surface-border bg-surface-muted/60 dark:bg-dark-surface-muted px-1.5 py-0.5 font-medium text-on-surface dark:text-dark-on-surface">
                    {SUBJECT_EDITIONS[entry.question.subject].name} · {entry.question.volumeLabel}
                  </span>
                  <span>{getKnowledgeTagLabel(entry.question.knowledgeTag)}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule-divider dark:border-dark-rule-divider pt-3">
          <Link
            to="/mistakes"
            className="inline-flex items-center gap-1 text-xs font-medium text-on-surface-variant dark:text-dark-on-surface-variant hover:text-primary"
          >
            查看全部错题档案
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
          </Link>
          {topMistakes.length > 0 && (
            <button
              type="button"
              onClick={() => onQuickRetryMistakes(account.mistakes)}
              className="stationery-btn-red inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
              一键重练错题 ({account.mistakes.length})
            </button>
          )}
        </div>
      </div>
    </section>
  );
};

export default QuickDashboardStrip;
