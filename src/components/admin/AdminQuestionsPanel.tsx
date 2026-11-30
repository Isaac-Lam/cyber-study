import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  FileUp,
  Headphones,
  Image as ImageIcon,
  Mic,
  PencilLine,
  Plus,
  RefreshCw,
  Search,
  Tag,
  Trash2,
  UserCheck,
  Volume2,
} from 'lucide-react';
import {
  DIFFICULTIES,
  GRADES,
  SUBJECT_EDITIONS,
} from '../../data/curriculumData';
import { getKnowledgeTagLabel } from '../../data/taxonomy';
import { triggerFileDownload } from '../../utils/questionImportParser';
import { ThreeStepExplanation } from '../ThreeStepExplanation';
import { AdminQuestionForm } from './AdminQuestionForm';
import type {
  GradeNumber,
  QuestionItem,
  SubjectId,
  UserAccount,
} from '../../types/study';

export interface AdminQuestionsPanelProps {
  readonly questions: readonly QuestionItem[];
  readonly currentAccount: UserAccount;
  readonly authToken?: string | null;
  readonly backendOnline: boolean;
  readonly isOfflineMode: boolean;
  readonly isRefreshing: boolean;
  readonly onCreateQuestion: (
    item: QuestionItem,
    isPublic: boolean
  ) => Promise<boolean>;
  readonly onUpdateQuestion: (
    id: string,
    item: QuestionItem,
    isPublic: boolean
  ) => Promise<boolean>;
  readonly onDeleteQuestion: (id: string) => Promise<void>;
  readonly onRefreshQuestions: () => Promise<void>;
  readonly onOpenImportModal: () => void;
  readonly className?: string;
}

type SubjectFilter = 'all' | SubjectId;
type ScopeFilter = 'all' | 'mine' | 'public' | 'private';

const QUESTION_TYPE_LABELS: Readonly<Record<QuestionItem['type'], string>> = {
  single: '单选',
  boolean: '判断',
  fill: '填空',
  listening: '听力',
  speaking: '跟读',
};

