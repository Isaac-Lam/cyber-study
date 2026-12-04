import { describe, expect, it } from 'vitest';
import {
  applyGradedQuizToAccount,
  createQuizSession,
  gradeQuizSession,
} from '../hooks/studyStore/quizSession';
import { rotateWeeklyTrend } from '../hooks/studyStore/storage';
import type {
  DailyAccuracyPoint,
  QuestionItem,
  UserAccount,
} from '../types/study';
import {
  computeAccountSummaryStats,
  computeNextStreakDays,
  computeNextTodayAnsweredCount,
  createEmptyWeeklyTrend,
  diffDateKeys,
  formatLocalDateKey,
  getDisplayStreakDays,
  getDisplayTodayAnsweredCount,
  normalizeWeeklyTrend,
  WEEKDAY_LABELS,
} from './studyStats';

function makeAccount(overrides: Partial<UserAccount> = {}): UserAccount {
  return {
    id: 'acc-test',
    name: '测试同学',
    grade: 3,
    avatarEmoji: '测',
    role: 'student',
    streakDays: 0,
    todayAnsweredCount: 0,
    lastPracticeDate: '2026-12-04',
    parentSettings: {
      pinEnabled: false,
      pinSet: false,
      lockGrade: false,
      defaultGrade: 3,
      lockDifficulty: false,
      defaultDifficulty: 'standard',
      dailyGoalCount: 20,
    },
    records: [],
    mistakes: [],
    weeklyTrend: createEmptyWeeklyTrend('2026-12-04'),
    ...overrides,
  };
}

function makeQuestions(count: number): readonly QuestionItem[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `q-math-${idx + 1}`,
    grade: 3,
    semester: 'upper',
    subject: 'math',
    unitId: 'g3-upper-math-u1',
    unitTitle: '第1单元 时、分、秒',
    editionName: '人教版',
    volumeLabel: '三年级上册',
    pageRange: 'p.2-11',
    textbookPdfPath: 'test.pdf',
    difficulty: 'basic',
    type: 'single',
    stem: `测试题 ${idx + 1}`,
    options: ['A. 10', 'B. 20', 'C. 30', 'D. 40'],
    answer: 'A. 10',
    explanation: {
      keyPointHint: '考点提示',
      stepByStep: '一步步讲明白',
      dailyExample: '生活小例子',
    },
    knowledgeTag: 'MA-UNIT-TIME',
  }));
}

