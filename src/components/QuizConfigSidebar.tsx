import React from 'react';
import { CheckSquare, Clock, Eye, Lock, PenTool, Printer } from 'lucide-react';
import {
  DIFFICULTIES,
  getGradeLabel,
  getSemesterLabel,
  getSubjectEditionForGrade,
  QUESTION_COUNTS,
  SUBJECT_EDITIONS,
} from '../data/curriculumData';
import { APP_BRAND } from '../data/mockData';
import type {
  DifficultyLevel,
  GradeNumber,
  PracticeMode,
  Semester,
  SubjectId,
} from '../types/study';

export interface QuizConfigSidebarProps {
  readonly grade: GradeNumber;
  readonly semester: Semester;
  readonly subject: SubjectId;
  readonly selectedUnitsCount: number;
  readonly difficulty: DifficultyLevel;
  readonly count: 5 | 10 | 20;
  readonly practiceMode: PracticeMode;
  readonly isDifficultyLocked: boolean;
  readonly onDifficultyChange: (difficulty: DifficultyLevel) => void;
  readonly onCountChange: (count: 5 | 10 | 20) => void;
  readonly onPracticeModeChange: (mode: PracticeMode) => void;
  readonly onStartQuiz: () => void;
}

const PRACTICE_MODES: readonly {
  readonly id: PracticeMode;
  readonly label: string;
  readonly hint: string;
}[] = [
  {
    id: 'instant',
    label: '即时批改练',
    hint: '逐题作答即刻红笔核对与查看三步解析，适合同步巩固。',
  },
  {
    id: 'exam',
    label: '全卷模拟考',
    hint: '整卷计时完成后统一交卷打分，还原纸质单元小测。',
  },
];