export const AdminQuestionsPanel: React.FC<AdminQuestionsPanelProps> = ({
  questions,
  currentAccount,
  authToken,
  backendOnline,
  isOfflineMode,
  isRefreshing,
  onCreateQuestion,
  onUpdateQuestion,
  onDeleteQuestion,
  onRefreshQuestions,
  onOpenImportModal,
  className = '',
}) => {
  const formContainerRef = useRef<HTMLDivElement | null>(null);
  const [isFormExpanded, setIsFormExpanded] = useState<boolean>(true);
  const [editingQuestion, setEditingQuestion] = useState<QuestionItem | null>(
    null
  );
  const [isSubmittingForm, setIsSubmittingForm] = useState<boolean>(false);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [subjectFilter, setSubjectFilter] = useState<SubjectFilter>('all');
  const [gradeFilter, setGradeFilter] = useState<'all' | GradeNumber>('all');
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');

  const [expandedExplanationIds, setExpandedExplanationIds] = useState<
    readonly string[]
  >([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filteredQuestions = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    return questions.filter((q) => {
      if (subjectFilter !== 'all' && q.subject !== subjectFilter) return false;
      if (gradeFilter !== 'all' && q.grade !== gradeFilter) return false;
      if (scopeFilter === 'mine') {
        const isMine = q.createdBy
          ? q.createdBy === currentAccount.id
          : true;
        if (!isMine) return false;
      } else if (scopeFilter === 'public') {
        if (q.isPublic === false) return false;
      } else if (scopeFilter === 'private') {
        if (q.isPublic !== false) return false;
      }

      if (qLower) {
        const tagLabel = getKnowledgeTagLabel(q.knowledgeTag).toLowerCase();
        const hay = [
          q.stem,
          q.answer,
          q.unitTitle,
          q.createdByName ?? '',
          q.knowledgeTag,
          tagLabel,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });
  }, [
    questions,
    searchQuery,
    subjectFilter,
    gradeFilter,
    scopeFilter,
    currentAccount.id,
  ]);

  const handleFormSubmit = async (
    item: QuestionItem,
    isPublic: boolean,
    isEditing: boolean
  ): Promise<boolean> => {
    setIsSubmittingForm(true);
    const ok =
      isEditing && editingQuestion
        ? await onUpdateQuestion(editingQuestion.id, item, isPublic)
        : await onCreateQuestion(item, isPublic);
    setIsSubmittingForm(false);

    if (ok && isEditing) {
      setEditingQuestion(null);
    }
    return ok;
  };

  const handleStartEdit = (question: QuestionItem) => {
    setEditingQuestion(question);
    setIsFormExpanded(true);
    window.setTimeout(() => {
      formContainerRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 50);
  };

  const handleConfirmDelete = async (questionId: string) => {
    setDeletingId(questionId);
    await onDeleteQuestion(questionId);
    setDeletingId(null);
    setConfirmDeleteId(null);
    if (editingQuestion?.id === questionId) {
      setEditingQuestion(null);
    }
  };

  const toggleExplanation = (id: string) => {
    setExpandedExplanationIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleExportJson = () => {
    const targetList =
      filteredQuestions.length > 0 ? filteredQuestions : questions;
    if (targetList.length === 0) return;
    triggerFileDownload(
      'Cyber智学_自定义题库备份.json',
      JSON.stringify(targetList, null, 2),
      'application/json;charset=utf-8'
    );
  };

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Action Toolbar */}
      <section className="stationery-sheet p-4 md:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="font-serif text-base font-bold text-on-surface dark:text-dark-on-surface">
            自定义题库录入与台账管理
          </h2>
          <p className="font-mono text-xs text-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            当前共 {questions.length} 道题目（其中筛选显示{' '}
            {filteredQuestions.length} 道）
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsFormExpanded((prev) => !prev)}
            className="stationery-btn-outline inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
          >
            {isFormExpanded ? (
              <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.5} />
            ) : (
              <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
            )}
            <span>{isFormExpanded ? '收起录入表单' : '展开单题录入'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenImportModal}
            className="stationery-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold"
          >
            <FileUp className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>AI 模板 / 智能批量导入</span>
          </button>

          <button
            type="button"
            disabled={questions.length === 0}
            onClick={handleExportJson}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold ${
              questions.length > 0
                ? 'stationery-btn-outline'
                : 'rounded-md border border-surface-border dark:border-dark-surface-border bg-surface-muted dark:bg-dark-surface-muted text-on-surface-variant dark:text-dark-on-surface-variant cursor-not-allowed'
            }`}
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>导出 JSON 备份</span>
          </button>

          {backendOnline && !isOfflineMode && (
            <button
              type="button"
              disabled={isRefreshing}
              onClick={() => void onRefreshQuestions()}
              className="stationery-btn-outline inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
                strokeWidth={1.5}
              />
              <span>{isRefreshing ? '刷新中...' : '刷新云端'}</span>
            </button>
          )}
        </div>
      </section>

      {/* Single Question Create / Edit Form */}
      {isFormExpanded && (
        <div ref={formContainerRef}>
          <AdminQuestionForm
            editingQuestion={editingQuestion}
            defaultGrade={currentAccount.grade}
            authToken={authToken}
            backendOnline={backendOnline}
            isAuthenticated={Boolean(currentAccount.isAuthenticated)}
            isSubmitting={isSubmittingForm}
            onSubmitQuestion={handleFormSubmit}
            onCancelEdit={() => setEditingQuestion(null)}
          />
        </div>
      )}

      {/* Questions Ledger Sheet */}
      <section className="stationery-sheet p-5 md:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule-divider dark:border-dark-rule-divider pb-4">
          <div>
            <h3 className="font-serif text-base font-bold text-on-surface dark:text-dark-on-surface">
              已录入自定义题目台账
            </h3>
            <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
              {currentAccount.role === 'admin' && !isOfflineMode
                ? '教研管理员可编辑或删除全站任意自定义题目'
                : '伴学家长可编辑或删除本人创建的云端题目；他人公开题目为只读参考'}
            </p>
          </div>
        </div>

        {/* Multi-Dimensional Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-on-surface-variant dark:text-dark-on-surface-variant"
              strokeWidth={1.5}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索题干、考点或出题人..."
              className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted pl-8 pr-3 py-2 text-xs text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
            />
          </div>

          <select
            aria-label="按学科筛选题目"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value as SubjectFilter)}
            className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 text-xs font-semibold text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
          >
            <option value="all">全部学科</option>
            {(['chinese', 'math', 'english'] as const).map((sub) => (
              <option key={sub} value={sub}>
                {SUBJECT_EDITIONS[sub].name}
              </option>
            ))}
          </select>

          <select
            aria-label="按年级筛选题目"
            value={gradeFilter}
            onChange={(e) => {
              const val = e.target.value;
              setGradeFilter(
                val === 'all' ? 'all' : (Number(val) as GradeNumber)
              );
            }}
            className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 text-xs font-semibold text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
          >
            <option value="all">全部年级 (1–6)</option>
            {GRADES.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>

          <select
            aria-label="按可见范围筛选题目"
            value={scopeFilter}
            onChange={(e) => setScopeFilter(e.target.value as ScopeFilter)}
            className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 text-xs font-semibold text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
          >
            <option value="all">全部范围与归属</option>
            <option value="mine">仅看我发布的</option>
            <option value="public">全站学生可见</option>
            <option value="private">仅自己可见</option>
          </select>
        </div>

        {/* Ledger Rows */}
        {filteredQuestions.length === 0 ? (
          <div className="rounded-md border border-rule-divider dark:border-dark-rule-divider bg-background/60 dark:bg-dark-surface-muted/40 p-10 text-center space-y-2">
            <p className="font-serif text-base font-bold text-on-surface dark:text-dark-on-surface">
              {questions.length === 0
                ? '暂无自定义题目记录'
                : '当前筛选条件下未找到匹配题目'}
            </p>
            <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
              {questions.length === 0
                ? '可使用上方「单题可视化录入」或点击「批量导入 (JSON / CSV)」添加同步习题。'
                : '请尝试清空搜索关键字或切换学科、年级筛选。'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-rule-divider dark:divide-dark-rule-divider border-y border-rule-divider dark:border-dark-rule-divider">
            {filteredQuestions.map((q) => {
              const isBackendQuestion = Boolean(q.createdBy);
              const isOwner = isBackendQuestion
                ? q.createdBy === currentAccount.id
                : true;
              const canEditBackend =
                isBackendQuestion &&
                backendOnline &&
                !isOfflineMode &&
                Boolean(currentAccount.isAuthenticated) &&
                (currentAccount.role === 'admin' || isOwner);
              const canDelete = isBackendQuestion
                ? canEditBackend
                : true;
              const diffLabel =
                DIFFICULTIES.find((d) => d.id === q.difficulty)?.label ??
                '同步提升';
              const isExpanded = expandedExplanationIds.includes(q.id);
              const isBeingEdited = editingQuestion?.id === q.id;

              return (
                <article
                  key={q.id}
                  className={`py-4 px-2 space-y-2.5 transition-colors ${
                    isBeingEdited
                      ? 'bg-highlighter-soft/50 dark:bg-dark-highlighter-soft/35'
                      : ''
                  }`}
                >
                  {/* Top Metadata Strip */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="rounded-sm border border-primary/40 bg-primary-container dark:bg-dark-primary-container px-2 py-0.5 font-semibold text-primary dark:text-dark-success">
                        {SUBJECT_EDITIONS[q.subject].name} · {q.volumeLabel}
                      </span>

                      <span className="rounded-sm border border-surface-border dark:border-dark-surface-border bg-surface-muted/60 dark:bg-dark-surface-muted px-2 py-0.5 font-medium text-on-surface dark:text-dark-on-surface">
                        {QUESTION_TYPE_LABELS[q.type]} · {diffLabel}
                      </span>

                      {(q.imageUrl || q.svgPreset) && (
                        <span className="inline-flex items-center gap-1 rounded-sm border border-success/40 bg-success-container/60 dark:bg-dark-success-container/50 px-2 py-0.5 font-semibold text-success dark:text-dark-success">
                          <ImageIcon className="h-3 w-3" strokeWidth={1.5} />
                          <span>{q.imageUrl ? '配图' : '示意图'}</span>
                        </span>
                      )}

                      {q.audioUrl && (
                        <span className="inline-flex items-center gap-1 rounded-sm border border-primary/40 bg-primary-container/60 dark:bg-dark-primary-container/50 px-2 py-0.5 font-semibold text-primary dark:text-dark-success">
                          <Volume2 className="h-3 w-3" strokeWidth={1.5} />
                          <span>音频</span>
                        </span>
                      )}

                      {q.type === 'listening' && !q.audioUrl && q.listeningText && (
                        <span className="inline-flex items-center gap-1 rounded-sm border border-surface-border dark:border-dark-surface-border px-2 py-0.5 text-on-surface-variant dark:text-dark-on-surface-variant">
                          <Headphones className="h-3 w-3" strokeWidth={1.5} />
                          <span>语音朗读</span>
                        </span>
                      )}

                      {q.type === 'speaking' && (
                        <span className="inline-flex items-center gap-1 rounded-sm border border-primary/35 px-2 py-0.5 text-primary dark:text-dark-success">
                          <Mic className="h-3 w-3" strokeWidth={1.5} />
                          <span>口语跟读</span>
                        </span>
                      )}

                      <span className="inline-flex items-center gap-1 rounded-sm border border-surface-border dark:border-dark-surface-border px-2 py-0.5 text-on-surface-variant dark:text-dark-on-surface-variant">
                        <Tag
                          className="h-3 w-3 text-primary dark:text-dark-success"
                          strokeWidth={1.5}
                        />
                        <span>{getKnowledgeTagLabel(q.knowledgeTag)}</span>
                      </span>

                      <span className="inline-flex items-center gap-1 rounded-sm border border-surface-border dark:border-dark-surface-border px-2 py-0.5 text-on-surface-variant dark:text-dark-on-surface-variant">
                        <UserCheck className="h-3 w-3" strokeWidth={1.5} />
                        <span>
                          {q.createdByName
                            ? `出题：${q.createdByName}`
                            : '本地暂存'}
                        </span>
                      </span>

                      {q.isPublic === false ? (
                        <span className="inline-flex items-center gap-1 rounded-sm border border-warning/40 bg-warning-container dark:bg-dark-warning-container px-2 py-0.5 font-semibold text-warning dark:text-dark-warning">
                          <EyeOff className="h-3 w-3" strokeWidth={1.5} />
                          <span>仅自己可见</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-sm border border-success/40 bg-success-container dark:bg-dark-success-container px-2 py-0.5 font-semibold text-success dark:text-dark-success">
                          <Eye className="h-3 w-3" strokeWidth={1.5} />
                          <span>
                            {isBackendQuestion ? '全站学生可见' : '本地可用'}
                          </span>
                        </span>
                      )}
                    </div>

                    {/* Row Actions */}
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleExplanation(q.id)}
                        className="rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2.5 py-1 text-[11px] font-medium text-on-surface-variant dark:text-dark-on-surface-variant hover:border-primary hover:text-on-surface dark:hover:text-dark-on-surface transition-colors inline-flex items-center gap-1"
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-3 w-3" strokeWidth={1.5} />
                        ) : (
                          <ChevronDown className="h-3 w-3" strokeWidth={1.5} />
                        )}
                        <span>{isExpanded ? '收起解析' : '三步解析'}</span>
                      </button>

                      {canEditBackend && (
                        <button
                          type="button"
                          onClick={() => handleStartEdit(q)}
                          className="stationery-btn-outline inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold"
                        >
                          <PencilLine className="h-3 w-3" strokeWidth={1.5} />
                          <span>编辑</span>
                        </button>
                      )}

                      {canDelete ? (
                        confirmDeleteId === q.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={deletingId === q.id}
                              onClick={() => void handleConfirmDelete(q.id)}
                              className="rounded-md border border-warning bg-warning px-2.5 py-1 text-[11px] font-bold text-on-primary"
                            >
                              {deletingId === q.id ? '删除中...' : '确认删除'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-md border border-surface-border dark:border-dark-surface-border px-2 py-1 text-[11px] font-medium text-on-surface-variant dark:text-dark-on-surface-variant"
                            >
                              取消
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(q.id)}
                            aria-label="删除自定义题目"
                            className="inline-flex items-center gap-1 rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2.5 py-1 text-[11px] font-semibold text-warning dark:text-dark-warning hover:border-warning transition-colors"
                          >
                            <Trash2 className="h-3 w-3" strokeWidth={1.5} />
                            <span>删除</span>
                          </button>
                        )
                      ) : (
                        <span className="rounded-sm border border-surface-border dark:border-dark-surface-border px-2 py-1 text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
                          他人公开题（只读）
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Stem & Answer */}
                  <div className="space-y-1.5">
                    <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
                      {q.unitTitle}（{q.pageRange}）
                    </p>
                    <p className="whitespace-pre-line text-sm font-semibold leading-relaxed text-on-surface dark:text-dark-on-surface">
                      {q.stem}
                    </p>

                    {q.options && q.options.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-0.5">
                        {q.options.map((opt) => {
                          const isAns =
                            opt.trim().toLowerCase() ===
                            q.answer.trim().toLowerCase();
                          return (
                            <span
                              key={opt}
                              className={`rounded-sm border px-2 py-0.5 text-xs ${
                                isAns
                                  ? 'border-success bg-success-container dark:bg-dark-success-container font-semibold text-success dark:text-dark-success'
                                  : 'border-surface-border dark:border-dark-surface-border bg-background/60 dark:bg-dark-surface-muted text-on-surface-variant dark:text-dark-on-surface-variant'
                              }`}
                            >
                              {opt}
                            </span>
                          );
                        })}
                      </div>
                    )}

                    <p className="text-xs font-semibold text-success dark:text-dark-success">
                      标准答案：{q.answer}
                      {q.acceptedAnswers && q.acceptedAnswers.length > 0 && (
                        <span className="ml-2 font-normal text-on-surface-variant dark:text-dark-on-surface-variant">
                          （可接受：{q.acceptedAnswers.join(' / ')}）
                        </span>
                      )}
                    </p>
                  </div>

                  {/* Expandable 3-Step Explanation */}
                  {isExpanded && (
                    <div className="pt-2">
                      <ThreeStepExplanation
                        explanation={q.explanation}
                        knowledgeTag={q.knowledgeTag}
                        compact
                      />
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export default AdminQuestionsPanel;