describe('7-day accuracy trend date & weekday axis', () => {
  it('generates 7 consecutive weekdays without skipping Monday for every day of the week', () => {
    // 2026-11-30 is Monday through 2026-12-06 Sunday
    const weekDates = [
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ];

    for (const dateKey of weekDates) {
      const trend = createEmptyWeeklyTrend(dateKey);
      expect(trend).toHaveLength(7);

      // Every 7-day window must contain all 7 unique weekdays in exact cyclic order
      const labels = trend.map((p) => p.dayLabel);
      expect(new Set(labels).size).toBe(7);
      expect(labels).toContain('周一');

      for (let i = 1; i < labels.length; i += 1) {
        const prevIdx = WEEKDAY_LABELS.indexOf(labels[i - 1] as (typeof WEEKDAY_LABELS)[number]);
        const currIdx = WEEKDAY_LABELS.indexOf(labels[i] as (typeof WEEKDAY_LABELS)[number]);
        expect((prevIdx + 1) % 7).toBe(currIdx);
      }
    }
  });

  it('reproduces and fixes the Friday cross-week skipped-Monday regression', () => {
    // Previously: account created on Monday 2026-11-30 with hardcoded Day 1..Day 7 (周一..周日),
    // then rotated on Friday 2026-12-04 -> produced 周五 周六 周日 周二 周三 周四 今天 (skipped 周一!).
    const legacyMondaySeed: readonly DailyAccuracyPoint[] = [
      { dateLabel: 'Day 1', dayLabel: '周一', chinese: 0, math: 0, english: 0, overall: 0, count: 0 },
      { dateLabel: 'Day 2', dayLabel: '周二', chinese: 0, math: 0, english: 0, overall: 0, count: 0 },
      { dateLabel: 'Day 3', dayLabel: '周三', chinese: 0, math: 0, english: 0, overall: 0, count: 0 },
      { dateLabel: 'Day 4', dayLabel: '周四', chinese: 0, math: 0, english: 0, overall: 0, count: 0 },
      { dateLabel: 'Day 5', dayLabel: '周五', chinese: 0, math: 0, english: 0, overall: 0, count: 0 },
      { dateLabel: 'Day 6', dayLabel: '周六', chinese: 0, math: 0, english: 0, overall: 0, count: 0 },
      { dateLabel: 'Day 7', dayLabel: '周日', chinese: 0, math: 0, english: 0, overall: 0, count: 0 },
    ];

    const rotated = rotateWeeklyTrend(legacyMondaySeed, '2026-11-30', '2026-12-04');
    expect(rotated.map((p) => p.dateLabel)).toEqual([
      '11-28',
      '11-29',
      '11-30',
      '12-01',
      '12-02',
      '12-03',
      '12-04',
    ]);
    expect(rotated.map((p) => p.dayLabel)).toEqual([
      '周六',
      '周日',
      '周一',
      '周二',
      '周三',
      '周四',
      '周五',
    ]);
  });

  it('heals an already-corrupted persisted trend with skipped Monday while preserving real scores', () => {
    const corrupted: readonly DailyAccuracyPoint[] = [
      { dateLabel: 'Day 5', dayLabel: '周五', overall: 0, count: 0 },
      { dateLabel: 'Day 6', dayLabel: '周六', overall: 0, count: 0 },
      { dateLabel: 'Day 7', dayLabel: '周日', overall: 0, count: 0 },
      { dateLabel: '12-01', dayLabel: '周二', overall: 0, count: 0 },
      { dateLabel: '12-02', dayLabel: '周三', math: 85, overall: 85, count: 10 },
      { dateLabel: '12-03', dayLabel: '周四', overall: 0, count: 0 },
      { dateLabel: '12-04', dayLabel: '周五', math: 90, overall: 90, count: 10 },
    ];

    const healed = normalizeWeeklyTrend(corrupted, '2026-12-04', '2026-12-04');
    expect(healed.map((p) => p.dayLabel)).toEqual([
      '周六',
      '周日',
      '周一',
      '周二',
      '周三',
      '周四',
      '周五',
    ]);
    expect(healed.find((p) => p.dateLabel === '12-02')?.math).toBe(85);
    expect(healed.find((p) => p.dateLabel === '12-04')?.overall).toBe(90);
  });

  it('handles cross-month, leap-year February, cross-year, and DST calendar boundaries', () => {
    // Leap year Feb -> Mar
    const leap = createEmptyWeeklyTrend('2024-03-02');
    expect(leap.map((p) => p.dateLabel)).toEqual([
      '02-25',
      '02-26',
      '02-27',
      '02-28',
      '02-29',
      '03-01',
      '03-02',
    ]);
    expect(leap.map((p) => p.dayLabel)).toEqual([
      '周日',
      '周一',
      '周二',
      '周三',
      '周四',
      '周五',
      '周六',
    ]);

    // Non-leap year Feb -> Mar
    const nonLeap = createEmptyWeeklyTrend('2025-03-02');
    expect(nonLeap.map((p) => p.dateLabel)).toEqual([
      '02-24',
      '02-25',
      '02-26',
      '02-27',
      '02-28',
      '03-01',
      '03-02',
    ]);

    // Cross-year Dec -> Jan
    const crossYear = createEmptyWeeklyTrend('2027-01-03');
    expect(crossYear.map((p) => p.dateLabel)).toEqual([
      '12-28',
      '12-29',
      '12-30',
      '12-31',
      '01-01',
      '01-02',
      '01-03',
    ]);
    expect(crossYear.map((p) => p.dayLabel)).toEqual([
      '周一',
      '周二',
      '周三',
      '周四',
      '周五',
      '周六',
      '周日',
    ]);

    // US DST spring-forward week (2026-03-08)
    const dstWeek = createEmptyWeeklyTrend('2026-03-10');
    expect(dstWeek.map((p) => p.dateLabel)).toEqual([
      '03-04',
      '03-05',
      '03-06',
      '03-07',
      '03-08',
      '03-09',
      '03-10',
    ]);
    expect(dstWeek.map((p) => p.dayLabel)).toEqual([
      '周三',
      '周四',
      '周五',
      '周六',
      '周日',
      '周一',
      '周二',
    ]);
  });

  it('formats local date keys using local calendar fields rather than UTC conversion', () => {
    const localLateNight = new Date(2026, 11, 4, 23, 59, 59);
    const localEarlyMorning = new Date(2026, 11, 4, 0, 1, 0);
    expect(formatLocalDateKey(localLateNight)).toBe('2026-12-04');
    expect(formatLocalDateKey(localEarlyMorning)).toBe('2026-12-04');
    expect(diffDateKeys('2026-11-30', '2026-12-04')).toBe(4);
  });

  it('handles timezone-ahead lastPracticeDate without corrupting the local 7-day axis', () => {
    // e.g. server recorded 2026-12-05 (UTC+8) while browser local date is 2026-12-04
    const trend = normalizeWeeklyTrend(
      createEmptyWeeklyTrend('2026-12-05'),
      '2026-12-05',
      '2026-12-04'
    );
    expect(trend.map((p) => p.dateLabel)).toEqual([
      '11-28',
      '11-29',
      '11-30',
      '12-01',
      '12-02',
      '12-03',
      '12-04',
    ]);
  });
});

