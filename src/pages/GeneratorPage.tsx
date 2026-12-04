import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Bookmark, Clock, FileText, Trash2 } from 'lucide-react';
import {
  getGradeLabel,
  getSemesterLabel,
  getSubjectsForGrade,
  getUnitsForSelection,
  SUBJECT_EDITIONS,
} from '../data/curriculumData';
import { ensureGradePacksLoaded } from '../data/questionBank';
import { useStudy } from '../context/StudyContext';
import { formatDuration } from '../hooks/useQuizTimer';
import { WelcomeGoalBanner } from '../components/WelcomeGoalBanner';
import { DailyPocketCard } from '../components/DailyPocketCard';
import { TextbookFilterPanel } from '../components/TextbookFilterPanel';
import { QuizConfigSidebar } from '../components/QuizConfigSidebar';
import { QuickDashboardStrip } from '../components/QuickDashboardStrip';
import {
  buildDailyChallenge,
  hasCompletedDailyChallengeToday,
} from '../utils/dailyChallenge';
import { buildStampLedger, formatLocalDateKey } from '../utils/stampLedger';
import type {
  DifficultyLevel,
  GradeNumber,
  MistakeEntry,
  PracticeMode,
  QuestionItem,
  Semester,
  SubjectId,
} from '../types/study';

export interface GeneratorPageProps {
  readonly className?: string;
}

