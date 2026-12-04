import React, { useEffect, useRef } from 'react';
import {
  Bookmark,
  Check,
  CornerDownLeft,
  Eraser,
  Tag,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { DIFFICULTIES } from '../data/curriculumData';
import { checkQuestionAnswer } from '../data/questionBank';
import { getKnowledgeTagLabel } from '../data/taxonomy';
import { isBooleanQuestionType, stripOptionPrefix } from '../utils/questionOptions';
import { QuestionIllustration } from './QuestionIllustration';
import { TextbookMetaBadge } from './TextbookMetaBadge';
import { ThreeStepExplanation } from './ThreeStepExplanation';
import { ListeningPlayer } from './quiz/ListeningPlayer';
import { SpeakingRecorder } from './quiz/SpeakingRecorder';
import { useSpeechReader } from './quiz/useSpeechReader';
import {
  buildSpeechText,
  FONT_SCALE_STYLES,
  getSpeechLang,
  type QuizFontScale,
} from './quiz/quizStudioConfig';
import type { QuestionItem } from '../types/study';

export interface QuestionCardProps {
  readonly question: QuestionItem;
  readonly index: number;
  readonly total: number;
  readonly userAnswer: string;
  readonly showResult: boolean;
  readonly onChangeAnswer?: (answer: string) => void;
  readonly anchorId?: string;
  readonly fontScale?: QuizFontScale;
  readonly isFlagged?: boolean;
  readonly onToggleFlag?: () => void;
  /** Instant practice: grade this question as soon as it is confirmed. */
  readonly instantMode?: boolean;
  readonly isChecked?: boolean;
  readonly onConfirmInstant?: () => void;
  readonly feedbackNote?: string;
  readonly enableReadAloud?: boolean;
}

const TYPE_LABEL_MAP = {
  single: '单选题',
  boolean: '判断题',
  fill: '填空题',
  listening: '听力题',
  speaking: '跟读题',
} as const;

const TOOLBAR_BTN =
  'inline-flex items-center gap-1 rounded-md border-[1.5px] px-2 py-1 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50';

export const QuestionCard: React.FC<QuestionCardProps> = ({
  question,
  index,
  total,
  userAnswer,
  showResult,
  onChangeAnswer,
  anchorId,
  fontScale = 'standard',
  isFlagged = false,
  onToggleFlag,
  instantMode = false,
  isChecked = false,
  onConfirmInstant,
  feedbackNote,
  enableReadAloud = false,
}) => {
  const isBooleanQuestion = isBooleanQuestionType(question.type);
  const revealed = showResult || (instantMode && isChecked);
  const isCorrect = revealed ? checkQuestionAnswer(question, userAnswer) : false;
  const difficultyLabel =
    DIFFICULTIES.find((d) => d.id === question.difficulty)?.label ?? '同步提升';
  const knowledgeLabel = getKnowledgeTagLabel(question.knowledgeTag);
  const scale = FONT_SCALE_STYLES[fontScale];
  const hasAnswer = userAnswer.trim().length > 0;
  const canAnswer = !revealed && Boolean(onChangeAnswer);

  const speech = useSpeechReader();
  const { stop: stopSpeech } = speech;
  const fillRef = useRef<HTMLInputElement | null>(null);

  // Stop reading when the question changes
  useEffect(() => {
    stopSpeech();
  }, [question.id, stopSpeech]);

  const hasFillInput =
    question.type === 'fill' ||
    (question.type === 'listening' && !(question.options && question.options.length > 0));

  // Pointer-fine devices: drop the cursor straight into the fill-in blank
  useEffect(() => {
    if (
      hasFillInput &&
      canAnswer &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: fine)').matches
    ) {
      fillRef.current?.focus();
    }
    // Only re-run when navigating to another question
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);

  const handleReadAloud = () => {
    if (speech.speaking) {
      speech.stop();
      return;
    }
    speech.speak(buildSpeechText(question), getSpeechLang(question.subject));
  };

  return (
    <article
      id={anchorId}
      className="stationery-sheet relative overflow-hidden scroll-mt-40 p-5 md:p-7 space-y-5 animate-ink-fade"
    >
      {/* Paper-corner dog-ear flag */}
      {isFlagged && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-0 h-0 w-0 border-l-[30px] border-t-[30px] border-l-transparent border-t-warning dark:border-t-warning"
        />
      )}

      {/* Exam Item Header & Textbook Index */}
      <div className="space-y-3 border-b border-rule-divider dark:border-dark-rule-divider pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-7 min-w-[36px] items-center justify-center rounded-sm border border-primary-hover bg-primary px-2 font-mono text-xs font-bold text-on-primary tabular-nums">
              {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
            </span>
            <span className="rounded-sm border border-surface-border dark:border-dark-surface-border bg-surface-muted/60 dark:bg-dark-surface-muted px-2 py-0.5 text-xs font-medium text-on-surface dark:text-dark-on-surface">
              {isBooleanQuestion ? '判断题' : TYPE_LABEL_MAP[question.type]}
            </span>
            <span className="rounded-sm border border-primary/35 bg-primary-container dark:bg-dark-primary-container px-2 py-0.5 text-xs font-medium text-primary dark:text-on-primary">
              {difficultyLabel}
            </span>
            <span className="inline-flex items-center gap-1 rounded-sm border border-surface-border dark:border-dark-surface-border px-2 py-0.5 text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
              <Tag className="h-3 w-3 text-primary dark:text-highlighter" strokeWidth={1.5} />
              {knowledgeLabel}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            {enableReadAloud && (
              <button
                type="button"
                onClick={handleReadAloud}
                disabled={!speech.supported}
                aria-pressed={speech.speaking}
                title={speech.supported ? '朗读本题' : '当前浏览器暂不支持朗读'}
                className={`${TOOLBAR_BTN} ${
                  speech.speaking
                    ? 'border-primary bg-highlighter-soft dark:bg-dark-highlighter-soft text-primary dark:text-highlighter'
                    : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface dark:text-dark-on-surface hover:border-primary'
                }`}
              >
                {speech.supported ? (
                  <Volume2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" strokeWidth={1.5} />
                )}
                {speech.speaking ? '停止朗读' : speech.supported ? '朗读本题' : '无法朗读'}
              </button>
            )}
            {onToggleFlag && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleFlag();
                }}
                aria-pressed={isFlagged}
                title="折角存疑（M）"
                className={`${TOOLBAR_BTN} ${
                  isFlagged
                    ? 'border-warning bg-warning-container dark:bg-dark-warning-container text-warning'
                    : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface dark:text-dark-on-surface hover:border-warning'
                }`}
              >
                <Bookmark
                  className={`h-3.5 w-3.5 ${isFlagged ? 'fill-warning' : ''}`}
                  strokeWidth={1.5}
                />
                {isFlagged ? '已折角' : '折角存疑'}
              </button>
            )}
          </div>
        </div>

        <TextbookMetaBadge
          editionName={question.editionName}
          volumeLabel={question.volumeLabel}
          unitTitle={question.unitTitle}
          pageRange={question.pageRange}
          grade={question.grade}
          textbookPdfPath={question.textbookPdfPath}
          freePepBookId={question.freePepBookId}
          freePepBookTitle={question.freePepBookTitle}
        />
      </div>

      {/* High-Readability Sans Question Stem & Illustration */}
      <div className="py-1 space-y-3">
        <p
          className={`whitespace-pre-line font-body font-semibold text-on-surface dark:text-dark-on-surface ${scale.stem}`}
        >
          {question.stem}
        </p>

        {(question.imageUrl || question.svgPreset) && (
          <QuestionIllustration
            imageUrl={question.imageUrl}
            svgPreset={question.svgPreset}
            imageCaption={question.imageCaption}
          />
        )}

        {question.type === 'listening' && (
          <ListeningPlayer
            audioUrl={question.audioUrl}
            listeningText={question.listeningText}
            showResult={revealed}
          />
        )}
      </div>

      {/* Tactile Stationery Answer Options / Fill Blank / Speaking Recorder */}
      {question.type === 'speaking' ? (
        <SpeakingRecorder
          speakingTarget={question.speakingTarget || question.answer}
          speakingPhonetic={question.speakingPhonetic}
          audioUrl={question.audioUrl}
          value={userAnswer}
          disabled={!canAnswer}
          onChangeAnswer={onChangeAnswer}
        />
      ) : hasFillInput ? (
        <div className="space-y-2.5">
          <label
            htmlFor={`fill-${question.id}`}
            className="block text-xs font-semibold text-on-surface-variant dark:text-dark-on-surface-variant"
          >
            在下方横线上作答：
          </label>
          <div className="relative">
            <input
              id={`fill-${question.id}`}
              ref={fillRef}
              data-quiz-fill=""
              type="text"
              value={userAnswer}
              disabled={!canAnswer}
              autoComplete="off"
              onChange={(e) => onChangeAnswer?.(e.target.value)}
              placeholder="请输入答案..."
              className={`w-full rounded-none border-0 border-b-2 bg-transparent px-2 py-3 pr-10 font-semibold transition-colors focus:outline-none ${scale.input} ${
                revealed
                  ? isCorrect
                    ? 'border-success bg-success-container/40 dark:bg-dark-success-container/40 text-success'
                    : 'border-warning bg-warning-container/40 dark:bg-dark-warning-container/40 text-warning'
                  : 'border-on-surface-variant dark:border-dark-on-surface-variant text-on-surface dark:text-dark-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:bg-highlighter-soft/60 dark:focus:bg-dark-highlighter-soft/60'
              }`}
            />
            {canAnswer && hasAnswer && (
              <button
                type="button"
                onClick={() => {
                  onChangeAnswer?.('');
                  fillRef.current?.focus();
                }}
                aria-label="清空答案"
                className="absolute right-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface-variant dark:text-dark-on-surface-variant hover:border-warning hover:text-warning"
              >
                <Eraser className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            )}
          </div>
          {revealed && !isCorrect && (
            <p className="text-sm font-bold text-success">参考答案：{question.answer}</p>
          )}
        </div>
      ) : (
        <div
          className={`grid gap-3 ${
            isBooleanQuestion
              ? 'grid-cols-1 sm:grid-cols-2'
              : 'grid-cols-1 md:grid-cols-2'
          }`}
        >
          {(question.options ?? []).map((opt, optIdx) => {
            const selected = userAnswer === opt;
            const isStandardAnswer = opt === question.answer;
            const isBooleanOption = isBooleanQuestion;
            const letterBadge = String.fromCharCode(65 + optIdx);
            const displayOption = isBooleanOption ? opt : stripOptionPrefix(opt);

            let stateClass =
              'border-[1.5px] border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface dark:text-dark-on-surface shadow-keycap-soft dark:shadow-keycap-dark hover:border-primary';
            if (!revealed && selected) {
              stateClass =
                'border-[1.5px] border-primary bg-highlighter-soft dark:bg-dark-highlighter-soft text-on-surface dark:text-dark-on-surface shadow-keycap-pine dark:shadow-keycap-dark';
            } else if (revealed && isStandardAnswer) {
              stateClass =
                'border-[1.5px] border-success bg-success-container/60 dark:bg-dark-success-container/50 text-on-surface dark:text-dark-on-surface';
            } else if (revealed && selected && !isStandardAnswer) {
              stateClass =
                'border-[1.5px] border-warning bg-warning-container/60 dark:bg-dark-warning-container/45 text-warning';
            } else if (revealed) {
              stateClass =
                'border-[1.5px] border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface-variant dark:text-dark-on-surface-variant';
            }

            return (
              <button
                key={opt}
                type="button"
                data-quiz-option=""
                aria-pressed={selected}
                disabled={!canAnswer}
                onClick={() => onChangeAnswer?.(opt)}
                className={`flex ${scale.optionMinHeight} items-center gap-3 rounded-md px-4 py-3 text-left transition-all ${
                  canAnswer
                    ? 'active:translate-x-[2px] active:translate-y-[2px] active:shadow-none'
                    : ''
                } ${stateClass}`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-sm border font-mono text-xs font-bold ${
                    revealed && isStandardAnswer
                      ? 'border-success bg-success text-on-primary'
                      : revealed && selected && !isStandardAnswer
                        ? 'border-warning bg-warning text-on-primary'
                        : selected
                          ? 'border-primary bg-primary text-on-primary'
                          : 'border-surface-border dark:border-dark-surface-border bg-surface-muted/60 dark:bg-dark-surface-muted text-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {isBooleanOption ? (
                    opt === '正确' ? (
                      <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                    ) : (
                      <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                    )
                  ) : (
                    letterBadge
                  )}
                </span>
                <span className={`flex-1 font-medium leading-snug ${scale.option}`}>
                  {displayOption}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Instant practice: confirm button before grading */}
      {instantMode && !showResult && !isChecked && onConfirmInstant && (
        <div className="flex flex-wrap items-center gap-3 no-print">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onConfirmInstant();
            }}
            disabled={!hasAnswer}
            className="stationery-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
          >
            <Check className="h-4 w-4" strokeWidth={1.5} />
            批改本题
            <span className="hidden md:inline-flex items-center gap-0.5 rounded-sm border border-on-primary/40 px-1 font-mono text-[10px]">
              <CornerDownLeft className="h-3 w-3" strokeWidth={1.5} />
              Enter
            </span>
          </button>
          {!hasAnswer && (
            <span className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
              先选择或填写答案，再请老师批改
            </span>
          )}
        </div>
      )}

      {/* Red-pen / seal-green grading stamp */}
      {revealed && (
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 -rotate-2 rounded-md border-2 px-3 py-1.5 font-serif text-sm font-black ${
              isCorrect
                ? 'border-success bg-success-container dark:bg-dark-success-container text-success'
                : 'border-warning bg-warning-container dark:bg-dark-warning-container text-warning'
            }`}
          >
            {isCorrect ? (
              <>
                <Check className="h-4 w-4" strokeWidth={2} />
                批改：正确
              </>
            ) : (
              <>
                <X className="h-4 w-4" strokeWidth={2} />
                {showResult ? '批改：需订正（已归入错题本）' : '批改：需订正'}
              </>
            )}
          </span>
          {feedbackNote && (
            <span
              className={`text-sm font-semibold ${
                isCorrect
                  ? 'text-success'
                  : 'text-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              {feedbackNote}
            </span>
          )}
        </div>
      )}

      {/* Structured 3-Step Stationery Explanation */}
      {revealed && (
        <ThreeStepExplanation
          explanation={question.explanation}
          knowledgeTag={question.knowledgeTag}
        />
      )}
    </article>
  );
};

export default QuestionCard;