export const QuizConfigSidebar: React.FC<QuizConfigSidebarProps> = ({
  grade,
  semester,
  subject,
  selectedUnitsCount,
  difficulty,
  count,
  practiceMode,
  isDifficultyLocked,
  onDifficultyChange,
  onCountChange,
  onPracticeModeChange,
  onStartQuiz,
}) => {
  const estimatedMinutes = Math.max(3, Math.round(count * 0.8));
  const edition = getSubjectEditionForGrade(subject, grade);
  const canLaunch = selectedUnitsCount > 0;
  const activeModeMeta =
    PRACTICE_MODES.find((m) => m.id === practiceMode) ?? PRACTICE_MODES[0];

  return (
    <aside className="lg:sticky lg:top-24">
      <div className="stationery-sheet relative p-5 md:p-6 space-y-5">
        {/* Small Stationery Memo Serial Tag */}
        <span className="absolute -top-2.5 right-4 rounded-sm border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2 py-0.5 font-mono text-[10px] tracking-wider text-on-surface-variant dark:text-dark-on-surface-variant">
          MEMO · GZ-P{grade}
        </span>

        {/* Header */}
        <div className="flex items-start justify-between gap-2 border-b border-rule-divider dark:border-dark-rule-divider pb-3.5">
          <div>
            <h2 className="font-serif text-lg font-bold text-on-surface dark:text-dark-on-surface">
              组卷清单
            </h2>
            <p className="mt-0.5 text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
              {getGradeLabel(grade)}
              {getSemesterLabel(semester)} · {edition}
              {SUBJECT_EDITIONS[subject].name}
            </p>
          </div>
          <span className="rounded-sm border border-primary/35 bg-primary-container dark:bg-dark-primary-container px-2 py-0.5 text-[11px] font-medium text-primary dark:text-on-primary">
            实时配题
          </span>
        </div>

        {/* Difficulty Tier Selector */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-on-surface dark:text-dark-on-surface">
              出题梯度定位
            </span>
            {isDifficultyLocked ? (
              <span className="inline-flex items-center gap-1 font-medium text-primary">
                <Lock className="h-3 w-3" strokeWidth={1.5} />
                家长已锁定
              </span>
            ) : (
              <span className="text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
                三层级进阶
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {DIFFICULTIES.map((tier) => {
              const active = difficulty === tier.id;
              const disabled = isDifficultyLocked && !active;
              return (
                <button
                  key={tier.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onDifficultyChange(tier.id)}
                  className={`rounded-md py-2.5 px-2 text-center text-xs transition-all ${
                    active
                      ? 'border-[1.5px] border-primary bg-highlighter-soft dark:bg-dark-highlighter-soft font-bold text-on-surface dark:text-highlighter shadow-keycap-soft dark:shadow-keycap-dark'
                      : disabled
                        ? 'border border-surface-border/60 dark:border-dark-surface-border/50 bg-surface-muted/40 dark:bg-dark-surface-muted/40 text-on-surface-variant/45 cursor-not-allowed'
                        : 'border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface dark:text-dark-on-surface hover:border-primary/60'
                  }`}
                >
                  {tier.label}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
            {DIFFICULTIES.find((d) => d.id === difficulty)?.hint}
          </p>
        </div>

        {/* Question Count Selector */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-on-surface dark:text-dark-on-surface">
              本次练题数量
            </span>
            <span className="font-mono text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              约 {estimatedMinutes} 分钟
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {QUESTION_COUNTS.map((qNum) => {
              const active = count === qNum;
              return (
                <button
                  key={qNum}
                  type="button"
                  onClick={() => onCountChange(qNum)}
                  className={`rounded-md py-2.5 font-mono text-sm font-bold tabular-nums transition-all ${
                    active
                      ? 'border-[1.5px] border-primary-hover bg-primary text-on-primary'
                      : 'border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface dark:text-dark-on-surface hover:border-primary'
                  }`}
                >
                  {qNum} 题
                </button>
              );
            })}
          </div>
        </div>

        {/* Practice Mode Selector */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-on-surface dark:text-dark-on-surface">
              作答批改模式
            </span>
            <span className="text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
              卷内可随时切换
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {PRACTICE_MODES.map((item) => {
              const active = practiceMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onPracticeModeChange(item.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-md py-2.5 px-2 text-xs transition-all ${
                    active
                      ? 'border-[1.5px] border-primary bg-highlighter-soft dark:bg-dark-highlighter-soft font-bold text-on-surface dark:text-highlighter shadow-keycap-soft dark:shadow-keycap-dark'
                      : 'border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface dark:text-dark-on-surface hover:border-primary/60'
                  }`}
                >
                  {item.id === 'instant' ? (
                    <CheckSquare className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                  ) : (
                    <Clock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                  )}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
            {activeModeMeta.hint}
          </p>
        </div>

        {/* Ruled Summary Meta */}
        <div className="divide-y divide-rule-divider dark:divide-dark-rule-divider border-y border-rule-divider dark:border-dark-rule-divider py-1 text-xs">
          <div className="flex items-center justify-between py-2">
            <span className="text-on-surface-variant dark:text-dark-on-surface-variant">
              选中单元数
            </span>
            <span className="font-mono font-semibold text-on-surface dark:text-dark-on-surface tabular-nums">
              {selectedUnitsCount} 个章节
            </span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="text-on-surface-variant dark:text-dark-on-surface-variant">
              作答节奏
            </span>
            <span className="font-medium text-primary dark:text-highlighter">
              {activeModeMeta.label}
            </span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="text-on-surface-variant dark:text-dark-on-surface-variant">
              涵盖题型
            </span>
            <span className="font-medium text-on-surface dark:text-dark-on-surface">
              单选 / 判断 / 填空
            </span>
          </div>
        </div>

        {/* Primary Physical Stationery Keycap CTA + Print Button */}
        <div className="space-y-2.5 no-print">
          <button
            type="button"
            disabled={!canLaunch}
            onClick={onStartQuiz}
            className={`w-full flex items-center justify-center gap-2 py-3.5 px-4 text-sm font-bold ${
              canLaunch
                ? 'stationery-btn-primary'
                : 'rounded-md border border-surface-border dark:border-dark-surface-border bg-surface-muted dark:bg-dark-surface-muted text-on-surface-variant dark:text-dark-on-surface-variant cursor-not-allowed'
            }`}
          >
            <PenTool className="h-4 w-4" strokeWidth={1.5} />
            <span className="tabular-nums">
              {canLaunch
                ? `开始${activeModeMeta.label} (${count} 题)`
                : '请至少勾选 1 个单元'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="stationery-btn-outline w-full flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold"
          >
            <Printer className="h-4 w-4" strokeWidth={1.5} />
            打印组卷目录 (A4 纸质版)
          </button>
        </div>

        {/* Quiet Stationery Margin Footnote */}
        <div className="flex items-start gap-2 pt-1 text-[11px] leading-relaxed text-on-surface-variant dark:text-dark-on-surface-variant">
          <Eye className="h-3.5 w-3.5 shrink-0 mt-0.5 text-primary" strokeWidth={1.5} />
          <p>{APP_BRAND.eyeCareTip}</p>
        </div>
      </div>
    </aside>
  );
};

export default QuizConfigSidebar;
