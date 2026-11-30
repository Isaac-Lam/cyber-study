import React from 'react';
import type { QuestionItem } from '../../types/study';
import { checkQuestionAnswer } from '../../data/questionBank';

export interface AnswerSheetPanelProps {
  readonly questions: readonly QuestionItem[];
  readonly answers: Readonly<Record<string, string>>;
  /** Pass -1 while reviewing a graded paper. */
  readonly currentIndex: number;
  readonly flaggedIds: readonly string[];
  readonly checkedIds: readonly string[];
  readonly submitted: boolean;
  readonly onJump: (index: number) => void;
  readonly className?: string;
}

const LEGEND_SWATCH =
  'inline-block h-3.5 w-3.5 shrink-0 rounded-sm border';

export const AnswerSheetPanel: React.FC<AnswerSheetPanelProps> = ({
  questions,
  answers,
  currentIndex,
  flaggedIds,
  checkedIds,
  submitted,
  onJump,
  className = '',
}) => {
  const flaggedSet = new Set(flaggedIds);
  const checkedSet = new Set(checkedIds);
  const showGradedLegend = submitted || checkedIds.length > 0;

  return (
    <section
      aria-label="答题卡"
      className={`stationery-sheet p-3 md:p-4 space-y-2.5 no-print ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-sm font-bold text-on-surface dark:text-dark-on-surface">
          答题卡
        </h2>
        <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
          <li className="inline-flex items-center gap-1">
            <span className={`${LEGEND_SWATCH} border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface`} />
            未答
          </li>
          <li className="inline-flex items-center gap-1">
            <span className={`${LEGEND_SWATCH} border-primary/40 bg-primary-container dark:bg-dark-primary-container`} />
            已答
          </li>
          {showGradedLegend && (
            <>
              <li className="inline-flex items-center gap-1">
                <span className={`${LEGEND_SWATCH} border-success bg-success-container dark:bg-dark-success-container`} />
                答对
              </li>
              <li className="inline-flex items-center gap-1">
                <span className={`${LEGEND_SWATCH} border-warning bg-warning-container dark:bg-dark-warning-container`} />
                答错
              </li>
            </>
          )}
          <li className="inline-flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 shrink-0 rotate-45 border border-warning bg-highlighter" />
            折角存疑
          </li>
        </ul>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {questions.map((q, idx) => {
          const hasAnswer = Boolean(answers[q.id]?.trim());
          const isCurrent = idx === currentIndex;
          const isFlagged = flaggedSet.has(q.id);
          const graded = submitted || checkedSet.has(q.id);
          const isRight = graded && checkQuestionAnswer(q, answers[q.id]);

          let tone =
            'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface-variant dark:text-dark-on-surface-variant';
          let stateLabel = '未作答';
          if (graded) {
            tone = isRight
              ? 'border-success bg-success-container dark:bg-dark-success-container text-success'
              : 'border-warning bg-warning-container dark:bg-dark-warning-container text-warning';
            stateLabel = isRight ? '答对' : '答错';
          } else if (hasAnswer) {
            tone =
              'border-primary/40 bg-primary-container dark:bg-dark-primary-container text-primary dark:text-on-primary';
            stateLabel = '已作答';
          }

          return (
            <button
              key={q.id}
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onJump(idx);
              }}
              aria-label={`第 ${idx + 1} 题，${stateLabel}${isFlagged ? '，已折角存疑' : ''}`}
              aria-current={isCurrent ? 'step' : undefined}
              className={`relative flex h-8 min-w-[32px] shrink-0 items-center justify-center rounded-sm border font-mono text-xs font-semibold tabular-nums transition-colors hover:border-primary ${tone} ${
                isCurrent
                  ? 'outline outline-2 outline-offset-2 outline-primary dark:outline-highlighter font-bold'
                  : ''
              }`}
            >
              {idx + 1}
              {isFlagged && (
                <span
                  aria-hidden="true"
                  className="absolute -right-1 -top-1 h-2.5 w-2.5 rotate-45 border border-warning bg-highlighter"
                />
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
};

export default AnswerSheetPanel;
