import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Check, Play, Pause, RotateCcw } from 'lucide-react';
import { SUBJECT_EDITIONS } from '../../data/curriculumData';
import { checkQuestionAnswer } from '../../data/questionBank';
import { useStudy } from '../../context/StudyContext';
import { useQuizTimer } from '../../hooks/useQuizTimer';
import type { PracticeMode, QuizSession } from '../../types/study';
import { QuestionCard } from '../QuestionCard';
import { QuizResultBanner } from '../QuizResultBanner';
import { AnswerSheetPanel } from './AnswerSheetPanel';
import { QuizSegmented } from './QuizSegmented';
import { QuizTopBar } from './QuizTopBar';
import { ScratchpadCanvas } from './ScratchpadCanvas';
import { ShortcutHintBar } from './ShortcutHintBar';
import { SubmitConfirmBar } from './SubmitConfirmBar';
import { useMediaQuery } from './useMediaQuery';
import {
  computeStreakSummary,
  FONT_SCALE_STORAGE_KEY,
  readStoredFontScale,
  readStoredScratchWidthMode,
  SCRATCH_WIDTH_STORAGE_KEY,
  type QuizFontScale,
  type QuizReviewFilter,
  type ScratchStroke,
} from './quizStudioConfig';
import {
  computeScratchpadSidebarWidth,
  type ScratchpadWidthMode,
} from './scratchpadGeometry';

export interface QuizStudioProps {
  readonly quiz: QuizSession;
  readonly className?: string;
}

const EMPTY_STROKES: readonly ScratchStroke[] = [];

