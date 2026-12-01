import React from 'react';
import {
  Atom,
  BookOpen,
  Calculator,
  Check,
  Compass,
  Dna,
  ExternalLink,
  FileText,
  FlaskConical,
  FolderUp,
  Globe,
  Landmark,
  Lock,
  PenLine,
  Scale,
  Zap,
} from 'lucide-react';
import {
  getStageForGrade,
  getSubjectEditionForGrade,
  getSubjectsForGrade,
  getVolumeFreePepInfo,
  GRADES,
  SEMESTERS,
  STAGES,
  SUBJECT_EDITIONS,
} from '../data/curriculumData';
import { getQuestionCountByUnit, getSubjectBankCount } from '../data/questionBank';
import type {
  GradeNumber,
  QuestionItem,
  Semester,
  StageId,
  SubjectId,
  TextbookUnit,
} from '../types/study';

export interface TextbookFilterPanelProps {
  readonly grade: GradeNumber;
  readonly semester: Semester;
  readonly subject: SubjectId;
  readonly units: readonly TextbookUnit[];
  readonly selectedUnitIds: readonly string[];
  readonly customQuestions: readonly QuestionItem[];
  readonly isGradeLocked: boolean;
  readonly onGradeChange: (grade: GradeNumber) => void;
  readonly onSemesterChange: (semester: Semester) => void;
  readonly onSubjectChange: (subject: SubjectId) => void;
  readonly onToggleUnit: (unitId: string) => void;
  readonly onSelectAllUnits: () => void;
  readonly onClearUnits: () => void;
  readonly onOpenImportModal: () => void;
}

const SUBJECT_ICONS: Readonly<
  Record<SubjectId, React.ComponentType<{ className?: string; strokeWidth?: number }>>
> = {
  chinese: PenLine,
  math: Calculator,
  english: Globe,
  morality: Scale,
  science: Atom,
  history: Landmark,
  geography: Compass,
  biology: Dna,
  physics: Zap,
  chemistry: FlaskConical,
};

const SUBJECT_SHORT_STAMP: Readonly<Record<SubjectId, string>> = {
  chinese: '语 · 统编',
  math: '数 · 人教',
  english: '英 · 人教',
  morality: '道法 · 统编',
  science: '科 · 人教',
  history: '历 · 统编',
  geography: '地 · 人教',
  biology: '生 · 人教',
  physics: '物 · 人教',
  chemistry: '化 · 人教',
};

