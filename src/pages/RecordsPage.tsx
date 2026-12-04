import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Clock, Eye } from 'lucide-react';
import {
  ALL_SUBJECT_IDS,
  DIFFICULTIES,
  getGradeLabel,
  SUBJECT_EDITIONS,
} from '../data/curriculumData';
import { useStudy } from '../context/StudyContext';
import { formatDuration } from '../hooks/useQuizTimer';
import {
  AccuracyTrendChart,
  type TrendFilter,
} from '../components/AccuracyTrendChart';
import { KnowledgeTagAnalytics } from '../components/KnowledgeTagAnalytics';
import { RecordReviewModal } from '../components/RecordReviewModal';
import { StampLedgerSheet } from '../components/StampLedgerSheet';
import { getRecordSubjects, getRecordSubjectLabel } from '../utils/stampLedger';
import type { ExamRecord, SubjectId } from '../types/study';

export interface RecordsPageProps {
  readonly className?: string;
}

type RecordSubjectFilter = 'all' | SubjectId;

const RECORD_SUBJECT_TABS: readonly {
  readonly id: RecordSubjectFilter;
  readonly label: string;
}[] = [
  { id: 'all', label: '全部学科' },
  ...ALL_SUBJECT_IDS.map((id) => ({ id, label: SUBJECT_EDITIONS[id].name })),
];

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${month}-${day} ${hh}:${mm}`;
}

export const RecordsPage: React.FC<RecordsPageProps> = ({ className = '' }) => {
  const { currentAccount } = useStudy();
  const [trendFilter, setTrendFilter] = useState<TrendFilter>('overall');
  const [subjectFilter, setSubjectFilter] = useState<RecordSubjectFilter>('all');
  const [reviewRecord, setReviewRecord] = useState<ExamRecord | null>(null);

  const stats = useMemo(() => {
    const totalQuestions = currentAccount.records.reduce(
      (sum, r) => sum + r.totalCount,
      0
    );
    const totalCorrect = currentAccount.records.reduce(
      (sum, r) => sum + r.correctCount,
      0
    );
    const avgAccuracy =
      totalQuestions > 0
        ? ((totalCorrect / totalQuestions) * 100).toFixed(1)
        : '0.0';
    return {
      totalQuestions,
      todayAnsweredCount: currentAccount.todayAnsweredCount,
      avgAccuracy,
      streakDays: currentAccount.streakDays,
      recordCount: currentAccount.records.length,
    };
  }, [currentAccount]);

  const subjectCounts = useMemo(() => {
    const counts = { all: currentAccount.records.length } as Record<
      RecordSubjectFilter,
      number
    >;
    for (const id of ALL_SUBJECT_IDS) {
      counts[id] = 0;
    }
    for (const r of currentAccount.records) {
      for (const subject of getRecordSubjects(r)) counts[subject] += 1;
    }
    return counts;
  }, [currentAccount.records]);

  const filteredRecords = useMemo(() => {
    if (subjectFilter === 'all') return currentAccount.records;
    return currentAccount.records.filter((r) => getRecordSubjects(r).includes(subjectFilter));
  }, [currentAccount.records, subjectFilter]);

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Minimalist Editorial Summary Ledger (single flat ruled sheet) */}
      <section className="stationery-sheet grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-rule-divider dark:divide-dark-rule-divider">
        <div className="p-5">
          <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
            累计归档题量
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-on-surface dark:text-dark-on-surface tabular-nums">
            {stats.totalQuestions}
            <span className="ml-1 font-body text-xs font-normal text-on-surface-variant dark:text-dark-on-surface-variant">
              题
            </span>
          </p>
          <p className="mt-1 font-mono text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            今日已练 {stats.todayAnsweredCount} 题
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
            平均正确率
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-success tabular-nums">
            {stats.avgAccuracy}%
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
            连续打卡天数
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-warning tabular-nums">
            {stats.streakDays}
            <span className="ml-1 font-body text-xs font-normal text-on-surface-variant dark:text-dark-on-surface-variant">
              天
            </span>
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
            归档答卷份数
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-primary tabular-nums">
            {stats.recordCount}
            <span className="ml-1 font-body text-xs font-normal text-on-surface-variant dark:text-dark-on-surface-variant">
              份
            </span>
          </p>
        </div>
      </section>

      {/* 28-Day Hanko Stamp Ledger */}
      <StampLedgerSheet
        id="stamp-ledger"
        records={currentAccount.records}
        dailyGoal={currentAccount.parentSettings.dailyGoalCount}
      />

      {/* 7-Day Accuracy Trend Chart */}
      <section className="stationery-sheet p-5 md:p-6">
        <AccuracyTrendChart
          data={currentAccount.weeklyTrend}
          selectedFilter={trendFilter}
          onFilterChange={setTrendFilter}
        />
      </section>

      {/* K12 Knowledge Tag Weak-Point Analytics */}
      <KnowledgeTagAnalytics
        records={currentAccount.records}
        mistakes={currentAccount.mistakes}
      />

      {/* Chronological Exam History Ledger */}
      <section className="stationery-sheet p-5 md:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule-divider dark:border-dark-rule-divider pb-3.5">
          <div>
            <h2 className="font-serif text-base font-bold text-on-surface dark:text-dark-on-surface">
              历史练习答卷档案
            </h2>
            <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
              按时间倒序归档 · 点击任意答卷可回看原题与三步讲义解析
            </p>
          </div>
          <Link
            to="/"
            className="stationery-btn-outline px-3 py-1.5 text-xs font-semibold no-print"
          >
            + 发起新练习
          </Link>
        </div>

        {currentAccount.records.length > 0 && (
          <div
            role="tablist"
            aria-label="按学科筛选历史答卷"
            className="flex flex-wrap items-center gap-1.5 no-print"
          >
            {RECORD_SUBJECT_TABS.map((tab) => {
              const active = subjectFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSubjectFilter(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs transition-colors ${
                    active
                      ? 'border-primary bg-highlighter-soft dark:bg-dark-highlighter-soft font-bold text-on-surface dark:text-highlighter'
                      : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface font-medium text-on-surface-variant dark:text-dark-on-surface-variant hover:border-primary/60 hover:text-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono text-[10px] tabular-nums opacity-80">
                    {subjectCounts[tab.id]}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {currentAccount.records.length === 0 ? (
          <div className="py-10 text-center space-y-1.5">
            <p className="font-serif text-base font-bold text-on-surface dark:text-dark-on-surface">
              暂无归档答卷
            </p>
            <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
              完成一次同步刷题后，成绩与原卷将自动归档在此处。
            </p>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="py-10 text-center space-y-2.5">
            <p className="font-serif text-base font-bold text-on-surface dark:text-dark-on-surface">
              该学科暂无归档答卷
            </p>
            <button
              type="button"
              onClick={() => setSubjectFilter('all')}
              className="stationery-btn-outline px-3 py-1.5 text-xs font-semibold"
            >
              查看全部学科答卷
            </button>
          </div>
        ) : (
          <div className="divide-y divide-rule-divider dark:divide-dark-rule-divider">
            {filteredRecords.map((rec) => {
              const diffLabel =
                DIFFICULTIES.find((d) => d.id === rec.difficulty)?.label ??
                '同步提升';

              return (
                <div
                  key={rec.id}
                  onClick={() => setReviewRecord(rec)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setReviewRecord(rec);
                    }
                  }}
                  className="group flex flex-col gap-3 md:flex-row md:items-center md:justify-between py-4 px-2 hover:bg-highlighter-soft/45 dark:hover:bg-dark-highlighter-soft/35 transition-colors cursor-pointer"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    {/* Teacher Red-Pen Score Box */}
                    <div className="flex h-12 w-16 shrink-0 flex-col items-center justify-center rounded-md border-[1.5px] border-warning bg-surface dark:bg-dark-surface">
                      <span className="red-pen-score font-serif text-lg font-black italic text-warning tabular-nums leading-none">
                        {rec.score}
                      </span>
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-serif text-sm md:text-base font-bold text-on-surface dark:text-dark-on-surface">
                          {getGradeLabel(rec.grade)} ·{' '}
                          {getRecordSubjectLabel(rec)}
                        </span>
                        <span className="rounded-sm border border-surface-border dark:border-dark-surface-border px-1.5 py-0.5 text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
                          {rec.volumeLabel}
                        </span>
                        <span className="rounded-sm border border-primary/35 bg-primary-container dark:bg-dark-primary-container px-1.5 py-0.5 text-[11px] font-medium text-primary dark:text-on-primary">
                          {diffLabel}
                        </span>
                        {rec.practiceMode && (
                          <span className="rounded-sm border border-surface-border dark:border-dark-surface-border bg-surface-muted/60 dark:bg-dark-surface-muted px-1.5 py-0.5 text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
                            {rec.practiceMode === 'instant'
                              ? '即时批改练'
                              : '全卷模拟考'}
                          </span>
                        )}
                        {rec.mode === 'mistake-retry' && (
                          <span className="rounded-sm border border-warning/40 bg-warning-container dark:bg-dark-warning-container px-1.5 py-0.5 text-[11px] font-semibold text-warning">
                            错题订正
                          </span>
                        )}
                        {rec.isDailyChallenge && (
                          <span className="rounded-sm border border-success/40 bg-success-container dark:bg-dark-success-container px-1.5 py-0.5 text-[11px] font-semibold text-success dark:text-dark-success">
                            今日 5 题
                          </span>
                        )}
                      </div>

                      <p className="truncate text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
                        章节：{rec.unitTitles.join('、')}
                      </p>

                      <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" strokeWidth={1.5} />
                          {formatDateTime(rec.createdAt)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" strokeWidth={1.5} />
                          用时 {formatDuration(rec.durationSeconds)}
                        </span>
                        <span className="font-semibold text-success">
                          答对 {rec.correctCount} / {rec.totalCount} 题
                        </span>
                      </div>
                    </div>
                  </div>

                  <span className="inline-flex items-center justify-center gap-1.5 self-end md:self-center shrink-0 rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-3 py-1.5 text-xs font-semibold text-primary group-hover:border-primary transition-colors">
                    <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
                    回看原卷
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <RecordReviewModal
        record={reviewRecord}
        onClose={() => setReviewRecord(null)}
      />
    </div>
  );
};

export default RecordsPage;