export const QuizStudio: React.FC<QuizStudioProps> = ({ quiz, className = '' }) => {
  const navigate = useNavigate();
  const {
    setQuizAnswer,
    setQuizIndex,
    setQuizElapsedSeconds,
    submitActiveQuiz,
    discardActiveQuiz,
    startMistakeRetryQuiz,
    setQuizPracticeMode,
    toggleQuizFlag,
    markQuizQuestionChecked,
  } = useStudy();

  const [fontScale, setFontScale] = useState<QuizFontScale>(() => readStoredFontScale());
  const [focusMode, setFocusMode] = useState(false);
  const [scratchOpen, setScratchOpen] = useState(false);
  const [scratchWidthMode, setScratchWidthMode] = useState<ScratchpadWidthMode>(() =>
    readStoredScratchWidthMode()
  );
  const [layoutWidth, setLayoutWidth] = useState<number>(0);
  const [paused, setPaused] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<QuizReviewFilter>('all');
  const [localElapsed, setLocalElapsed] = useState<number>(quiz.elapsedSeconds);
  const [strokesByKey, setStrokesByKey] = useState<
    Readonly<Record<string, readonly ScratchStroke[]>>
  >({});

  const shellRef = useRef<HTMLDivElement | null>(null);
  const layoutRef = useRef<HTMLDivElement | null>(null);
  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => undefined);
  const localElapsedRef = useRef<number>(quiz.elapsedSeconds);
  const isWide = useMediaQuery('(min-width: 1024px)');

  useEffect(() => {
    const el = layoutRef.current;
    if (!el) return;
    const sync = () => {
      const next = Math.round(el.getBoundingClientRect().width || el.clientWidth);
      setLayoutWidth((prev) => (prev === next ? prev : next));
    };
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    return () => observer.disconnect();
  }, [focusMode]);

  const practiceMode: PracticeMode =
    quiz.practiceMode ?? quiz.config.practiceMode ?? 'instant';
  const isInstant = practiceMode === 'instant';
  const submitted = quiz.submitted;
  const flaggedIds = quiz.flaggedIds ?? [];
  const checkedIds = quiz.checkedIds ?? [];
  const effectivePaused = paused && isInstant && !submitted;

  const handleLocalTick = useCallback(() => {
    setLocalElapsed((prev) => {
      const next = prev + 1;
      localElapsedRef.current = next;
      return next;
    });
  }, []);

  useQuizTimer(!submitted && !effectivePaused, handleLocalTick);

  useEffect(() => {
    if (submitted) {
      localElapsedRef.current = quiz.elapsedSeconds;
      setLocalElapsed(quiz.elapsedSeconds);
    }
  }, [submitted, quiz.elapsedSeconds]);

  useEffect(() => {
    return () => {
      setQuizElapsedSeconds(localElapsedRef.current);
    };
  }, [setQuizElapsedSeconds]);

  const totalCount = quiz.questions.length;
  const currentQuestion = quiz.questions[quiz.currentIndex];
  const answeredCount = quiz.questions.filter((q) => Boolean(quiz.answers[q.id]?.trim())).length;
  const progressPercent = Math.round((answeredCount / Math.max(1, totalCount)) * 100);
  const unansweredIndexes = quiz.questions
    .map((q, idx) => (quiz.answers[q.id]?.trim() ? -1 : idx))
    .filter((idx) => idx >= 0);

  const streak = useMemo(
    () => computeStreakSummary(quiz.questions, quiz.answers, checkedIds),
    [quiz.questions, quiz.answers, checkedIds]
  );

  const wrongQuestions = useMemo(
    () =>
      submitted
        ? quiz.questions.filter((q) => !checkQuestionAnswer(q, quiz.answers[q.id]))
        : [],
    [submitted, quiz.questions, quiz.answers]
  );
  const wrongIdSet = useMemo(() => new Set(wrongQuestions.map((q) => q.id)), [wrongQuestions]);
  const flaggedSet = useMemo(() => new Set(flaggedIds), [flaggedIds]);

  const title =
    quiz.config.isDailyChallenge ? '今日微挑战' : quiz.config.mode === 'mistake-retry'
      ? '错题专项订正卷'
      : `${SUBJECT_EDITIONS[quiz.config.subject].name}同步练习卷`;

  const scratchKey = submitted ? 'review' : (currentQuestion?.id ?? 'none');
  const scratchStrokes = strokesByKey[scratchKey] ?? EMPTY_STROKES;
  const scratchTitle = submitted
    ? '演草纸'
    : `演草纸 · 第 ${quiz.currentIndex + 1} 题`;

  const scratchOnWide = scratchOpen && isWide;
  const scratchDrawer = scratchOpen && !isWide;

  // ---- actions -------------------------------------------------------
  const confirmCurrent = () => {
    if (!currentQuestion || !isInstant || submitted) return;
    if (checkedIds.includes(currentQuestion.id)) return;
    if (!quiz.answers[currentQuestion.id]?.trim()) return;
    markQuizQuestionChecked(currentQuestion.id);
  };

  const requestSubmit = () => {
    if (submitted) return;
    if (unansweredIndexes.length > 0) {
      setConfirmOpen(true);
      return;
    }
    submitActiveQuiz(localElapsedRef.current);
  };

  const confirmSubmit = () => {
    setConfirmOpen(false);
    submitActiveQuiz(localElapsedRef.current);
  };

  const togglePause = () => {
    setPaused((prev) => {
      const next = !prev;
      if (next) {
        setQuizElapsedSeconds(localElapsedRef.current);
      }
      return next;
    });
  };

  const handleModeChange = (mode: PracticeMode) => {
    if (mode === practiceMode) return;
    setQuizPracticeMode(mode);
    if (mode === 'exam') setPaused(false);
  };

  const handleFontScale = (scale: QuizFontScale) => {
    setFontScale(scale);
    try {
      window.localStorage.setItem(FONT_SCALE_STORAGE_KEY, scale);
    } catch {
      // Ignore storage errors
    }
  };

  const handleStrokesChange = (next: readonly ScratchStroke[]) => {
    setStrokesByKey((prev) => ({ ...prev, [scratchKey]: next }));
  };

  const handleToggleScratchWidthMode = () => {
    setScratchWidthMode((prev) => {
      const next: ScratchpadWidthMode = prev === 'wide' ? 'expanded' : 'wide';
      try {
        window.localStorage.setItem(SCRATCH_WIDTH_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const jumpToReviewCard = (idx: number) => {
    const target = quiz.questions[idx];
    if (!target) return;
    const visible =
      reviewFilter === 'all' ||
      (reviewFilter === 'wrong' && wrongIdSet.has(target.id)) ||
      (reviewFilter === 'flagged' && flaggedSet.has(target.id));
    if (!visible) setReviewFilter('all');
    window.setTimeout(() => {
      document
        .getElementById(`quiz-q-${idx}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const handleJump = (idx: number) => {
    if (submitted) {
      jumpToReviewCard(idx);
      return;
    }
    setConfirmOpen(false);
    setQuizIndex(idx);
  };

  const handleReviewWrongOnly = () => {
    setReviewFilter('wrong');
    window.setTimeout(() => {
      document
        .getElementById('quiz-review-list')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const handleReviewAll = () => {
    setReviewFilter('all');
    window.setTimeout(() => {
      document
        .getElementById('quiz-review-list')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  // ---- keyboard shortcuts ---------------------------------------------
  const handleKey = (e: KeyboardEvent) => {
    if (
      e.defaultPrevented ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.isComposing ||
      e.keyCode === 229
    ) {
      return;
    }
    const target = e.target instanceof HTMLElement ? e.target : null;
    const tag = target?.tagName ?? '';
    const isTyping =
      tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target?.isContentEditable);
    const isFillInput = target?.hasAttribute('data-quiz-fill') ?? false;
    const key = e.key;

    if (target?.closest('[role="dialog"]') && !target.closest('[role="alertdialog"]')) return;

    if (key === 'Escape') {
      if (isTyping) {
        target?.blur();
      } else if (confirmOpen) {
        setConfirmOpen(false);
      } else if (focusMode) {
        setFocusMode(false);
      }
      return;
    }

    if (isTyping && !(isFillInput && key === 'Enter')) return;

    const lower = key.toLowerCase();

    if (lower === 'f' || (key === ' ' && tag !== 'BUTTON' && tag !== 'A')) {
      e.preventDefault();
      setFocusMode((v) => !v);
      return;
    }
    if (lower === 's') {
      e.preventDefault();
      setScratchOpen((v) => !v);
      return;
    }
    if (submitted || !currentQuestion) return;

    if (lower === 'p' && isInstant) {
      e.preventDefault();
      togglePause();
      return;
    }
    if (effectivePaused) return;

    if (lower === 'm') {
      e.preventDefault();
      toggleQuizFlag(currentQuestion.id);
      return;
    }
    if (key === 'ArrowLeft') {
      e.preventDefault();
      setQuizIndex(quiz.currentIndex - 1);
      return;
    }
    if (key === 'ArrowRight') {
      e.preventDefault();
      setQuizIndex(quiz.currentIndex + 1);
      return;
    }
    if (key === 'Enter') {
      const isOptionButton = target?.hasAttribute('data-quiz-option') ?? false;
      if ((tag === 'BUTTON' || tag === 'A') && !isOptionButton) return;
      e.preventDefault();
      if (e.repeat) return;
      const isChecked = checkedIds.includes(currentQuestion.id);
      const hasAnswer = Boolean(quiz.answers[currentQuestion.id]?.trim());
      if (isInstant && !isChecked && hasAnswer) {
        confirmCurrent();
        return;
      }
      if (quiz.currentIndex < totalCount - 1) {
        setConfirmOpen(false);
        setQuizIndex(quiz.currentIndex + 1);
      } else {
        setConfirmOpen(true);
      }
      return;
    }

    // Option selection: A-D / 1-4
    const isChecked = checkedIds.includes(currentQuestion.id);
    const hasOptions = Boolean(currentQuestion.options && currentQuestion.options.length > 0);
    if (
      currentQuestion.type !== 'fill' &&
      currentQuestion.type !== 'speaking' &&
      hasOptions &&
      !(isInstant && isChecked)
    ) {
      let optIndex = -1;
      if (/^[1-9]$/.test(key)) optIndex = Number(key) - 1;
      else if (/^[a-d]$/.test(lower)) optIndex = lower.charCodeAt(0) - 97;
      const opt = currentQuestion.options?.[optIndex];
      if (opt !== undefined) {
        e.preventDefault();
        setConfirmOpen(false);
        setQuizAnswer(currentQuestion.id, opt);
      }
    }
  };

  useEffect(() => {
    keyHandlerRef.current = handleKey;
  });

  useEffect(() => {
    const listener = (e: KeyboardEvent) => keyHandlerRef.current(e);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  // Zen focus: lock page scroll behind the full-screen paper
  useEffect(() => {
    if (!focusMode) return;
    document.body.classList.add('quiz-focus-mode');
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.classList.remove('quiz-focus-mode');
      document.body.style.overflow = prevOverflow;
    };
  }, [focusMode]);

  // Return to the top of the paper once graded
  useEffect(() => {
    if (!submitted) return;
    setConfirmOpen(false);
    window.scrollTo({ top: 0 });
    shellRef.current?.scrollTo({ top: 0 });
  }, [submitted]);

  if (totalCount === 0 || !currentQuestion) {
    return (
      <section className="stationery-sheet mx-auto max-w-2xl p-8 text-center space-y-4">
        <p className="text-sm text-on-surface-variant dark:text-dark-on-surface-variant">
          当前题库暂无符合条件的题目，请返回练习册重新选择章节。
        </p>
        <button
          type="button"
          onClick={() => {
            discardActiveQuiz();
            navigate('/');
          }}
          className="stationery-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold"
        >
          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>返回练习册重新组卷</span>
        </button>
      </section>
    );
  }

  const currentChecked = checkedIds.includes(currentQuestion.id);
  const runHere = streak.runAtCheck[currentQuestion.id];
  let feedbackNote: string | undefined;
  if (isInstant && currentChecked) {
    if (checkQuestionAnswer(currentQuestion, quiz.answers[currentQuestion.id])) {
      feedbackNote =
        runHere !== undefined && runHere >= 2
          ? `连对 ${runHere} 题，继续保持`
          : '答对啦，继续加油';
    } else {
      feedbackNote = '没关系，看完解析再来一次';
    }
  }

  const reviewItems = quiz.questions
    .map((q, idx) => ({ q, idx }))
    .filter(({ q }) => {
      if (reviewFilter === 'wrong') return wrongIdSet.has(q.id);
      if (reviewFilter === 'flagged') return flaggedSet.has(q.id);
      return true;
    });

  const shellClass = focusMode
    ? 'fixed inset-0 z-[45] overflow-y-auto overscroll-contain bg-background dark:bg-dark-background paper-canvas print:static print:overflow-visible'
    : '';
  const innerClass = focusMode ? 'mx-auto w-full max-w-[1600px] px-4 md:px-6 py-5 pb-16' : '';
  const columnWidth = focusMode ? 'max-w-3xl' : 'max-w-4xl';
  const scratchSidebarWidth =
    layoutWidth > 0
      ? computeScratchpadSidebarWidth(layoutWidth, scratchWidthMode)
      : undefined;
  const fallbackScratchWidthClass =
    scratchWidthMode === 'expanded'
      ? 'w-[560px] xl:w-[700px] 2xl:w-[820px]'
      : 'w-[480px] xl:w-[580px] 2xl:w-[680px]';

  return (
    <div ref={shellRef} className={`${shellClass} ${className}`}>
      <div className={innerClass}>
        <div ref={layoutRef} className="lg:flex lg:items-start lg:gap-5">
          <div
            className={`min-w-0 flex-1 space-y-4 ${scratchOnWide ? '' : `mx-auto ${columnWidth}`} ${
              scratchDrawer ? 'pb-[68vh]' : ''
            }`}
          >
            <QuizTopBar
              className={`md:sticky z-30 ${focusMode ? 'md:top-2' : 'md:top-[76px]'}`}
              title={title}
              practiceMode={practiceMode}
              onPracticeModeChange={handleModeChange}
              elapsedSeconds={localElapsed}
              paused={effectivePaused}
              onTogglePause={togglePause}
              streak={streak.current}
              answeredCount={answeredCount}
              totalCount={totalCount}
              progressPercent={progressPercent}
              fontScale={fontScale}
              onFontScaleChange={handleFontScale}
              scratchOpen={scratchOpen}
              onToggleScratch={() => setScratchOpen((v) => !v)}
              focusMode={focusMode}
              onToggleFocus={() => setFocusMode((v) => !v)}
              submitted={submitted}
              onRequestSubmit={requestSubmit}
              needsEyeBreak={localElapsed >= 900}
            />

            {confirmOpen && !submitted && (
              <SubmitConfirmBar
                unansweredCount={unansweredIndexes.length}
                onJumpToUnanswered={() => {
                  setConfirmOpen(false);
                  setQuizIndex(unansweredIndexes[0] ?? 0);
                }}
                onConfirm={confirmSubmit}
                onCancel={() => setConfirmOpen(false)}
              />
            )}

            <AnswerSheetPanel
              questions={quiz.questions}
              answers={quiz.answers}
              currentIndex={submitted ? -1 : quiz.currentIndex}
              flaggedIds={flaggedIds}
              checkedIds={isInstant ? checkedIds : []}
              submitted={submitted}
              onJump={handleJump}
            />

            {!submitted ? (
              <>
                {effectivePaused ? (
                  <section className="stationery-sheet p-8 text-center space-y-4">
                    <Pause
                      className="mx-auto h-8 w-8 text-primary dark:text-highlighter"
                      strokeWidth={1.5}
                    />
                    <h2 className="font-serif text-xl font-bold text-on-surface dark:text-dark-on-surface">
                      练习本暂时合上了
                    </h2>
                    <p className="text-sm text-on-surface-variant dark:text-dark-on-surface-variant">
                      休息一下眼睛，准备好了就继续作答，计时会接着走。
                    </p>
                    <button
                      type="button"
                      onClick={() => setPaused(false)}
                      className="stationery-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold"
                    >
                      <Play className="h-4 w-4" strokeWidth={1.5} />
                      继续作答
                    </button>
                  </section>
                ) : (
                  <>
                    <QuestionCard
                      key={currentQuestion.id}
                      anchorId={`quiz-q-${quiz.currentIndex}`}
                      question={currentQuestion}
                      index={quiz.currentIndex}
                      total={totalCount}
                      userAnswer={quiz.answers[currentQuestion.id] ?? ''}
                      showResult={false}
                      fontScale={fontScale}
                      instantMode={isInstant}
                      isChecked={currentChecked}
                      onConfirmInstant={confirmCurrent}
                      feedbackNote={feedbackNote}
                      isFlagged={flaggedSet.has(currentQuestion.id)}
                      onToggleFlag={() => toggleQuizFlag(currentQuestion.id)}
                      enableReadAloud
                      onChangeAnswer={(val) => setQuizAnswer(currentQuestion.id, val)}
                    />

                    <div className="flex items-center justify-between gap-3 no-print">
                      <button
                        type="button"
                        disabled={quiz.currentIndex === 0}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          setQuizIndex(quiz.currentIndex - 1);
                        }}
                        className="stationery-btn-outline inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold disabled:opacity-40 disabled:shadow-none"
                      >
                        <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                        上一题
                      </button>

                      {quiz.currentIndex < totalCount - 1 ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.currentTarget.blur();
                            setQuizIndex(quiz.currentIndex + 1);
                          }}
                          className="stationery-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-bold"
                        >
                          下一题
                          <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={requestSubmit}
                          className="stationery-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-bold"
                        >
                          <Check className="h-4 w-4" strokeWidth={1.5} />
                          完成答卷并红笔批改
                        </button>
                      )}
                    </div>
                  </>
                )}

                <ShortcutHintBar practiceMode={practiceMode} />
              </>
            ) : (
              <div className="space-y-6">
                <QuizResultBanner
                  score={quiz.score ?? 0}
                  correctCount={quiz.correctCount ?? 0}
                  totalCount={totalCount}
                  elapsedSeconds={localElapsed}
                  wrongCount={wrongQuestions.length}
                  bestStreak={streak.best}
                  flaggedCount={flaggedIds.length}
                  onShowWrongOnly={
                    wrongQuestions.length > 0 ? handleReviewWrongOnly : undefined
                  }
                  onShowAll={handleReviewAll}
                  onRetryWrong={
                    wrongQuestions.length > 0
                      ? () => startMistakeRetryQuiz(wrongQuestions, practiceMode)
                      : undefined
                  }
                />

                <div id="quiz-review-list" className="space-y-4 scroll-mt-40">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule-divider dark:border-dark-rule-divider pb-2">
                    <h3 className="font-serif text-lg font-bold text-on-surface dark:text-dark-on-surface">
                      逐题批改与三步讲义解析
                    </h3>
                    <QuizSegmented
                      ariaLabel="回看筛选"
                      value={reviewFilter}
                      onChange={setReviewFilter}
                      options={[
                        { id: 'all', label: `全部题目 (${totalCount})` },
                        {
                          id: 'wrong',
                          label: `仅看错题 (${wrongQuestions.length})`,
                          disabled: wrongQuestions.length === 0,
                        },
                        {
                          id: 'flagged',
                          label: `折角存疑 (${flaggedIds.length})`,
                          disabled: flaggedIds.length === 0,
                        },
                      ]}
                    />
                  </div>
                  {reviewItems.length === 0 ? (
                    <p className="rounded-md border border-dashed border-surface-border dark:border-dark-surface-border p-6 text-center text-sm text-on-surface-variant dark:text-dark-on-surface-variant">
                      这一类里没有题目啦。
                    </p>
                  ) : (
                    reviewItems.map(({ q, idx }) => (
                      <QuestionCard
                        key={`${quiz.id}-${q.id}-${idx}`}
                        anchorId={`quiz-q-${idx}`}
                        question={q}
                        index={idx}
                        total={totalCount}
                        userAnswer={quiz.answers[q.id] ?? ''}
                        showResult
                        fontScale={fontScale}
                        isFlagged={flaggedSet.has(q.id)}
                        onToggleFlag={() => toggleQuizFlag(q.id)}
                        enableReadAloud
                      />
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {scratchOnWide && (
            <aside
              style={
                scratchSidebarWidth !== undefined
                  ? { width: `${scratchSidebarWidth}px` }
                  : undefined
              }
              className={`${fallbackScratchWidthClass} max-w-full shrink-0 sticky ${
                focusMode ? 'top-4 h-[calc(100vh-2rem)]' : 'top-[84px] h-[calc(100vh-7rem)]'
              } no-print`}
            >
              <ScratchpadCanvas
                className="h-full"
                title={scratchTitle}
                strokes={scratchStrokes}
                onStrokesChange={handleStrokesChange}
                widthMode={scratchWidthMode}
                onToggleWidthMode={handleToggleScratchWidthMode}
                onClose={() => setScratchOpen(false)}
              />
            </aside>
          )}
        </div>
      </div>

      {scratchDrawer && (
        <div className="fixed inset-x-0 bottom-0 z-[48] h-[64vh] w-full max-w-full no-print">
          <ScratchpadCanvas
            variant="drawer"
            className="h-full"
            title={scratchTitle}
            strokes={scratchStrokes}
            onStrokesChange={handleStrokesChange}
            onClose={() => setScratchOpen(false)}
          />
        </div>
      )}
    </div>
  );
};

export default QuizStudio;