export const TextbookFilterPanel: React.FC<TextbookFilterPanelProps> = ({
  grade,
  semester,
  subject,
  units,
  selectedUnitIds,
  customQuestions,
  isGradeLocked,
  onGradeChange,
  onSemesterChange,
  onSubjectChange,
  onToggleUnit,
  onSelectAllUnits,
  onClearUnits,
  onOpenImportModal,
}) => {
  const activeStage: StageId = getStageForGrade(grade);
  const stageGrades = GRADES.filter((g) => g.stage === activeStage);
  const availableSubjects = getSubjectsForGrade(grade);
  const pepInfo = getVolumeFreePepInfo(grade, semester, subject);
  const currentPdfPath = pepInfo.bookTitle || pepInfo.textbookPdfPath;

  const selectedTotalQuestions = units
    .filter((u) => selectedUnitIds.includes(u.id))
    .reduce((sum, u) => sum + getQuestionCountByUnit(u.id, customQuestions).total, 0);

  const handleStageSwitch = (stageId: StageId) => {
    if (isGradeLocked || stageId === activeStage) return;
    const firstGrade = GRADES.find((g) => g.stage === stageId);
    if (firstGrade) onGradeChange(firstGrade.id);
  };

  return (
    <div className="stationery-sheet overflow-hidden">
      {/* Top Stage + Loose-Leaf Grade Index Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule-divider dark:border-dark-rule-divider bg-surface-muted/45 dark:bg-dark-surface-muted/50 px-3 sm:px-5 pt-2.5">
        <div className="flex items-end gap-2 overflow-x-auto no-scrollbar">
          {/* Primary / Junior Stage Switcher */}
          <div className="mb-1.5 inline-flex shrink-0 rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface p-0.5">
            {STAGES.map((st) => {
              const active = st.id === activeStage;
              const disabled = isGradeLocked && !active;
              return (
                <button
                  key={st.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleStageSwitch(st.id)}
                  className={`rounded-sm px-2.5 py-1 text-xs font-bold transition-colors ${
                    active
                      ? 'bg-primary text-on-primary'
                      : disabled
                        ? 'text-on-surface-variant/40 cursor-not-allowed'
                        : 'text-on-surface-variant dark:text-dark-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {st.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-end gap-1">
            {stageGrades.map((g) => {
              const active = g.id === grade;
              const disabled = isGradeLocked && !active;
              return (
                <button
                  key={g.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onGradeChange(g.id)}
                  className={`relative shrink-0 rounded-t-md px-3.5 py-2 text-xs sm:text-sm transition-colors ${
                    active
                      ? '-mb-px border-x border-t-[2px] border-x-surface-border dark:border-x-dark-surface-border border-t-primary bg-highlighter-soft dark:bg-dark-highlighter-soft font-bold text-primary dark:text-highlighter'
                      : disabled
                        ? 'text-on-surface-variant/40 dark:text-dark-on-surface-variant/35 cursor-not-allowed'
                        : 'text-on-surface-variant dark:text-dark-on-surface-variant hover:text-on-surface dark:hover:text-dark-on-surface font-medium'
                  }`}
                >
                  {active && (
                    <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-sm bg-primary align-middle" />
                  )}
                  {g.label}
                </button>
              );
            })}
          </div>
        </div>

        {isGradeLocked && (
          <span className="hidden sm:inline-flex items-center gap-1 pb-2 text-[11px] font-medium text-primary">
            <Lock className="h-3.5 w-3.5" strokeWidth={1.5} />
            已锁定年级
          </span>
        )}
      </div>

      {/* Main Sheet Body */}
      <div className="p-5 md:p-6 space-y-6">
        {/* Semester & Subject Section */}
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <h2 className="font-serif text-base font-bold text-on-surface dark:text-dark-on-surface">
                学期与科目选择
              </h2>
              <span className="hidden sm:inline font-mono text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
                / FreePEP · 人教社官方同步
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenImportModal}
                className="inline-flex items-center gap-1 rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2.5 py-1 text-xs font-medium text-on-surface-variant dark:text-dark-on-surface-variant hover:border-primary hover:text-primary transition-colors"
              >
                <FolderUp className="h-3.5 w-3.5" strokeWidth={1.5} />
                导入题库
                {customQuestions.length > 0 && (
                  <span className="font-mono font-bold text-primary tabular-nums">
                    +{customQuestions.length}
                  </span>
                )}
              </button>

              <div className="inline-flex rounded-md border border-surface-border dark:border-dark-surface-border bg-surface-muted/50 dark:bg-dark-surface-muted p-0.5">
                {SEMESTERS.map((sem) => {
                  const active = sem.id === semester;
                  return (
                    <button
                      key={sem.id}
                      type="button"
                      onClick={() => onSemesterChange(sem.id)}
                      className={`rounded-sm px-3 py-1 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-primary text-on-primary'
                          : 'text-on-surface-variant dark:text-dark-on-surface-variant hover:text-on-surface dark:hover:text-dark-on-surface'
                      }`}
                    >
                      {sem.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Dynamic Book-Cover Subject Tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {availableSubjects.map((subId) => {
              const meta = SUBJECT_EDITIONS[subId];
              const Icon = SUBJECT_ICONS[subId];
              const active = subject === subId;
              const editionForGrade = getSubjectEditionForGrade(subId, grade);
              const bankCount = getSubjectBankCount(subId, customQuestions);

              return (
                <button
                  key={subId}
                  type="button"
                  onClick={() => onSubjectChange(subId)}
                  className={`relative text-left rounded-md p-4 transition-all ${
                    active
                      ? 'border-[1.5px] border-primary bg-primary-container/40 dark:bg-dark-primary-container/50 shadow-keycap-soft dark:shadow-keycap-dark'
                      : 'border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface hover:border-primary/60'
                  }`}
                >
                  {active && (
                    <span className="absolute right-2.5 top-0 -translate-y-1/2 rounded-sm bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-on-primary">
                      当前学习
                    </span>
                  )}

                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="rounded-sm border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2 py-0.5 text-[11px] font-medium text-on-surface-variant dark:text-dark-on-surface-variant">
                      {SUBJECT_SHORT_STAMP[subId]}
                    </span>
                    <Icon
                      className={`h-4 w-4 ${
                        active
                          ? 'text-primary'
                          : 'text-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                      strokeWidth={1.5}
                    />
                  </div>

                  <h3 className="font-serif text-base font-bold text-on-surface dark:text-dark-on-surface">
                    {meta.name} · {editionForGrade}
                  </h3>

                  <p className="mt-1.5 font-mono text-xs text-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    目录题量：{bankCount} 题
                  </p>
                </button>
              );
            })}
          </div>

          {/* Single-Line Textbook Citation Bar with Working Portal & FreePEP Index Links */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-rule-divider dark:border-dark-rule-divider bg-surface-muted/50 dark:bg-dark-surface-muted/60 px-3 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <FileText
                className="h-3.5 w-3.5 text-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
                strokeWidth={1.5}
              />
              <span className="truncate font-medium text-on-surface dark:text-dark-on-surface">
                {currentPdfPath}
              </span>
              {pepInfo.bookId && (
                <span className="rounded-sm border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-1.5 py-0.5 font-mono text-[10px] text-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  书号 {pepInfo.bookId}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0 no-print">
              <a
                href={pepInfo.portalUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
              >
                人教社官方查阅
                <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
              </a>
              <a
                href={pepInfo.indexUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-on-surface-variant dark:text-dark-on-surface-variant hover:text-primary hover:underline"
              >
                FreePEP 目录
                <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
              </a>
            </div>
          </div>
        </div>

        {/* Fine Horizontal Rule Separator */}
        <hr className="border-rule-divider dark:border-dark-rule-divider" />

        {/* Complete Textbook Units Ruled Notebook Checklist */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-baseline gap-2">
              <h2 className="font-serif text-base font-bold text-on-surface dark:text-dark-on-surface">
                本册全部单元章节（多选）
              </h2>
              <span className="font-mono text-xs text-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                共 {units.length} 个单元
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs font-medium">
              <button
                type="button"
                onClick={onSelectAllUnits}
                className="text-primary hover:underline"
              >
                全选本册 ({units.length})
              </button>
              <span className="text-surface-border dark:text-dark-surface-border">|</span>
              <button
                type="button"
                onClick={onClearUnits}
                className="text-on-surface-variant dark:text-dark-on-surface-variant hover:text-on-surface dark:hover:text-dark-on-surface"
              >
                清空
              </button>
            </div>
          </div>

          {/* Clean Ruled Rows (NO nested cards inside cards) */}
          <div className="divide-y divide-rule-divider dark:divide-dark-rule-divider border-t border-b border-rule-divider dark:border-dark-rule-divider">
            {units.map((unit) => {
              const checked = selectedUnitIds.includes(unit.id);
              const counts = getQuestionCountByUnit(unit.id, customQuestions);
              return (
                <button
                  key={unit.id}
                  type="button"
                  onClick={() => onToggleUnit(unit.id)}
                  className={`w-full flex items-center justify-between gap-3 py-3 px-2 text-left transition-colors ${
                    checked
                      ? 'bg-highlighter-soft/55 dark:bg-dark-highlighter-soft/40'
                      : 'hover:bg-surface-muted/40 dark:hover:bg-dark-surface-muted/40'
                  }`}
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <span
                      className={`mt-0.5 sm:mt-0 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-sm border-[1.5px] transition-colors ${
                        checked
                          ? 'border-primary bg-primary text-on-primary'
                          : 'border-on-surface-variant/50 bg-surface dark:bg-dark-surface'
                      }`}
                    >
                      {checked && <Check className="h-3 w-3" strokeWidth={2.5} />}
                    </span>

                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span
                        className={`text-sm ${
                          checked
                            ? 'font-semibold text-on-surface dark:text-dark-on-surface'
                            : 'font-normal text-on-surface dark:text-dark-on-surface'
                        }`}
                      >
                        {unit.title}
                      </span>
                      <span className="rounded-sm border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-1.5 py-0.5 text-[10px] font-medium text-on-surface-variant dark:text-dark-on-surface-variant">
                        {unit.focusTag}
                      </span>
                      {counts.custom > 0 && (
                        <span className="rounded-sm border border-warning/40 bg-warning-container dark:bg-dark-warning-container px-1.5 py-0.5 font-mono text-[10px] font-semibold text-warning tabular-nums">
                          +{counts.custom} 自定义
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-2 font-mono text-xs tabular-nums">
                    <span className="hidden sm:inline text-on-surface-variant dark:text-dark-on-surface-variant">
                      {unit.pageRange}
                    </span>
                    <span className="hidden sm:inline text-surface-border dark:text-dark-surface-border">
                      ·
                    </span>
                    <span className="font-semibold text-on-surface dark:text-dark-on-surface">
                      {counts.total} 题
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Notebook Footer Tally */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-rule-divider dark:border-dark-rule-divider bg-surface-muted/45 dark:bg-dark-surface-muted/45 px-3.5 py-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 text-on-surface dark:text-dark-on-surface tabular-nums">
              <BookOpen className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
              已勾选 <strong>{selectedUnitIds.length}</strong> 个单元 · 共覆盖{' '}
              <strong>{selectedTotalQuestions}</strong> 道精编同步题
            </span>
            <span className="font-mono text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
              FreePEP 人教社同步对齐
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TextbookFilterPanel;
