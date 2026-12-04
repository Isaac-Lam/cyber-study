import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Check,
  ClipboardList,
  Eye,
  EyeOff,
  Filter,
  Printer,
  RotateCcw,
  Shuffle,
  Tag,
} from 'lucide-react';
import { ALL_SUBJECT_IDS, SUBJECT_EDITIONS } from '../data/curriculumData';
import { getKnowledgeTagLabel } from '../data/taxonomy';
import { ensureGradePacksLoaded } from '../data/questionBank';
import { buildQuestionHistoryRank } from '../utils/questionSelection';
import {
  createSimilarQuestionLookup,
  pickSimilarQuestion,
} from '../utils/similarQuestions';
import { useStudy } from '../context/StudyContext';
import { TextbookMetaBadge } from '../components/TextbookMetaBadge';
import { ThreeStepExplanation } from '../components/ThreeStepExplanation';
import type { QuestionItem, SubjectId } from '../types/study';

export interface MistakesPageProps {
  readonly className?: string;
}

type SubjectFilter = 'all' | SubjectId;
type ErrorCountFilter = 'all' | 'once' | 'frequent';

export const MistakesPage: React.FC<MistakesPageProps> = ({
  className = '',
}) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    currentAccount,
    customQuestions,
    recentQuestionHistory,
    activeQuiz,
    startCustomQuiz,
    startMistakeRetryQuiz,
    markMistakeMastered,
  } = useStudy();

  const [subjectFilter, setSubjectFilter] = useState<SubjectFilter>('all');
  const [unitFilter, setUnitFilter] = useState<string>('all');
  const [tagFilter, setTagFilter] = useState<string>(
    () => searchParams.get('tag') ?? 'all'
  );
  const [countFilter, setCountFilter] = useState<ErrorCountFilter>('all');
  const [hideAnswers, setHideAnswers] = useState<boolean>(false);
  const [revealedIds, setRevealedIds] = useState<readonly string[]>([]);
  const [builtinQuestions, setBuiltinQuestions] = useState<readonly QuestionItem[]>([]);

  const handleToggleSelfTestMode = () => {
    setHideAnswers((prev) => {
      const next = !prev;
      setRevealedIds([]);
      return next;
    });
  };

  const toggleRevealCard = (questionId: string) => {
    setRevealedIds((prev) =>
      prev.includes(questionId)
        ? prev.filter((id) => id !== questionId)
        : [...prev, questionId]
    );
  };

  useEffect(() => {
    const paramTag = searchParams.get('tag');
    setTagFilter(paramTag ?? 'all');
  }, [searchParams]);

  const availableUnits = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of currentAccount.mistakes) {
      if (subjectFilter === 'all' || m.question.subject === subjectFilter) {
        map.set(
          m.question.unitId,
          `${m.question.volumeLabel} · ${m.question.unitTitle}`
        );
      }
    }
    return Array.from(map.entries());
  }, [currentAccount.mistakes, subjectFilter]);

  const weakTagSummary = useMemo(() => {
    const map = new Map<
      string,
      { label: string; questionCount: number; totalWrong: number }
    >();
    for (const m of currentAccount.mistakes) {
      if (subjectFilter !== 'all' && m.question.subject !== subjectFilter) {
        continue;
      }
      const code = m.question.knowledgeTag;
      const prev = map.get(code) ?? {
        label: getKnowledgeTagLabel(code),
        questionCount: 0,
        totalWrong: 0,
      };
      prev.questionCount += 1;
      prev.totalWrong += m.wrongCount;
      map.set(code, prev);
    }
    return Array.from(map.entries())
      .map(([code, stat]) => ({ code, ...stat }))
      .sort((a, b) => b.totalWrong - a.totalWrong);
  }, [currentAccount.mistakes, subjectFilter]);

  const filteredMistakes = useMemo(() => {
    return currentAccount.mistakes.filter((m) => {
      if (subjectFilter !== 'all' && m.question.subject !== subjectFilter) {
        return false;
      }
      if (unitFilter !== 'all' && m.question.unitId !== unitFilter) {
        return false;
      }
      if (tagFilter !== 'all' && m.question.knowledgeTag !== tagFilter) {
        return false;
      }
      if (countFilter === 'once' && m.wrongCount !== 1) return false;
      if (countFilter === 'frequent' && m.wrongCount < 2) return false;
      return true;
    });
  }, [
    currentAccount.mistakes,
    subjectFilter,
    unitFilter,
    tagFilter,
    countFilter,
  ]);

  const mistakeGrades = useMemo(
    () => [...new Set(currentAccount.mistakes.map((entry) => entry.question.grade))],
    [currentAccount.mistakes]
  );

  useEffect(() => {
    let cancelled = false;
    void Promise.all(mistakeGrades.map((grade) =>
      ensureGradePacksLoaded(grade).catch(() => [])
    )).then((packs) => {
      if (!cancelled) setBuiltinQuestions(packs.flat());
    });
    return () => { cancelled = true; };
  }, [mistakeGrades]);

  const attemptedIds = useMemo(() => {
    const ids = new Set(currentAccount.mistakes.map((entry) => entry.questionId));
    for (const record of currentAccount.records) {
      for (const item of record.items) ids.add(item.question.id);
    }
    for (const entry of recentQuestionHistory) {
      ids.add(entry.id);
    }
    if (activeQuiz) {
      for (const q of activeQuiz.questions) ids.add(q.id);
    }
    return ids;
  }, [currentAccount.records, currentAccount.mistakes, recentQuestionHistory, activeQuiz]);

  const historyRank = useMemo(
    () =>
      buildQuestionHistoryRank({
        recentHistory: recentQuestionHistory,
        records: currentAccount.records,
        activeQuestions: activeQuiz?.questions,
      }),
    [recentQuestionHistory, currentAccount.records, activeQuiz]
  );

  const getSimilarQuestions = useMemo(
    () =>
      createSimilarQuestionLookup(
        [...builtinQuestions, ...customQuestions],
        attemptedIds,
        historyRank
      ),
    [builtinQuestions, customQuestions, attemptedIds, historyRank]
  );

  const handleSelectTag = (code: string) => {
    setTagFilter(code);
    if (code === 'all') {
      searchParams.delete('tag');
      setSearchParams(searchParams, { replace: true });
    }
  };

  const handleBatchRetry = () => {
    if (filteredMistakes.length === 0) return;
    const session = startMistakeRetryQuiz(
      filteredMistakes.map((m) => m.question)
    );
    if (session) navigate('/quiz');
  };

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header & Multi-Dimensional Filter Sheet */}
      <section className="stationery-sheet p-5 md:p-6 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-rule-divider dark:border-dark-rule-divider pb-4">
          <div className="flex items-center gap-3">
            <ClipboardList className="h-5 w-5 text-warning" strokeWidth={1.5} />
            <div>
              <h1 className="font-serif text-xl font-bold text-on-surface dark:text-dark-on-surface">
                红笔专属错题本
              </h1>
              <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
                按学科、教材单元、薄弱知识点（knowledgeTag）与错题频次系统订正
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={handleToggleSelfTestMode}
              aria-pressed={hideAnswers}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md border-[1.5px] px-3 py-2 text-xs font-semibold transition-colors ${
                hideAnswers
                  ? 'border-primary bg-highlighter-soft dark:bg-dark-highlighter-soft text-on-surface dark:text-highlighter shadow-keycap-soft dark:shadow-keycap-dark'
                  : 'stationery-btn-outline'
              }`}
            >
              {hideAnswers ? (
                <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
              ) : (
                <EyeOff className="h-3.5 w-3.5" strokeWidth={1.5} />
              )}
              <span>{hideAnswers ? '恢复显示解析' : '隐藏答案自测'}</span>
            </button>

            <button
              type="button"
              disabled={filteredMistakes.length === 0}
              onClick={() => window.print()}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold ${
                filteredMistakes.length > 0
                  ? 'stationery-btn-outline'
                  : 'rounded-md border border-surface-border dark:border-dark-surface-border bg-surface-muted dark:bg-dark-surface-muted text-on-surface-variant dark:text-dark-on-surface-variant cursor-not-allowed'
              }`}
            >
              <Printer className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>打印错题单 (A4)</span>
            </button>

            <button
              type="button"
              disabled={filteredMistakes.length === 0}
              onClick={handleBatchRetry}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2 text-xs md:text-sm font-bold ${
                filteredMistakes.length > 0
                  ? 'stationery-btn-red'
                  : 'rounded-md border border-surface-border dark:border-dark-surface-border bg-surface-muted dark:bg-dark-surface-muted text-on-surface-variant dark:text-dark-on-surface-variant cursor-not-allowed'
              }`}
            >
              <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
              <span className="tabular-nums">
                一键错题重练 ({filteredMistakes.length} 题)
              </span>
            </button>
          </div>
        </div>

        {/* Weak Knowledge Tag Attribution Strip */}
        {weakTagSummary.length > 0 && (
          <div className="space-y-2 no-print">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-on-surface dark:text-dark-on-surface">
                <Tag className="h-3.5 w-3.5 text-warning" strokeWidth={1.5} />
                薄弱知识点归因排行（点击快速筛选）
              </span>
              {tagFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => handleSelectTag('all')}
                  className="font-semibold text-primary hover:underline"
                >
                  显示全部知识点
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {weakTagSummary.map((item) => {
                const active = tagFilter === item.code;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() =>
                      handleSelectTag(active ? 'all' : item.code)
                    }
                    className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'border-warning bg-warning text-on-primary font-bold'
                        : 'border-surface-border dark:border-dark-surface-border bg-background/60 dark:bg-dark-surface-muted text-on-surface dark:text-dark-on-surface hover:border-warning'
                    }`}
                  >
                    <span>{item.label}</span>
                    <span
                      className={`font-mono text-[10px] font-bold tabular-nums ${
                        active ? 'text-on-primary' : 'text-warning'
                      }`}
                    >
                      错 {item.totalWrong} 次
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 4-Column Filter Controls */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-rule-divider dark:border-dark-rule-divider no-print">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-on-surface-variant dark:text-dark-on-surface-variant">
              <Filter className="h-3.5 w-3.5" strokeWidth={1.5} />
              按学科筛选
            </span>
            <div className="flex flex-wrap gap-1 rounded-md border border-surface-border dark:border-dark-surface-border bg-surface-muted/50 dark:bg-dark-surface-muted p-0.5">
              {(
                [
                  { id: 'all' as const, label: '全部' },
                  ...ALL_SUBJECT_IDS.map((id) => ({
                    id,
                    label: SUBJECT_EDITIONS[id].name,
                  })),
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSubjectFilter(tab.id);
                    setUnitFilter('all');
                    handleSelectTag('all');
                  }}
                  className={`rounded-sm px-2 py-1 text-xs font-semibold transition-colors ${
                    subjectFilter === tab.id
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="mistake-tag-select"
              className="block text-xs font-semibold text-on-surface-variant dark:text-dark-on-surface-variant"
            >
              按薄弱知识点筛选
            </label>
            <select
              id="mistake-tag-select"
              value={tagFilter}
              onChange={(e) => handleSelectTag(e.target.value)}
              className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-2.5 py-2 text-xs font-semibold text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
            >
              <option value="all">
                全部知识点 ({weakTagSummary.length})
              </option>
              {weakTagSummary.map((t) => (
                <option key={t.code} value={t.code}>
                  {t.label}（错 {t.totalWrong} 次）
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="mistake-unit-select"
              className="block text-xs font-semibold text-on-surface-variant dark:text-dark-on-surface-variant"
            >
              按教材单元筛选
            </label>
            <select
              id="mistake-unit-select"
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-2.5 py-2 text-xs font-semibold text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
            >
              <option value="all">全部同步单元 ({availableUnits.length})</option>
              {availableUnits.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-on-surface-variant dark:text-dark-on-surface-variant">
              按错误次数筛选
            </span>
            <div className="grid grid-cols-3 gap-1 rounded-md border border-surface-border dark:border-dark-surface-border bg-surface-muted/50 dark:bg-dark-surface-muted p-0.5">
              {(
                [
                  { id: 'all', label: '全部' },
                  { id: 'once', label: '错 1 次' },
                  { id: 'frequent', label: '高频 ≥2' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCountFilter(tab.id)}
                  className={`rounded-sm py-1.5 text-xs font-semibold transition-colors ${
                    countFilter === tab.id
                      ? 'bg-warning text-on-primary'
                      : 'text-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Mistakes Ledger */}
      {filteredMistakes.length === 0 ? (
        <section className="stationery-sheet p-10 text-center space-y-2">
          <Check className="mx-auto h-10 w-10 text-success" strokeWidth={1.5} />
          <h2 className="font-serif text-lg font-bold text-on-surface dark:text-dark-on-surface">
            当前筛选条件下已无未订正错题
          </h2>
          <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
            薄弱点攻克完成，可切换筛选条件或返回同步练习册挑战新单元。
          </p>
        </section>
      ) : (
        <div className="space-y-4">
          {filteredMistakes.map((entry) => {
            const q = entry.question;
            const alternatives = getSimilarQuestions(q);
            return (
              <article
                key={entry.questionId}
                className="stationery-sheet p-5 md:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule-divider dark:border-dark-rule-divider pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-sm border border-warning bg-warning-container dark:bg-dark-warning-container px-2 py-0.5 font-mono text-xs font-bold text-warning tabular-nums">
                      红笔标注 · 曾错 {entry.wrongCount} 次
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-sm border border-primary/35 bg-primary-container dark:bg-dark-primary-container px-2 py-0.5 text-xs font-medium text-primary dark:text-on-primary">
                      <Tag className="h-3 w-3" strokeWidth={1.5} />
                      {SUBJECT_EDITIONS[q.subject].name} ·{' '}
                      {getKnowledgeTagLabel(q.knowledgeTag)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 no-print">
                    <button
                      type="button"
                      onClick={() => {
                        const s = startMistakeRetryQuiz([q]);
                        if (s) navigate('/quiz');
                      }}
                      className="stationery-btn-outline inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold"
                    >
                      <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                      重练本题
                    </button>
                    {alternatives.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const alternative = pickSimilarQuestion(alternatives, historyRank);
                          if (alternative && startCustomQuiz([alternative])) navigate('/quiz');
                        }}
                        className="stationery-btn-outline inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold"
                      >
                        <Shuffle className="h-3.5 w-3.5" strokeWidth={1.5} />
                        换一道同类题
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => markMistakeMastered(entry.questionId)}
                      className="inline-flex items-center gap-1 rounded-md border-[1.5px] border-success bg-success-container dark:bg-dark-success-container px-3 py-1.5 text-xs font-bold text-success hover:bg-success hover:text-on-primary transition-colors"
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                      我已掌握
                    </button>
                  </div>
                </div>

                <TextbookMetaBadge
                  editionName={q.editionName}
                  volumeLabel={q.volumeLabel}
                  unitTitle={q.unitTitle}
                  pageRange={q.pageRange}
                  grade={q.grade}
                  textbookPdfPath={q.textbookPdfPath}
                  freePepBookId={q.freePepBookId}
                  freePepBookTitle={q.freePepBookTitle}
                />

                <p className="whitespace-pre-line font-body text-base md:text-lg font-semibold leading-relaxed text-on-surface dark:text-dark-on-surface">
                  {q.stem}
                </p>

                {hideAnswers && !revealedIds.includes(entry.questionId) ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed border-surface-border dark:border-dark-surface-border bg-background/60 dark:bg-dark-surface-muted/50 px-4 py-3.5">
                    <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
                      自测模式已遮盖错答、标准答案与三步解析，请先在草稿纸独立写出答案再核对。
                    </p>
                    <button
                      type="button"
                      onClick={() => toggleRevealCard(entry.questionId)}
                      className="stationery-btn-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold no-print"
                    >
                      <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
                      显示解析
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-semibold">
                      <div className="rounded-md border border-warning/40 bg-warning-container/45 dark:bg-dark-warning-container/40 px-3.5 py-2 text-warning">
                        上次错答：{entry.lastWrongAnswer}
                      </div>
                      <div className="rounded-md border border-success/40 bg-success-container/45 dark:bg-dark-success-container/40 px-3.5 py-2 text-success">
                        标准答案：{q.answer}
                      </div>
                    </div>

                    <ThreeStepExplanation
                      explanation={q.explanation}
                      knowledgeTag={q.knowledgeTag}
                      compact
                    />

                    {hideAnswers && (
                      <div className="flex justify-end no-print">
                        <button
                          type="button"
                          onClick={() => toggleRevealCard(entry.questionId)}
                          className="inline-flex items-center gap-1 rounded-md border border-surface-border dark:border-dark-surface-border px-2.5 py-1 text-xs font-medium text-on-surface-variant dark:text-dark-on-surface-variant hover:border-primary hover:text-on-surface dark:hover:text-dark-on-surface transition-colors"
                        >
                          <EyeOff className="h-3.5 w-3.5" strokeWidth={1.5} />
                          重新遮盖答案
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MistakesPage;
