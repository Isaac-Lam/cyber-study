import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Tag } from 'lucide-react';
import { ALL_SUBJECT_IDS, SUBJECT_EDITIONS } from '../data/curriculumData';
import { getKnowledgeTagMeta } from '../data/taxonomy';
import type { ExamRecord, MistakeEntry, SubjectId } from '../types/study';

export interface KnowledgeTagAnalyticsProps {
  readonly records: readonly ExamRecord[];
  readonly mistakes: readonly MistakeEntry[];
}

interface TagStatRow {
  readonly code: string;
  readonly label: string;
  readonly domain: string;
  readonly subject: SubjectId;
  readonly total: number;
  readonly correct: number;
  readonly wrong: number;
  readonly accuracy: number;
  readonly activeMistakeCount: number;
}

type SubjectTab = 'all' | SubjectId;

export const KNOWLEDGE_SUBJECT_TABS: readonly {
  readonly id: SubjectTab;
  readonly label: string;
}[] = [
  { id: 'all', label: '全科' },
  ...ALL_SUBJECT_IDS.map((id) => ({ id, label: SUBJECT_EDITIONS[id].name })),
];

export const KnowledgeTagAnalytics: React.FC<KnowledgeTagAnalyticsProps> = ({
  records,
  mistakes,
}) => {
  const [subjectTab, setSubjectTab] = useState<SubjectTab>('all');

  const rows = useMemo<readonly TagStatRow[]>(() => {
    const map = new Map<
      string,
      {
        subject: SubjectId;
        total: number;
        correct: number;
        wrong: number;
        activeMistakeCount: number;
      }
    >();

    for (const rec of records) {
      for (const item of rec.items) {
        const code = item.question.knowledgeTag;
        const curr = map.get(code) ?? {
          subject: item.question.subject,
          total: 0,
          correct: 0,
          wrong: 0,
          activeMistakeCount: 0,
        };
        curr.total += 1;
        if (item.isCorrect) curr.correct += 1;
        else curr.wrong += 1;
        map.set(code, curr);
      }
    }

    for (const m of mistakes) {
      const code = m.question.knowledgeTag;
      const curr = map.get(code) ?? {
        subject: m.question.subject,
        total: m.wrongCount,
        correct: 0,
        wrong: m.wrongCount,
        activeMistakeCount: 0,
      };
      curr.activeMistakeCount += m.wrongCount;
      map.set(code, curr);
    }

    const list: TagStatRow[] = [];
    for (const [code, stat] of map.entries()) {
      const meta = getKnowledgeTagMeta(code);
      const accuracy =
        stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : 0;
      list.push({
        code,
        label: meta?.label ?? code,
        domain: meta?.domain ?? '综合能力',
        subject: meta?.subject ?? stat.subject,
        total: stat.total,
        correct: stat.correct,
        wrong: stat.wrong,
        accuracy,
        activeMistakeCount: stat.activeMistakeCount,
      });
    }

    return list.sort((a, b) => {
      if (a.accuracy !== b.accuracy) return a.accuracy - b.accuracy;
      return b.activeMistakeCount - a.activeMistakeCount;
    });
  }, [records, mistakes]);

  const filtered = useMemo(
    () =>
      subjectTab === 'all'
        ? rows
        : rows.filter((r) => r.subject === subjectTab),
    [rows, subjectTab]
  );

  return (
    <section className="stationery-sheet p-5 md:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule-divider dark:border-dark-rule-divider pb-3.5">
        <div className="flex items-center gap-2">
          <Tag className="h-4 w-4 text-warning" strokeWidth={1.5} />
          <div>
            <h2 className="font-serif text-base font-bold text-on-surface dark:text-dark-on-surface">
              K12 薄弱知识点诊断表
            </h2>
            <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
              按 knowledgeTag 归因排序 · 薄弱知识点置顶标红
            </p>
          </div>
        </div>

        <div className="inline-flex flex-wrap rounded-md border border-surface-border dark:border-dark-surface-border bg-surface-muted/50 dark:bg-dark-surface-muted p-0.5">
          {KNOWLEDGE_SUBJECT_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubjectTab(tab.id)}
              className={`rounded-sm px-2.5 py-1 text-xs font-semibold transition-colors ${
                subjectTab === tab.id
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant dark:text-dark-on-surface-variant hover:text-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-8 text-center text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
          当前学科暂无知识点诊断记录，完成练习后自动生成归因统计。
        </div>
      ) : (
        <div className="divide-y divide-rule-divider dark:divide-dark-rule-divider">
          {filtered.map((row) => {
            const isWeak = row.accuracy < 80 || row.activeMistakeCount > 0;
            return (
              <div
                key={row.code}
                className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-on-surface dark:text-dark-on-surface">
                      {row.label}
                    </span>
                    <span className="rounded-sm border border-surface-border dark:border-dark-surface-border bg-surface-muted/60 dark:bg-dark-surface-muted px-1.5 py-0.5 text-[10px] font-medium text-on-surface-variant dark:text-dark-on-surface-variant">
                      {SUBJECT_EDITIONS[row.subject].name} · {row.domain}
                    </span>
                    {isWeak ? (
                      <span className="rounded-sm border border-warning/40 bg-warning-container dark:bg-dark-warning-container px-1.5 py-0.5 text-[10px] font-bold text-warning">
                        重点巩固
                      </span>
                    ) : (
                      <span className="rounded-sm border border-success/40 bg-success-container dark:bg-dark-success-container px-1.5 py-0.5 text-[10px] font-bold text-success">
                        已掌握
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    已练 {row.total} 题 · 正确 {row.correct} · 累计错题{' '}
                    {Math.max(row.wrong, row.activeMistakeCount)}
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="w-28 h-2 border border-surface-border dark:border-dark-surface-border bg-surface-muted/40 dark:bg-dark-surface-muted">
                    <div
                      className={`h-full ${
                        isWeak ? 'bg-warning' : 'bg-success'
                      }`}
                      style={{ width: `${Math.max(6, row.accuracy)}%` }}
                    />
                  </div>
                  <span
                    className={`w-11 text-right font-mono text-sm font-bold tabular-nums ${
                      isWeak ? 'text-warning' : 'text-success'
                    }`}
                  >
                    {row.accuracy}%
                  </span>
                  {row.activeMistakeCount > 0 ? (
                    <Link
                      to={`/mistakes?tag=${encodeURIComponent(row.code)}`}
                      className="inline-flex items-center gap-0.5 text-xs font-semibold text-warning hover:underline"
                    >
                      攻克
                      <ArrowRight className="h-3 w-3" strokeWidth={1.5} />
                    </Link>
                  ) : (
                    <span className="w-10 text-right font-mono text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
                      —
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default KnowledgeTagAnalytics;
