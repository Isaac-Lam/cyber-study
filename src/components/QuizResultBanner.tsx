import React from 'react';
import {
  BookOpen,
  ClipboardList,
  Clock,
  Eye,
  RotateCcw,
  Stamp,
  Star,
  Target,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { getEncouragementTier } from '../data/mockData';
import { formatDuration } from '../hooks/useQuizTimer';

export interface QuizResultBannerProps {
  readonly score: number;
  readonly correctCount: number;
  readonly totalCount: number;
  readonly elapsedSeconds: number;
  readonly wrongCount: number;
  readonly onRetryWrong?: () => void;
  readonly bestStreak?: number;
  readonly flaggedCount?: number;
  readonly onShowWrongOnly?: () => void;
  readonly onShowAll?: () => void;
}

export const QuizResultBanner: React.FC<QuizResultBannerProps> = ({
  score,
  correctCount,
  totalCount,
  elapsedSeconds,
  wrongCount,
  onRetryWrong,
  bestStreak = 0,
  flaggedCount = 0,
  onShowWrongOnly,
  onShowAll,
}) => {
  const tier = getEncouragementTier(score);
  const accuracy = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const avgSeconds = totalCount > 0 ? Math.round(elapsedSeconds / totalCount) : 0;

  const stats: readonly {
    readonly key: string;
    readonly label: string;
    readonly value: string;
    readonly tone: string;
  }[] = [
    {
      key: 'accuracy',
      label: '正确率',
      value: `${accuracy}%`,
      tone: 'text-success',
    },
    {
      key: 'avg',
      label: '平均每题',
      value: `${avgSeconds} 秒`,
      tone: 'text-on-surface dark:text-dark-on-surface',
    },
    {
      key: 'streak',
      label: '最长连对',
      value: bestStreak > 0 ? `${bestStreak} 题` : '--',
      tone: 'text-success',
    },
    {
      key: 'flag',
      label: '折角存疑',
      value: `${flaggedCount} 题`,
      tone: 'text-warning',
    },
  ];

  return (
    <section className="stationery-sheet relative p-6 md:p-7 animate-ink-fade">
      {/* Top-Right Teacher Red-Pen Hand-Graded Score Stamp */}
      <div className="mb-4 sm:mb-0 sm:absolute sm:right-6 sm:top-6 inline-block rounded-md border-[1.5px] border-warning bg-surface dark:bg-dark-surface px-4 py-2 text-center animate-stamp-drop">
        <span className="block font-mono text-[10px] font-bold tracking-[0.2em] text-warning">
          TEACHER GRADED
        </span>
        <div className="red-pen-score mt-1 font-serif text-3xl font-black italic text-warning tabular-nums leading-none">
          {score}
          <span className="ml-0.5 text-sm not-italic font-bold">分</span>
        </div>
      </div>

      <div className="space-y-4 sm:pr-44">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-sm border border-primary/40 bg-primary-container dark:bg-dark-primary-container px-2.5 py-0.5 font-serif text-xs font-bold text-primary dark:text-on-primary">
            {tier.badge}
          </span>
          <div className="flex items-center gap-0.5" aria-label={`获得 ${tier.stars} 颗星`}>
            {[1, 2, 3].map((s) => (
              <Star
                key={s}
                strokeWidth={1.5}
                className={`h-4 w-4 ${
                  s <= tier.stars
                    ? 'fill-warning text-warning'
                    : 'text-surface-border dark:text-dark-surface-border'
                }`}
              />
            ))}
          </div>
        </div>

        <h2 className="font-serif text-xl font-bold text-on-surface dark:text-dark-on-surface">
          {tier.message}
        </h2>

        <div className="flex flex-wrap items-center gap-4 border-y border-rule-divider dark:border-dark-rule-divider py-2.5 font-mono text-xs font-semibold tabular-nums">
          <span className="inline-flex items-center gap-1 text-success">
            <Stamp className="h-3.5 w-3.5" strokeWidth={1.5} />
            答对 {correctCount} / {totalCount} 题
          </span>
          {wrongCount > 0 && (
            <span className="text-warning">
              错题 {wrongCount} 道（已自动归入错题本）
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-on-surface-variant dark:text-dark-on-surface-variant">
            <Clock className="h-3.5 w-3.5 text-primary dark:text-highlighter" strokeWidth={1.5} />
            用时 {formatDuration(elapsedSeconds)}
          </span>
        </div>

        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {stats.map((s) => (
            <div
              key={s.key}
              className="rounded-md border border-surface-border dark:border-dark-surface-border bg-background/60 dark:bg-dark-surface-muted/60 px-3 py-2"
            >
              <dt className="inline-flex items-center gap-1 text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
                <Target className="h-3 w-3" strokeWidth={1.5} />
                {s.label}
              </dt>
              <dd className={`mt-0.5 font-mono text-lg font-bold tabular-nums ${s.tone}`}>
                {s.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="flex flex-wrap items-center gap-2.5 pt-1 no-print">
          {wrongCount > 0 && onRetryWrong && (
            <button
              type="button"
              onClick={onRetryWrong}
              className="stationery-btn-red inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
              立即订正错题 ({wrongCount})
            </button>
          )}
          {wrongCount > 0 && onShowWrongOnly && (
            <button
              type="button"
              onClick={onShowWrongOnly}
              className="stationery-btn-outline inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
            >
              <Eye className="h-3.5 w-3.5 text-warning" strokeWidth={1.5} />
              仅看错题
            </button>
          )}
          {onShowAll && (
            <button
              type="button"
              onClick={onShowAll}
              className="stationery-btn-outline inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
            >
              <BookOpen className="h-3.5 w-3.5 text-primary dark:text-highlighter" strokeWidth={1.5} />
              查看全部解析
            </button>
          )}
          <Link
            to="/mistakes"
            className="stationery-btn-outline inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
          >
            <ClipboardList className="h-3.5 w-3.5 text-warning" strokeWidth={1.5} />
            打开错题本
          </Link>
          <Link
            to="/"
            className="stationery-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold"
          >
            <BookOpen className="h-3.5 w-3.5" strokeWidth={1.5} />
            返回练习册继续出题
          </Link>
        </div>
      </div>
    </section>
  );
};

export default QuizResultBanner;
