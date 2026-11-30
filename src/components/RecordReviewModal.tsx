import React from 'react';
import { Clock, Printer, X } from 'lucide-react';
import { DIFFICULTIES, SUBJECT_EDITIONS } from '../data/curriculumData';
import { useModalA11y } from '../hooks/useModalA11y';
import { formatDuration } from '../hooks/useQuizTimer';
import { QuestionCard } from './QuestionCard';
import type { ExamRecord } from '../types/study';

export interface RecordReviewModalProps {
  readonly record: ExamRecord | null;
  readonly onClose: () => void;
}

export const RecordReviewModal: React.FC<RecordReviewModalProps> = ({
  record,
  onClose,
}) => {
  const dialogRef = useModalA11y({ isOpen: Boolean(record), onClose });

  if (!record) return null;

  const diffLabel =
    DIFFICULTIES.find((d) => d.id === record.difficulty)?.label ?? '同步提升';

  return (
    <div
      ref={dialogRef as React.RefObject<HTMLDivElement>}
      role="dialog"
      aria-modal="true"
      aria-label="原卷与解析回看"
      data-print-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 dark:bg-dark-background/80 p-3 md:p-6"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border-[1.5px] border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-background shadow-keycap dark:shadow-keycap-dark animate-ink-fade">
        {/* Sticky Paper Header */}
        <div className="flex items-center justify-between gap-3 border-b border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-5 py-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-serif text-lg font-bold text-on-surface dark:text-dark-on-surface">
                原卷回看 · {SUBJECT_EDITIONS[record.subject].name}（
                {record.editionName}）
              </h2>
              <span className="rounded-sm border border-primary/35 bg-primary-container dark:bg-dark-primary-container px-2 py-0.5 text-xs font-medium text-primary dark:text-on-primary">
                {record.volumeLabel} · {diffLabel}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4 font-mono text-xs font-semibold tabular-nums">
              <span className="red-pen-score text-warning font-bold">
                得分 {record.score} 分
              </span>
              <span className="text-success">
                正确 {record.correctCount} / {record.totalCount} 题
              </span>
              <span className="inline-flex items-center gap-1 text-on-surface-variant dark:text-dark-on-surface-variant">
                <Clock className="h-3.5 w-3.5" strokeWidth={1.5} />
                用时 {formatDuration(record.durationSeconds)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="hidden sm:inline-flex items-center gap-1 rounded-md border border-surface-border dark:border-dark-surface-border px-3 py-1.5 text-xs font-medium text-on-surface dark:text-dark-on-surface hover:border-primary"
            >
              <Printer className="h-3.5 w-3.5" strokeWidth={1.5} />
              打印原卷
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭原卷回看"
              className="flex h-9 w-9 items-center justify-center rounded-md border border-surface-border dark:border-dark-surface-border bg-surface-muted/50 dark:bg-dark-surface-muted text-on-surface dark:text-dark-on-surface hover:border-primary"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* Scrollable Questions List */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-5">
          {record.items.map((item, idx) => (
            <QuestionCard
              key={`${record.id}-${item.question.id}-${idx}`}
              question={item.question}
              index={idx}
              total={record.items.length}
              userAnswer={item.userAnswer}
              showResult
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default RecordReviewModal;
