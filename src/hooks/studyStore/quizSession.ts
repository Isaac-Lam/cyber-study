import {
  ALL_SUBJECT_IDS,
  getSubjectEditionForGrade,
  getUnitById,
  getVolumeLabel,
} from '../../data/curriculumData';
import { getTodayKey } from '../../data/mockData';
import { checkQuestionAnswer } from '../../data/questionBank';
import type {
  ExamRecord,
  MistakeEntry,
  PracticeMode,
  QuestionItem,
  QuizConfig,
  QuizSession,
  UserAccount,
} from '../../types/study';
import { DAILY_CHALLENGE_UNIT_MARKER, getRecordSubjects } from '../../utils/stampLedger';
import {
  computeNextStreakDays,
  computeNextTodayAnsweredCount,
  normalizeWeeklyTrend,
} from '../../utils/studyStats';

export function createQuizSession(input: {
  readonly id: string;
  readonly config: QuizConfig;
  readonly questions: readonly QuestionItem[];
  readonly practiceMode: PracticeMode;
}): QuizSession {
  return {
    id: input.id,
    config: input.config,
    questions: input.questions,
    answers: {},
    currentIndex: 0,
    startedAt: Date.now(),
    elapsedSeconds: 0,
    submitted: false,
    practiceMode: input.practiceMode,
    flaggedIds: [],
    checkedIds: [],
  };
}

export function pickQuizCount(questionCount: number): 5 | 10 | 20 {
  if (questionCount <= 5) return 5;
  if (questionCount <= 10) return 10;
  return 20;
}

export function gradeQuizSession(
  quiz: QuizSession,
  elapsedSecondsOverride?: number
): {
  readonly record: ExamRecord;
  readonly gradedItems: ReadonlyArray<{
    readonly question: QuestionItem;
    readonly userAnswer: string;
    readonly isCorrect: boolean;
  }>;
  readonly correctCount: number;
  readonly totalCount: number;
  readonly score: number;
  readonly finalElapsedSeconds: number;
  readonly nowIso: string;
} {
  const finalElapsedSeconds = Math.max(
    1,
    Math.floor(elapsedSecondsOverride ?? quiz.elapsedSeconds)
  );

  const gradedItems = quiz.questions.map((q) => {
    const userAnswer = quiz.answers[q.id] ?? '';
    const isCorrect = checkQuestionAnswer(q, userAnswer);
    return { question: q, userAnswer, isCorrect };
  });

  const correctCount = gradedItems.filter((item) => item.isCorrect).length;
  const totalCount = gradedItems.length;
  const score = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const nowIso = new Date().toISOString();

  const unitTitles = Array.from(
    new Set(
      quiz.config.unitIds
        .map((id) => getUnitById(id)?.title)
        .filter((t): t is string => Boolean(t))
    )
  );

  const resolvedUnitTitles =
    unitTitles.length > 0
      ? unitTitles
      : Array.from(new Set(quiz.questions.map((q) => q.unitTitle)));

  const record: ExamRecord = {
    id: `rec-${Date.now()}`,
    createdAt: nowIso,
    grade: quiz.config.grade,
    semester: quiz.config.semester,
    subject: quiz.config.subject,
    editionName: getSubjectEditionForGrade(quiz.config.subject, quiz.config.grade),
    volumeLabel: getVolumeLabel(quiz.config.grade, quiz.config.semester),
    unitTitles: quiz.config.isDailyChallenge
      ? [DAILY_CHALLENGE_UNIT_MARKER, ...resolvedUnitTitles]
      : resolvedUnitTitles,
    difficulty: quiz.config.difficulty,
    mode: quiz.config.mode,
    practiceMode: quiz.practiceMode ?? quiz.config.practiceMode ?? 'instant',
    ...(quiz.config.isDailyChallenge ? { isDailyChallenge: true } : {}),
    totalCount,
    correctCount,
    score,
    durationSeconds: finalElapsedSeconds,
    items: gradedItems,
  };

  return {
    record,
    gradedItems,
    correctCount,
    totalCount,
    score,
    finalElapsedSeconds,
    nowIso,
  };
}

export function applyGradedQuizToAccount(
  account: UserAccount,
  quiz: QuizSession,
  graded: ReturnType<typeof gradeQuizSession>,
  todayKeyOverride?: string
): UserAccount {
  const { record, gradedItems, totalCount, score, nowIso } = graded;
  const todayKey = todayKeyOverride ?? getTodayKey();

  const mistakeMap = new Map<string, MistakeEntry>();
  for (const m of account.mistakes) {
    mistakeMap.set(m.questionId, m);
  }

  for (const item of gradedItems) {
    if (!item.isCorrect) {
      const existing = mistakeMap.get(item.question.id);
      mistakeMap.set(item.question.id, {
        questionId: item.question.id,
        question: item.question,
        wrongCount: (existing?.wrongCount ?? 0) + 1,
        lastWrongAnswer: item.userAnswer || '未作答',
        lastWrongAt: nowIso,
        mastered: false,
      });
    }
  }

  const rotatedTrend = normalizeWeeklyTrend(
    account.weeklyTrend,
    account.lastPracticeDate,
    todayKey
  );
  const updatedTrend = rotatedTrend.map((point, idx) => {
    if (idx !== rotatedTrend.length - 1) return point;
    const nextPoint = { ...point, count: point.count + totalCount };
    const subjects = getRecordSubjects(record);
    for (const subject of subjects) {
      const items = quiz.config.isDailyChallenge
        ? gradedItems.filter((item) => item.question.subject === subject)
        : gradedItems;
      const accuracy = Math.round(100 * items.filter((item) => item.isCorrect).length / items.length);
      const previous = point[subject] ?? 0;
      nextPoint[subject] = previous > 0 ? Math.round((previous + accuracy) / 2) : accuracy;
    }
    const activeVals = ALL_SUBJECT_IDS.filter((id) =>
      (nextPoint[id] ?? 0) > 0 || (quiz.config.isDailyChallenge && subjects.includes(id))
    ).map((id) => nextPoint[id] ?? 0);
    const overall =
      activeVals.length > 0
        ? Math.round(activeVals.reduce((s, v) => s + v, 0) / activeVals.length)
        : score;
    return { ...nextPoint, overall };
  });

  return {
    ...account,
    streakDays: computeNextStreakDays(account, todayKey),
    todayAnsweredCount: computeNextTodayAnsweredCount(account, totalCount, todayKey),
    lastPracticeDate: todayKey,
    records: [record, ...account.records],
    mistakes: Array.from(mistakeMap.values()).sort(
      (a, b) => new Date(b.lastWrongAt).getTime() - new Date(a.lastWrongAt).getTime()
    ),
    weeklyTrend: updatedTrend,
  };
}
