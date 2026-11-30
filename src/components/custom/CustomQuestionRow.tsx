import React from 'react';
import {
  BookOpen,
  Check,
  Eye,
  EyeOff,
  Headphones,
  Image as ImageIcon,
  Lock,
  Mic,
  Tag,
  UserCheck,
  Volume2,
} from 'lucide-react';
import { SUBJECT_EDITIONS } from '../../data/curriculumData';
import { getKnowledgeTagLabel } from '../../data/taxonomy';
import { QuestionIllustration } from '../QuestionIllustration';
import { ThreeStepExplanation } from '../ThreeStepExplanation';
import type { QuestionItem } from '../../types/study';
import {
  formatShortDate,
  getDifficultyLabel,
  getQuestionSourceBadge,
  QUESTION_TYPE_LABELS,
} from './customPracticeUtils';

export interface CustomQuestionRowProps {
  readonly question: QuestionItem;
  readonly index: number;
  readonly selected: boolean;
  readonly answerRevealed: boolean;
  readonly onToggleSelect: (questionId: string) => void;
  readonly onToggleAnswerReveal: (questionId: string) => void;
}

const SOURCE_BADGE_CLASSES = {
  editorial:
    'border-primary/40 bg-primary-container dark:bg-dark-primary-container text-primary dark:text-on-primary',
  parent:
    'border-warning/45 bg-warning-container dark:bg-dark-warning-container text-warning',
  local:
    'border-surface-border dark:border-dark-surface-border bg-surface-muted dark:bg-dark-surface-muted text-on-surface-variant dark:text-dark-on-surface-variant',
} as const;