describe('total questions, today count, and consecutive streak calculation', () => {
  it('does not double-count total questions or jump streak from 1 to 2 after first 10-question quiz', () => {
    // Simulate legacy server-registered account with streakDays=1, records=[], lastPracticeDate from UTC yesterday
    const freshLegacyAccount = makeAccount({
      streakDays: 1,
      todayAnsweredCount: 0,
      lastPracticeDate: '2026-12-03',
      records: [],
      weeklyTrend: [
        { dateLabel: 'Day 1', dayLabel: '周一', overall: 0, count: 0 },
        { dateLabel: 'Day 2', dayLabel: '周二', overall: 0, count: 0 },
        { dateLabel: 'Day 3', dayLabel: '周三', overall: 0, count: 0 },
        { dateLabel: 'Day 4', dayLabel: '周四', overall: 0, count: 0 },
        { dateLabel: 'Day 5', dayLabel: '周五', overall: 0, count: 0 },
        { dateLabel: 'Day 6', dayLabel: '周六', overall: 0, count: 0 },
        { dateLabel: 'Day 7', dayLabel: '周日', overall: 0, count: 0 },
      ],
    });

    // Before completing any quiz, display streak is 0 and total is 0
    const beforeStats = computeAccountSummaryStats(freshLegacyAccount, '2026-12-04');
    expect(beforeStats.totalQuestions).toBe(0);
    expect(beforeStats.recordCount).toBe(0);
    expect(beforeStats.todayAnsweredCount).toBe(0);
    expect(beforeStats.streakDays).toBe(0);

    // Complete 1st quiz of 10 questions on 2026-12-04
    const questions = makeQuestions(10);
    const quiz = createQuizSession({
      id: 'quiz-1',
      config: {
        grade: 3,
        semester: 'upper',
        subject: 'math',
        unitIds: ['g3-upper-math-u1'],
        difficulty: 'basic',
        count: 10,
        mode: 'sync',
        practiceMode: 'instant',
      },
      questions,
      practiceMode: 'instant',
    });
    const answeredQuiz = {
      ...quiz,
      answers: Object.fromEntries(questions.map((q) => [q.id, q.answer])),
    };
    const graded = gradeQuizSession(answeredQuiz, 120);
    const afterFirstQuiz = applyGradedQuizToAccount(
      freshLegacyAccount,
      answeredQuiz,
      graded,
      '2026-12-04'
    );

    const afterStats = computeAccountSummaryStats(afterFirstQuiz, '2026-12-04');
    // Home (/) and /records both read computeAccountSummaryStats -> 10题 · 1场, NOT 20题!
    expect(afterStats.totalQuestions).toBe(10);
    expect(afterStats.recordCount).toBe(1);
    expect(afterStats.todayAnsweredCount).toBe(10);
    // Streak must be 1, NOT 2!
    expect(afterFirstQuiz.streakDays).toBe(1);
    expect(afterStats.streakDays).toBe(1);
    expect(afterStats.weeklyTrend.map((p) => p.dayLabel)).toEqual([
      '周六',
      '周日',
      '周一',
      '周二',
      '周三',
      '周四',
      '周五',
    ]);
    expect(afterStats.weeklyTrend[6].math).toBe(100);
    expect(afterStats.weeklyTrend[6].count).toBe(10);

    // 2nd quiz on the same day keeps streak at 1 and totals at 20 across 2 records
    const afterSecondSameDay = applyGradedQuizToAccount(
      afterFirstQuiz,
      answeredQuiz,
      gradeQuizSession(answeredQuiz, 90),
      '2026-12-04'
    );
    const sameDayStats = computeAccountSummaryStats(afterSecondSameDay, '2026-12-04');
    expect(sameDayStats.totalQuestions).toBe(20);
    expect(sameDayStats.recordCount).toBe(2);
    expect(sameDayStats.todayAnsweredCount).toBe(20);
    expect(sameDayStats.streakDays).toBe(1);
  });

  it('increments streak only on exact next calendar day and resets after a multi-day gap', () => {
    const practicedYesterday = makeAccount({
      streakDays: 3,
      todayAnsweredCount: 10,
      lastPracticeDate: '2026-12-03',
      records: [
        {
          id: 'rec-1',
          createdAt: '2026-12-03T10:00:00.000Z',
          grade: 3,
          semester: 'upper',
          subject: 'math',
          editionName: '人教版',
          volumeLabel: '三年级上册',
          unitTitles: ['第1单元'],
          difficulty: 'basic',
          mode: 'sync',
          totalCount: 10,
          correctCount: 9,
          score: 90,
          durationSeconds: 100,
          items: [],
        },
      ],
    });

    // Same day
    expect(computeNextStreakDays(practicedYesterday, '2026-12-03')).toBe(3);
    expect(getDisplayStreakDays(practicedYesterday, '2026-12-03')).toBe(3);
    expect(getDisplayTodayAnsweredCount(practicedYesterday, '2026-12-03')).toBe(10);

    // Exact next day -> display still shows 3 (alive), completing a quiz increments to 4
    expect(getDisplayStreakDays(practicedYesterday, '2026-12-04')).toBe(3);
    expect(getDisplayTodayAnsweredCount(practicedYesterday, '2026-12-04')).toBe(0);
    expect(computeNextStreakDays(practicedYesterday, '2026-12-04')).toBe(4);
    expect(computeNextTodayAnsweredCount(practicedYesterday, 5, '2026-12-04')).toBe(5);

    // Missed 1 day (2-day gap) -> display shows 0 (broken), completing a quiz resets to 1
    expect(getDisplayStreakDays(practicedYesterday, '2026-12-05')).toBe(0);
    expect(computeNextStreakDays(practicedYesterday, '2026-12-05')).toBe(1);

    // Clock skew / server ahead of local date -> does not increment
    expect(computeNextStreakDays(practicedYesterday, '2026-12-02')).toBe(3);
  });
});
