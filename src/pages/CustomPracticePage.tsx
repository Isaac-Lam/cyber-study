import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BookOpenCheck,
  CheckSquare,
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  FolderUp,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import {
  ALL_KNOWLEDGE_TAGS,
  getKnowledgeTagLabel,
  getKnowledgeTagsBySubject,
} from '../data/taxonomy';
import { CustomFilterBar, type KnowledgeTagOption } from '../components/custom/CustomFilterBar';
import { CustomManualSelectionBar } from '../components/custom/CustomManualSelectionBar';
import { CustomQuestionRow } from '../components/custom/CustomQuestionRow';
import { CustomRandomLaunchCard } from '../components/custom/CustomRandomLaunchCard';
import {
  type CustomFilterState,
  filterCustomQuestions,
  hasActiveCustomFilters,
  INITIAL_CUSTOM_FILTERS,
} from '../components/custom/customPracticeUtils';
import { selectQuestionsWithHistory } from '../utils/questionSelection';
import type { PracticeMode } from '../types/study';

export interface CustomPracticePageProps {
  readonly className?: string;
}

export const CustomPracticePage: React.FC<CustomPracticePageProps> = ({
  className = '',
}) => {
  const navigate = useNavigate();
  const {
    currentAccount,
    customQuestions,
    recentQuestionHistory,
    activeQuiz,
    backendOnline,
    refreshCustomQuestions,
    startCustomQuiz,
    openImportModal,
    showToast,
  } = useStudy();

  const [filters, setFilters] = useState<CustomFilterState>(INITIAL_CUSTOM_FILTERS);
  const [selectedIds, setSelectedIds] = useState<readonly string[]>([]);
  const [revealedIds, setRevealedIds] = useState<readonly string[]>([]);
  const [randomCount, setRandomCount] = useState<5 | 10 | 20>(10);
  const [randomPracticeMode, setRandomPracticeMode] =
    useState<PracticeMode>('instant');
  const [manualPracticeMode, setManualPracticeMode] =
    useState<PracticeMode>('instant');
  const [refreshing, setRefreshing] = useState(false);

  const tagOptions = useMemo<readonly KnowledgeTagOption[]>(() => {
    const baseTags =
      filters.subject === 'all'
        ? ALL_KNOWLEDGE_TAGS
        : getKnowledgeTagsBySubject(filters.subject);

    const countMap = new Map<string, number>();
    for (const q of customQuestions) {
      if (filters.subject !== 'all' && q.subject !== filters.subject) continue;
      countMap.set(q.knowledgeTag, (countMap.get(q.knowledgeTag) ?? 0) + 1);
    }

    const seen = new Set<string>();
    const options: KnowledgeTagOption[] = [];

    for (const meta of baseTags) {
      seen.add(meta.code);
      options.push({
        code: meta.code,
        label: meta.label,
        domain: meta.domain,
        count: countMap.get(meta.code) ?? 0,
      });
    }

    for (const [code, count] of countMap.entries()) {
      if (!seen.has(code)) {
        options.push({
          code,
          label: getKnowledgeTagLabel(code),
          domain: '自定义标签',
          count,
        });
      }
    }

    return options.sort((a, b) => b.count - a.count);
  }, [customQuestions, filters.subject]);

  const filteredQuestions = useMemo(
    () => filterCustomQuestions(customQuestions, filters),
    [customQuestions, filters]
  );

  const activeFilterFlag = hasActiveCustomFilters(filters);

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const revealedIdSet = useMemo(() => new Set(revealedIds), [revealedIds]);

  const selectedQuestions = useMemo(
    () => customQuestions.filter((q) => selectedIdSet.has(q.id)),
    [customQuestions, selectedIdSet]
  );

  const allFilteredSelected =
    filteredQuestions.length > 0 &&
    filteredQuestions.every((q) => selectedIdSet.has(q.id));

  const allFilteredRevealed =
    filteredQuestions.length > 0 &&
    filteredQuestions.every((q) => revealedIdSet.has(q.id));

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    const res = await refreshCustomQuestions();
    setRefreshing(false);
    if (res.ok) {
      showToast(`已同步云端自定义题库（共 ${res.count} 道云端题目）`);
    } else {
      showToast(`云端题库暂不可用：${res.error}`);
    }
  };

  const handleToggleSelect = (questionId: string) => {
    setSelectedIds((prev) =>
      prev.includes(questionId)
        ? prev.filter((id) => id !== questionId)
        : [...prev, questionId]
    );
  };

  const handleToggleAllFiltered = () => {
    const filteredIds = filteredQuestions.map((q) => q.id);
    if (allFilteredSelected) {
      const dropSet = new Set(filteredIds);
      setSelectedIds((prev) => prev.filter((id) => !dropSet.has(id)));
    } else {
      setSelectedIds((prev) => {
        const merged = new Set(prev);
        for (const id of filteredIds) merged.add(id);
        return Array.from(merged);
      });
    }
  };

  const handleToggleReveal = (questionId: string) => {
    setRevealedIds((prev) =>
      prev.includes(questionId)
        ? prev.filter((id) => id !== questionId)
        : [...prev, questionId]
    );
  };

  const handleToggleRevealAllFiltered = () => {
    const filteredIds = filteredQuestions.map((q) => q.id);
    if (allFilteredRevealed) {
      const dropSet = new Set(filteredIds);
      setRevealedIds((prev) => prev.filter((id) => !dropSet.has(id)));
    } else {
      setRevealedIds((prev) => {
        const merged = new Set(prev);
        for (const id of filteredIds) merged.add(id);
        return Array.from(merged);
      });
    }
  };

  const handleLaunchRandom = () => {
    if (filteredQuestions.length === 0) return;
    const pool = selectQuestionsWithHistory(filteredQuestions, randomCount, {
      recentHistory: recentQuestionHistory,
      records: currentAccount.records,
      activeQuestions: activeQuiz?.questions,
    });
    const session = startCustomQuiz(pool, randomPracticeMode);
    if (session) navigate('/quiz');
  };

  const handleLaunchManual = () => {
    if (selectedQuestions.length === 0) return;
    const session = startCustomQuiz(selectedQuestions, manualPracticeMode);
    if (session) navigate('/quiz');
  };

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header Strip */}
      <section className="stationery-sheet p-5 md:p-6 space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between border-b border-rule-divider dark:border-dark-rule-divider pb-4">
          <div className="flex items-start gap-3">
            <BookOpenCheck
              className="mt-0.5 h-6 w-6 shrink-0 text-primary dark:text-dark-success"
              strokeWidth={1.5}
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-serif text-xl font-bold text-on-surface dark:text-dark-on-surface">
                  自定义题库刷题室
                </h1>
                <span
                  className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                    backendOnline
                      ? 'border-success/45 bg-success-container dark:bg-dark-success-container text-success'
                      : 'border-surface-border dark:border-dark-surface-border bg-surface-muted dark:bg-dark-surface-muted text-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {backendOnline ? (
                    <>
                      <Cloud className="h-3 w-3" strokeWidth={1.5} />
                      云端题库同步中
                    </>
                  ) : (
                    <>
                      <CloudOff className="h-3 w-3" strokeWidth={1.5} />
                      本地离线题库
                    </>
                  )}
                </span>
              </div>
              <p className="mt-1 text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
                汇集家长/教研在后台录入的云端自定义题目与 AI 智能粘贴 / JSON / CSV 题包，支持按看图、听力、跟读等题型筛选抽题与手动组卷。
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              disabled={refreshing}
              onClick={handleRefresh}
              className="stationery-btn-outline inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
                strokeWidth={1.5}
              />
              <span>{refreshing ? '刷新中...' : '刷新云端题库'}</span>
            </button>

            <Link
              to="/admin"
              className="stationery-btn-outline inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>前往后台出题</span>
            </Link>

            <button
              type="button"
              onClick={openImportModal}
              className="stationery-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold"
            >
              <FolderUp className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>AI 模板 / 智能导入</span>
            </button>
          </div>
        </div>

        {/* Quick Stats Ledger Strip */}
        <div className="grid grid-cols-3 divide-x divide-rule-divider dark:divide-dark-rule-divider text-center sm:text-left">
          <div className="pr-3">
            <p className="text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
              可用自定义总题量
            </p>
            <p className="mt-0.5 font-mono text-lg md:text-xl font-bold text-on-surface dark:text-dark-on-surface tabular-nums">
              {customQuestions.length}
              <span className="ml-1 font-body text-xs font-normal text-on-surface-variant dark:text-dark-on-surface-variant">
                题
              </span>
            </p>
          </div>
          <div className="px-3">
            <p className="text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
              当前筛选命中
            </p>
            <p className="mt-0.5 font-mono text-lg md:text-xl font-bold text-primary dark:text-dark-success tabular-nums">
              {filteredQuestions.length}
              <span className="ml-1 font-body text-xs font-normal text-on-surface-variant dark:text-dark-on-surface-variant">
                题
              </span>
            </p>
          </div>
          <div className="pl-3">
            <p className="text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
              已手动点选组卷
            </p>
            <p className="mt-0.5 font-mono text-lg md:text-xl font-bold text-warning tabular-nums">
              {selectedQuestions.length}
              <span className="ml-1 font-body text-xs font-normal text-on-surface-variant dark:text-dark-on-surface-variant">
                题
              </span>
            </p>
          </div>
        </div>
      </section>

      {/* Rich Multi-Dimensional Filter & Search Bar */}
      <CustomFilterBar
        filters={filters}
        tagOptions={tagOptions}
        totalCount={customQuestions.length}
        filteredCount={filteredQuestions.length}
        hasActiveFilters={activeFilterFlag}
        onChangeFilters={setFilters}
        onResetFilters={() => setFilters(INITIAL_CUSTOM_FILTERS)}
      />

      {/* Empty State vs 8:4 Open-Book Spread */}
      {customQuestions.length === 0 ? (
        <section className="stationery-sheet p-8 md:p-12 text-center space-y-4">
          <BookOpenCheck
            className="mx-auto h-10 w-10 text-primary dark:text-dark-success"
            strokeWidth={1.5}
          />
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="font-serif text-lg font-bold text-on-surface dark:text-dark-on-surface">
              当前暂无可用的自定义练习题
            </h2>
            <p className="text-xs leading-relaxed text-on-surface-variant dark:text-dark-on-surface-variant">
              家长或教研老师可在后台录题并同步到云端，也可直接在此处批量导入 JSON / CSV 题包，随后即可自由抽题或点选组卷练习。
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1 no-print">
            <Link
              to="/admin"
              className="stationery-btn-primary inline-flex items-center gap-1.5 px-4 py-2.5 text-xs md:text-sm font-bold"
            >
              <SlidersHorizontal className="h-4 w-4" strokeWidth={1.5} />
              前往后台出题
            </Link>
            <button
              type="button"
              onClick={openImportModal}
              className="stationery-btn-outline inline-flex items-center gap-1.5 px-4 py-2.5 text-xs md:text-sm font-semibold"
            >
              <FolderUp className="h-4 w-4" strokeWidth={1.5} />
              导入 JSON / CSV 题库
            </button>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 8 Columns: Manual Selection Question Ledger */}
          <div className="lg:col-span-8 space-y-4">
            {filteredQuestions.length === 0 ? (
              <section className="stationery-sheet p-8 md:p-10 text-center space-y-4">
                <h2 className="font-serif text-lg font-bold text-on-surface dark:text-dark-on-surface">
                  当前筛选条件下暂无匹配题目
                </h2>
                <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
                  可放宽学科、年级、知识点或关键词条件，或补充新的自定义题目。
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5 no-print">
                  <button
                    type="button"
                    onClick={() => setFilters(INITIAL_CUSTOM_FILTERS)}
                    className="stationery-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold"
                  >
                    <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                    清空筛选条件
                  </button>
                  <Link
                    to="/admin"
                    className="stationery-btn-outline inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.5} />
                    前往后台出题
                  </Link>
                  <button
                    type="button"
                    onClick={openImportModal}
                    className="stationery-btn-outline inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
                  >
                    <FolderUp className="h-3.5 w-3.5" strokeWidth={1.5} />
                    导入 JSON/CSV
                  </button>
                </div>
              </section>
            ) : (
              <section className="stationery-sheet overflow-hidden">
                {/* Sheet Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule-divider dark:border-dark-rule-divider bg-surface-muted/45 dark:bg-dark-surface-muted/50 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <h2 className="font-serif text-base font-bold text-on-surface dark:text-dark-on-surface">
                      手动点选组卷题目单
                    </h2>
                    <span className="font-mono text-xs text-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      共 {filteredQuestions.length} 题
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 no-print">
                    <button
                      type="button"
                      onClick={handleToggleRevealAllFiltered}
                      className="inline-flex items-center gap-1 rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2.5 py-1 text-xs font-semibold text-on-surface-variant dark:text-dark-on-surface-variant hover:border-primary hover:text-on-surface dark:hover:text-dark-on-surface transition-colors"
                    >
                      {allFilteredRevealed ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>全部收起答案</span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>全部预览答案</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleAllFiltered}
                      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                        allFilteredSelected
                          ? 'border-primary bg-highlighter-soft dark:bg-dark-highlighter-soft text-on-surface dark:text-highlighter'
                          : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-primary dark:text-dark-success hover:border-primary'
                      }`}
                    >
                      <CheckSquare className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span className="tabular-nums">
                        {allFilteredSelected
                          ? '取消全选当前筛选'
                          : `全选当前筛选 (${filteredQuestions.length})`}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Ruled Questions List */}
                <div className="divide-y divide-rule-divider dark:divide-dark-rule-divider">
                  {filteredQuestions.map((question, idx) => (
                    <CustomQuestionRow
                      key={question.id}
                      question={question}
                      index={idx}
                      selected={selectedIdSet.has(question.id)}
                      answerRevealed={revealedIdSet.has(question.id)}
                      onToggleSelect={handleToggleSelect}
                      onToggleAnswerReveal={handleToggleReveal}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Sticky Manual Launch Bar */}
            <CustomManualSelectionBar
              selectedCount={selectedQuestions.length}
              practiceMode={manualPracticeMode}
              onPracticeModeChange={setManualPracticeMode}
              onClearSelection={() => setSelectedIds([])}
              onLaunchManual={handleLaunchManual}
            />
          </div>

          {/* Right 4 Columns: Random Draw Launch Workflow */}
          <CustomRandomLaunchCard
            className="lg:col-span-4"
            filteredCount={filteredQuestions.length}
            randomCount={randomCount}
            practiceMode={randomPracticeMode}
            onRandomCountChange={setRandomCount}
            onPracticeModeChange={setRandomPracticeMode}
            onLaunchRandom={handleLaunchRandom}
          />
        </div>
      )}
    </div>
  );
};

export default CustomPracticePage;
