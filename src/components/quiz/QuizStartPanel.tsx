import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PenTool } from 'lucide-react';
import {
  getSubjectsForGrade,
  QUESTION_COUNTS,
  SUBJECT_EDITIONS,
} from '../../data/curriculumData';
import type { GradeNumber, PracticeMode, SubjectId } from '../../types/study';
import { QuizSegmented } from './QuizSegmented';
import { PRACTICE_MODE_OPTIONS } from './quizStudioConfig';

export interface QuizStartPanelProps {
  readonly grade?: GradeNumber;
  readonly onStart: (
    subject: SubjectId,
    practiceMode: PracticeMode,
    count: 5 | 10 | 20
  ) => void;
  readonly className?: string;
}

export const QuizStartPanel: React.FC<QuizStartPanelProps> = ({
  grade = 3,
  onStart,
  className = '',
}) => {
  const subjectOrder = getSubjectsForGrade(grade);
  const [subject, setSubject] = useState<SubjectId>('math');
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('instant');
  const [count, setCount] = useState<'5' | '10' | '20'>('5');

  useEffect(() => {
    if (!subjectOrder.includes(subject)) {
      setSubject(subjectOrder[0] ?? 'math');
    }
  }, [subjectOrder, subject]);

  const modeHint = PRACTICE_MODE_OPTIONS.find((m) => m.id === practiceMode)?.hint;

  return (
    <section
      className={`stationery-sheet mx-auto max-w-2xl p-6 md:p-8 space-y-6 ${className}`}
    >
      <div className="space-y-3 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md border border-primary/40 bg-primary-container dark:bg-dark-primary-container text-primary dark:text-highlighter">
          <PenTool className="h-6 w-6" strokeWidth={1.5} />
        </div>
        <h1 className="font-serif text-2xl font-bold text-on-surface dark:text-dark-on-surface">
          翻开今天的同步练习卷
        </h1>
        <p className="text-sm text-on-surface-variant dark:text-dark-on-surface-variant">
          选好科目与练习方式，立即快练；也可返回练习册自由勾选年级与单元章节。
        </p>
      </div>

      <div className="space-y-4 border-y border-rule-divider dark:border-dark-rule-divider py-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-serif text-sm font-bold text-on-surface dark:text-dark-on-surface">
            科目
          </span>
          <QuizSegmented
            ariaLabel="选择科目"
            size="md"
            options={subjectOrder.map((id) => ({
              id,
              label: SUBJECT_EDITIONS[id].name,
            }))}
            value={subject}
            onChange={setSubject}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-serif text-sm font-bold text-on-surface dark:text-dark-on-surface">
            练习方式
          </span>
          <QuizSegmented
            ariaLabel="选择练习方式"
            size="md"
            options={PRACTICE_MODE_OPTIONS.map((m) => ({ id: m.id, label: m.label }))}
            value={practiceMode}
            onChange={setPracticeMode}
          />
        </div>
        <p className="text-right text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
          {modeHint}
        </p>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-serif text-sm font-bold text-on-surface dark:text-dark-on-surface">
            题量
          </span>
          <QuizSegmented
            ariaLabel="选择题量"
            size="md"
            options={QUESTION_COUNTS.map((n) => ({
              id: String(n) as '5' | '10' | '20',
              label: `${n} 题`,
            }))}
            value={count}
            onChange={setCount}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => onStart(subject, practiceMode, Number(count) as 5 | 10 | 20)}
          className="stationery-btn-primary inline-flex items-center gap-2 px-5 py-3 text-sm font-bold"
        >
          <PenTool className="h-4 w-4" strokeWidth={1.5} />
          立即开练（{SUBJECT_EDITIONS[subject].name} {count} 题）
        </button>
        <Link
          to="/"
          className="stationery-btn-outline inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold"
        >
          返回练习册自选章节
        </Link>
      </div>
    </section>
  );
};

export default QuizStartPanel;