export const GeneratorPage: React.FC<GeneratorPageProps> = ({
  className = '',
}) => {
  const navigate = useNavigate();
  const {
    currentAccount,
    customQuestions,
    activeQuiz,
    openParentModal,
    openImportModal,
    startSyncQuiz,
    startMistakeRetryQuiz,
    startDailyChallengeQuiz,
    discardActiveQuiz,
  } = useStudy();

  const { parentSettings } = currentAccount;

  const [grade, setGrade] = useState<GradeNumber>(
    parentSettings.lockGrade ? parentSettings.defaultGrade : currentAccount.grade
  );
  const [semester, setSemester] = useState<Semester>('upper');
  const [subject, setSubject] = useState<SubjectId>('math');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(
    parentSettings.defaultDifficulty
  );
  const [count, setCount] = useState<5 | 10 | 20>(10);
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('instant');
  const [loadedGradePool, setLoadedGradePool] = useState<{
    readonly grade: GradeNumber;
    readonly items: readonly QuestionItem[];
  } | null>(null);

  useEffect(() => {
    setGrade(
      parentSettings.lockGrade
        ? parentSettings.defaultGrade
        : currentAccount.grade
    );
  }, [
    currentAccount.id,
    currentAccount.grade,
    parentSettings.lockGrade,
    parentSettings.defaultGrade,
  ]);

  useEffect(() => {
    if (parentSettings.lockDifficulty) {
      setDifficulty(parentSettings.defaultDifficulty);
    }
  }, [parentSettings.lockDifficulty, parentSettings.defaultDifficulty]);

  const units = useMemo(
    () => getUnitsForSelection(grade, semester, subject),
    [grade, semester, subject]
  );

  const [selectedUnitIds, setSelectedUnitIds] = useState<readonly string[]>(() =>
    units.slice(0, Math.min(3, units.length)).map((u) => u.id)
  );

  useEffect(() => {
    setSelectedUnitIds(
      units.slice(0, Math.min(3, units.length)).map((u) => u.id)
    );
  }, [units]);

  const handleToggleUnit = (unitId: string) => {
    setSelectedUnitIds((prev) =>
      prev.includes(unitId)
        ? prev.filter((id) => id !== unitId)
        : [...prev, unitId]
    );
  };

  useEffect(() => {
    let cancelled = false;
    void ensureGradePacksLoaded(grade)
      .then((items) => {
        if (!cancelled) {
          setLoadedGradePool({ grade, items });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadedGradePool({ grade, items: [] });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [grade]);

  const gradePool = useMemo(
    () => (loadedGradePool?.grade === grade ? loadedGradePool.items : []),
    [loadedGradePool, grade]
  );
  const isGradePoolLoading = loadedGradePool?.grade !== grade;

  useEffect(() => {
    const validSubjects = getSubjectsForGrade(grade);
    if (!validSubjects.includes(subject)) {
      setSubject(validSubjects[0] ?? 'math');
    }
  }, [grade, subject]);

  const todayKey = formatLocalDateKey();

  const dailySelection = useMemo(
    () =>
      buildDailyChallenge({
        dateKey: todayKey,
        grade,
        pool: [...customQuestions, ...gradePool],
        mistakes: currentAccount.mistakes,
      }),
    [todayKey, grade, customQuestions, gradePool, currentAccount.mistakes]
  );

  const todayStampCell = useMemo(() => {
    const ledger = buildStampLedger(currentAccount.records, {
      days: 1,
      dailyGoal: parentSettings.dailyGoalCount,
      todayKey,
    });
    return ledger.cells[0] ?? null;
  }, [currentAccount.records, parentSettings.dailyGoalCount, todayKey]);

  const completedDailyToday = useMemo(
    () =>
      hasCompletedDailyChallengeToday({
        records: currentAccount.records,
        todayKey,
        todayAnsweredCount: currentAccount.todayAnsweredCount,
        lastPracticeDate: currentAccount.lastPracticeDate,
        dailyGoal: parentSettings.dailyGoalCount,
        selection: dailySelection,
      }),
    [
      currentAccount.records,
      todayKey,
      currentAccount.todayAnsweredCount,
      currentAccount.lastPracticeDate,
      parentSettings.dailyGoalCount,
      dailySelection,
    ]
  );

  const handleStartDailyChallenge = () => {
    if (isGradePoolLoading || dailySelection.questions.length === 0) return;
    const session = startDailyChallengeQuiz(
      dailySelection.questions,
      grade,
      'instant'
    );
    if (session) {
      navigate('/quiz');
    }
  };

  const handleStartQuiz = async () => {
    if (selectedUnitIds.length === 0) return;
    const session = await startSyncQuiz({
      grade,
      semester,
      subject,
      unitIds: selectedUnitIds,
      difficulty,
      count,
      mode: 'sync',
      practiceMode,
    });
    if (session) {
      navigate('/quiz');
    }
  };

  const handleQuickRetryMistakes = (mistakes: readonly MistakeEntry[]) => {
    const session = startMistakeRetryQuiz(mistakes.map((m) => m.question));
    if (session) {
      navigate('/quiz');
    }
  };

  const unfinishedQuiz =
    activeQuiz && !activeQuiz.submitted ? activeQuiz : null;
  const unfinishedAnsweredCount = unfinishedQuiz
    ? unfinishedQuiz.questions.filter((q) =>
        Boolean(unfinishedQuiz.answers[q.id]?.trim())
      ).length
    : 0;
  const unfinishedFlaggedCount = unfinishedQuiz?.flaggedIds?.length ?? 0;
  const unfinishedMode: PracticeMode =
    unfinishedQuiz?.practiceMode ??
    unfinishedQuiz?.config.practiceMode ??
    'instant';

  return (
    <div
      className={`space-y-6 text-on-surface dark:text-dark-on-surface ${className}`}
    >
      <div className="no-print">
        <WelcomeGoalBanner
          account={currentAccount}
          onOpenParentModal={openParentModal}
        />
      </div>

      <DailyPocketCard
        selection={dailySelection}
        isLoading={isGradePoolLoading}
        completedToday={completedDailyToday}
        todayStampCell={todayStampCell}
        onStartDailyChallenge={handleStartDailyChallenge}
      />

      {unfinishedQuiz && (
        <section
          aria-label="继续未完答卷"
          className="stationery-sheet border-l-[3px] border-l-primary p-4 md:px-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between no-print"
        >
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-sm border border-primary/40 bg-highlighter-soft dark:bg-dark-highlighter-soft px-2 py-0.5 text-[11px] font-bold text-on-surface dark:text-highlighter">
                <FileText className="h-3 w-3 text-primary dark:text-highlighter" strokeWidth={1.5} />
                继续未完答卷
              </span>
              <span className="rounded-sm border border-primary/35 bg-primary-container dark:bg-dark-primary-container px-2 py-0.5 text-[11px] font-medium text-primary dark:text-on-primary">
                {unfinishedMode === 'instant' ? '即时批改练' : '全卷模拟考'}
              </span>
              {unfinishedQuiz.config.mode === 'mistake-retry' && (
                <span className="rounded-sm border border-warning/40 bg-warning-container dark:bg-dark-warning-container px-2 py-0.5 text-[11px] font-semibold text-warning">
                  错题订正卷
                </span>
              )}
              {unfinishedQuiz.config.isDailyChallenge && (
                <span className="rounded-sm border border-success/40 bg-success-container dark:bg-dark-success-container px-2 py-0.5 text-[11px] font-semibold text-success dark:text-dark-success">
                  今日 5 题微挑战
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="font-serif text-sm md:text-base font-bold text-on-surface dark:text-dark-on-surface">
                {getGradeLabel(unfinishedQuiz.config.grade)}
                {getSemesterLabel(unfinishedQuiz.config.semester)} ·{' '}
                {unfinishedQuiz.config.isDailyChallenge ? '今日微挑战' : `${SUBJECT_EDITIONS[unfinishedQuiz.config.subject].name}同步练习卷`}
              </p>
              <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                <span>
                  已答 {unfinishedAnsweredCount} / {unfinishedQuiz.questions.length} 题
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3 text-primary" strokeWidth={1.5} />
                  用时 {formatDuration(unfinishedQuiz.elapsedSeconds)}
                </span>
                {unfinishedFlaggedCount > 0 && (
                  <span className="inline-flex items-center gap-1 text-warning">
                    <Bookmark className="h-3 w-3" strokeWidth={1.5} />
                    存疑 {unfinishedFlaggedCount} 题
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={discardActiveQuiz}
              className="stationery-btn-outline inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-on-surface-variant dark:text-dark-on-surface-variant"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              放弃草稿
            </button>
            <button
              type="button"
              onClick={() => navigate('/quiz')}
              className="stationery-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs md:text-sm font-bold"
            >
              <span>继续作答</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8">
          <TextbookFilterPanel
            grade={grade}
            semester={semester}
            subject={subject}
            units={units}
            selectedUnitIds={selectedUnitIds}
            customQuestions={customQuestions}
            isGradeLocked={parentSettings.lockGrade}
            onGradeChange={setGrade}
            onSemesterChange={setSemester}
            onSubjectChange={setSubject}
            onToggleUnit={handleToggleUnit}
            onSelectAllUnits={() => setSelectedUnitIds(units.map((u) => u.id))}
            onClearUnits={() => setSelectedUnitIds([])}
            onOpenImportModal={openImportModal}
          />
        </div>

        <div className="lg:col-span-4">
          <QuizConfigSidebar
            grade={grade}
            semester={semester}
            subject={subject}
            selectedUnitsCount={selectedUnitIds.length}
            difficulty={difficulty}
            count={count}
            practiceMode={practiceMode}
            isDifficultyLocked={parentSettings.lockDifficulty}
            onDifficultyChange={setDifficulty}
            onCountChange={setCount}
            onPracticeModeChange={setPracticeMode}
            onStartQuiz={handleStartQuiz}
          />
        </div>
      </div>

      <div className="no-print">
        <QuickDashboardStrip
          account={currentAccount}
          onQuickRetryMistakes={handleQuickRetryMistakes}
        />
      </div>
    </div>
  );
};

export default GeneratorPage;