export const CustomQuestionRow: React.FC<CustomQuestionRowProps> = ({
  question,
  index,
  selected,
  answerRevealed,
  onToggleSelect,
  onToggleAnswerReveal,
}) => {
  const sourceBadge = getQuestionSourceBadge(question);
  const difficultyLabel = getDifficultyLabel(question.difficulty);
  const knowledgeLabel = getKnowledgeTagLabel(question.knowledgeTag);
  const createdDate = formatShortDate(question.createdAt);

  return (
    <article
      className={`p-4 md:p-5 transition-colors ${
        selected
          ? 'bg-highlighter-soft/45 dark:bg-dark-highlighter-soft/35'
          : 'hover:bg-surface-muted/35 dark:hover:bg-dark-surface-muted/30'
      }`}
    >
      <div className="flex items-start gap-3">
        {/* Crisp Stationery Checkbox */}
        <button
          type="button"
          role="checkbox"
          aria-checked={selected}
          aria-label={`选择第 ${index + 1} 题`}
          onClick={() => onToggleSelect(question.id)}
          className={`mt-1 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-sm border-[1.5px] transition-colors ${
            selected
              ? 'border-primary bg-primary text-on-primary'
              : 'border-on-surface-variant/60 dark:border-dark-on-surface-variant/60 bg-surface dark:bg-dark-surface hover:border-primary'
          }`}
        >
          {selected && <Check className="h-3 w-3" strokeWidth={2.5} />}
        </button>

        {/* Main Content */}
        <div className="min-w-0 flex-1 space-y-2.5">
          {/* Metadata & Badges Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="font-mono font-bold text-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                #{String(index + 1).padStart(2, '0')}
              </span>

              <span
                className={`inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 font-semibold ${
                  SOURCE_BADGE_CLASSES[sourceBadge.variant]
                }`}
              >
                <UserCheck className="h-3 w-3 shrink-0" strokeWidth={1.5} />
                <span>{sourceBadge.label}</span>
                {sourceBadge.author && (
                  <span className="opacity-85">· {sourceBadge.author}</span>
                )}
              </span>

              {sourceBadge.isPrivate && sourceBadge.variant !== 'local' && (
                <span className="inline-flex items-center gap-0.5 rounded-sm border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-1.5 py-0.5 font-medium text-on-surface-variant dark:text-dark-on-surface-variant">
                  <Lock className="h-2.5 w-2.5" strokeWidth={1.5} />
                  仅自己可见
                </span>
              )}

              <span className="rounded-sm border border-primary/35 bg-primary-container/60 dark:bg-dark-primary-container/70 px-1.5 py-0.5 font-medium text-primary dark:text-on-primary">
                {SUBJECT_EDITIONS[question.subject].name} · {question.volumeLabel}
              </span>

              <span className="rounded-sm border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-1.5 py-0.5 font-medium text-on-surface dark:text-dark-on-surface">
                {QUESTION_TYPE_LABELS[question.type]}
              </span>

              {(question.imageUrl || question.svgPreset) && (
                <span className="inline-flex items-center gap-0.5 rounded-sm border border-success/40 bg-success-container/60 dark:bg-dark-success-container/50 px-1.5 py-0.5 font-semibold text-success dark:text-dark-success">
                  <ImageIcon className="h-3 w-3" strokeWidth={1.5} />
                  {question.imageUrl ? '看图' : '示意图'}
                </span>
              )}

              {question.audioUrl && (
                <span className="inline-flex items-center gap-0.5 rounded-sm border border-primary/40 bg-primary-container/50 dark:bg-dark-primary-container/50 px-1.5 py-0.5 font-semibold text-primary dark:text-dark-success">
                  <Volume2 className="h-3 w-3" strokeWidth={1.5} />
                  音频
                </span>
              )}

              {question.type === 'listening' && !question.audioUrl && (
                <span className="inline-flex items-center gap-0.5 rounded-sm border border-primary/35 px-1.5 py-0.5 font-medium text-primary dark:text-dark-success">
                  <Headphones className="h-3 w-3" strokeWidth={1.5} />
                  语音听力
                </span>
              )}

              {question.type === 'speaking' && (
                <span className="inline-flex items-center gap-0.5 rounded-sm border border-primary/35 px-1.5 py-0.5 font-medium text-primary dark:text-dark-success">
                  <Mic className="h-3 w-3" strokeWidth={1.5} />
                  口语跟读
                </span>
              )}

              <span className="rounded-sm border border-surface-border dark:border-dark-surface-border bg-surface-muted/60 dark:bg-dark-surface-muted px-1.5 py-0.5 font-medium text-on-surface-variant dark:text-dark-on-surface-variant">
                {difficultyLabel}
              </span>

              <span className="inline-flex items-center gap-1 rounded-sm border border-surface-border dark:border-dark-surface-border px-1.5 py-0.5 text-on-surface-variant dark:text-dark-on-surface-variant">
                <Tag className="h-3 w-3 text-primary dark:text-highlighter" strokeWidth={1.5} />
                {knowledgeLabel}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onToggleAnswerReveal(question.id)}
              aria-expanded={answerRevealed}
              className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors no-print ${
                answerRevealed
                  ? 'border-primary bg-highlighter-soft dark:bg-dark-highlighter-soft text-on-surface dark:text-highlighter'
                  : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface-variant dark:text-dark-on-surface-variant hover:border-primary hover:text-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              {answerRevealed ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>收起答案</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>预览答案</span>
                </>
              )}
            </button>
          </div>

          {/* Clickable Question Stem to Toggle Selection */}
          <button
            type="button"
            onClick={() => onToggleSelect(question.id)}
            className="block w-full text-left focus:outline-none"
          >
            <p className="whitespace-pre-line font-body text-sm md:text-base font-semibold leading-relaxed text-on-surface dark:text-dark-on-surface">
              {question.stem}
            </p>
          </button>

          {/* Compact Textbook Context Footnote */}
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
            <span className="inline-flex items-center gap-1">
              <BookOpen className="h-3 w-3 text-primary dark:text-highlighter" strokeWidth={1.5} />
              {question.unitTitle}
            </span>
            {question.pageRange && (
              <span className="font-mono tabular-nums">({question.pageRange})</span>
            )}
            {createdDate && (
              <span className="font-mono tabular-nums">· 录于 {createdDate}</span>
            )}
          </div>

          {/* Optional Answer & 3-Step Explanation Preview */}
          {answerRevealed && (
            <div className="mt-2 space-y-3 pt-2.5 border-t border-dashed border-rule-divider dark:border-dark-rule-divider animate-ink-fade">
              {(question.imageUrl || question.svgPreset) && (
                <div className="max-w-xs">
                  <QuestionIllustration
                    imageUrl={question.imageUrl}
                    svgPreset={question.svgPreset}
                    imageCaption={question.imageCaption}
                  />
                </div>
              )}

              {question.listeningText && (
                <div className="rounded-md border border-primary/30 bg-primary-container/20 dark:bg-dark-primary-container/25 px-3 py-2 text-xs text-on-surface dark:text-dark-on-surface">
                  <span className="font-semibold text-primary dark:text-dark-success">
                    听力原文：
                  </span>
                  {question.listeningText}
                </div>
              )}

              {question.speakingTarget && (
                <div className="rounded-md border border-primary/30 bg-primary-container/20 dark:bg-dark-primary-container/25 px-3 py-2 text-xs text-on-surface dark:text-dark-on-surface">
                  <span className="font-semibold text-primary dark:text-dark-success">
                    跟读目标句：
                  </span>
                  {question.speakingTarget}
                  {question.speakingPhonetic ? ` (${question.speakingPhonetic})` : ''}
                </div>
              )}

              {question.options && question.options.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                  {question.options.map((opt, optIdx) => {
                    const isAns = opt === question.answer;
                    return (
                      <div
                        key={`${opt}-${optIdx}`}
                        className={`rounded-sm border px-2.5 py-1.5 ${
                          isAns
                            ? 'border-success bg-success-container/60 dark:bg-dark-success-container/50 font-semibold text-success'
                            : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface-variant dark:text-dark-on-surface-variant'
                        }`}
                      >
                        {opt}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 rounded-md border border-success/40 bg-success-container/45 dark:bg-dark-success-container/40 px-3 py-2 text-xs font-bold text-success">
                <span>参考答案：{question.answer}</span>
                {question.acceptedAnswers && question.acceptedAnswers.length > 0 && (
                  <span className="font-normal text-on-surface-variant dark:text-dark-on-surface-variant">
                    （可接受：{question.acceptedAnswers.join(' / ')}）
                  </span>
                )}
              </div>

              <ThreeStepExplanation
                explanation={question.explanation}
                knowledgeTag={question.knowledgeTag}
                compact
              />
            </div>
          )}
        </div>
      </div>
    </article>
  );
};

export default CustomQuestionRow;
