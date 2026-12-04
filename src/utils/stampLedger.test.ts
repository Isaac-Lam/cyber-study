import { INITIAL_DEMO_ACCOUNTS, getTodayKey } from '../data/mockData';
import { describe, expect, it } from 'vitest';
import {
  applyGradedQuizToAccount,
  createQuizSession,
  gradeQuizSession,
} from '../hooks/studyStore/quizSession';
import type { ExamRecord, QuestionItem } from '../types/study';
import {
  buildStampLedger,
  computeStampTiltDeg,
  extractRecordDateKey,
  getRecordSubjects,
  resolveStampGradeForDay,
} from './stampLedger';

function makeRecord(overrides: Partial<ExamRecord> = {}): ExamRecord {
  return {
    id: overrides.id ?? `rec-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: overrides.createdAt ?? '2026-12-02T10:00:00+08:00',
    grade: overrides.grade ?? 2,
    semester: overrides.semester ?? 'upper',
    subject: overrides.subject ?? 'math',
    editionName: '人教版',
    volumeLabel: '二年级上册',
    unitTitles: overrides.unitTitles ?? ['第1单元'],
    difficulty: 'standard',
    mode: overrides.mode ?? 'sync',
    isDailyChallenge: overrides.isDailyChallenge,
    totalCount: overrides.totalCount ?? 5,
    correctCount: overrides.correctCount ?? 3,
    score: overrides.score ?? 60,
    durationSeconds: overrides.durationSeconds ?? 120,
    items: overrides.items ?? [],
  };
}

describe('computeStampTiltDeg', () => {
  it('returns deterministic tilt angles within [-4, 4] for any dateKey', () => {
    const dates = [
      '2026-01-01',
      '2026-02-28',
      '2026-03-01',
      '2026-11-30',
      '2026-12-02',
      '2026-12-31',
    ];
    for (const dateKey of dates) {
      const a = computeStampTiltDeg(dateKey);
      const b = computeStampTiltDeg(dateKey);
      expect(a).toBe(b);
      expect(a).toBeGreaterThanOrEqual(-4);
      expect(a).toBeLessThanOrEqual(4);
    }
  });
});

describe('extractRecordDateKey', () => {
  it('preserves explicit calendar date for offset ISO strings and plain dates', () => {
    expect(extractRecordDateKey('2026-11-29T19:20:00+08:00')).toBe('2026-11-29');
    expect(extractRecordDateKey('2026-03-01T00:05:00+08:00')).toBe('2026-03-01');
    expect(extractRecordDateKey('2026-12-02')).toBe('2026-12-02');
    expect(extractRecordDateKey('invalid-date')).toBeNull();
  });
});

describe('resolveStampGradeForDay priority rules', () => {
  it('awards perfect (满) over all other tiers when any session scores 100%', () => {
    const grade = resolveStampGradeForDay(
      [
        makeRecord({ mode: 'mistake-retry', totalCount: 10, correctCount: 7, score: 70 }),
        makeRecord({ mode: 'sync', totalCount: 5, correctCount: 5, score: 100 }),
      ],
      10
    );
    expect(grade).toBe('perfect');
  });

  it('awards excellent (优) when daily question count reaches dailyGoal (default 10)', () => {
    const grade = resolveStampGradeForDay(
      [
        makeRecord({ mode: 'sync', totalCount: 5, correctCount: 3, score: 60 }),
        makeRecord({ mode: 'mistake-retry', totalCount: 5, correctCount: 4, score: 80 }),
      ],
      10
    );
    expect(grade).toBe('excellent');
  });

  it('awards excellent (优) when daily challenge is completed with accuracy >= 80%', () => {
    const grade = resolveStampGradeForDay(
      [
        makeRecord({
          mode: 'custom',
          isDailyChallenge: true,
          totalCount: 5,
          correctCount: 4,
          score: 80,
        }),
      ],
      20
    );
    expect(grade).toBe('excellent');
  });

  it('does NOT award excellent (优) for daily challenge under 80% accuracy when below dailyGoal', () => {
    const grade = resolveStampGradeForDay(
      [
        makeRecord({
          mode: 'custom',
          isDailyChallenge: true,
          totalCount: 5,
          correctCount: 3,
          score: 60,
        }),
      ],
      20
    );
    expect(grade).toBe('practiced');
  });

  it('awards diligent (勤) for mistake-retry without perfect or excellent', () => {
    const grade = resolveStampGradeForDay(
      [makeRecord({ mode: 'mistake-retry', totalCount: 4, correctCount: 3, score: 75 })],
      10
    );
    expect(grade).toBe('diligent');
  });

  it('awards practiced (练) for regular practice below dailyGoal without 100% or mistake-retry', () => {
    const grade = resolveStampGradeForDay(
      [makeRecord({ mode: 'sync', totalCount: 5, correctCount: 3, score: 60 })],
      10
    );
    expect(grade).toBe('practiced');
  });

  it('returns empty when no sessions exist', () => {
    expect(resolveStampGradeForDay([], 10)).toBe('empty');
  });
});

describe('buildStampLedger', () => {
  it('handles empty records safely across 28-day and 7-day windows', () => {
    const ledger28 = buildStampLedger([], { days: 28, todayKey: '2026-12-02' });
    expect(ledger28.cells).toHaveLength(28);
    expect(ledger28.stampedDays).toBe(0);
    expect(ledger28.counts).toEqual({
      perfect: 0,
      excellent: 0,
      diligent: 0,
      practiced: 0,
    });
    expect(ledger28.cells[27].dateKey).toBe('2026-12-02');
    expect(ledger28.cells[27].isToday).toBe(true);
    expect(ledger28.cells[27].stamp).toBe('empty');
    expect(ledger28.cells[27].tiltDeg).toBe(0);
    expect(ledger28.cells[27].ariaLabel).toContain('未练习');

    const ledger7 = buildStampLedger([], { days: 7, todayKey: '2026-12-02' });
    expect(ledger7.cells).toHaveLength(7);
    expect(ledger7.cells[0].dateKey).toBe('2026-11-26');
    expect(ledger7.cells[6].dateKey).toBe('2026-12-02');
  });

  it('handles month and leap-year boundaries accurately', () => {
    // 2024 is a leap year; 7 days ending 2024-03-02 must include 2024-02-29
    const leapLedger = buildStampLedger([], { days: 7, todayKey: '2024-03-02' });
    expect(leapLedger.cells.map((c) => c.dateKey)).toEqual([
      '2024-02-25',
      '2024-02-26',
      '2024-02-27',
      '2024-02-28',
      '2024-02-29',
      '2024-03-01',
      '2024-03-02',
    ]);

    // Cross-year boundary: 7 days ending 2026-01-03
    const yearLedger = buildStampLedger([], { days: 7, todayKey: '2026-01-03' });
    expect(yearLedger.cells[0].dateKey).toBe('2025-12-28');
    expect(yearLedger.cells[6].dateKey).toBe('2026-01-03');
  });

  it('aggregates multiple sessions per day, computes accuracy, and generates complete Chinese ariaLabels', () => {
    const records: readonly ExamRecord[] = [
      makeRecord({
        id: 'r-perfect',
        createdAt: '2026-12-02T09:10:00+08:00',
        mode: 'sync',
        totalCount: 5,
        correctCount: 5,
        score: 100,
      }),
      makeRecord({
        id: 'r-same-day-2',
        createdAt: '2026-12-02T15:30:00+08:00',
        mode: 'sync',
        totalCount: 5,
        correctCount: 3,
        score: 60,
      }),
      makeRecord({
        id: 'r-excellent',
        createdAt: '2026-12-01T18:00:00+08:00',
        mode: 'sync',
        totalCount: 10,
        correctCount: 8,
        score: 80,
      }),
      makeRecord({
        id: 'r-diligent',
        createdAt: '2026-11-30T19:00:00+08:00',
        mode: 'mistake-retry',
        totalCount: 3,
        correctCount: 2,
        score: 67,
      }),
      makeRecord({
        id: 'r-practiced',
        createdAt: '2026-11-29T19:00:00+08:00',
        mode: 'sync',
        totalCount: 4,
        correctCount: 3,
        score: 75,
      }),
      // Outside 7-day window: should be ignored in 7-day summary
      makeRecord({
        id: 'r-old',
        createdAt: '2026-10-01T19:00:00+08:00',
        mode: 'sync',
        totalCount: 10,
        correctCount: 10,
        score: 100,
      }),
    ];

    const ledger = buildStampLedger(records, {
      days: 7,
      dailyGoal: 10,
      todayKey: '2026-12-02',
    });

    expect(ledger.stampedDays).toBe(4);
    expect(ledger.counts).toEqual({
      perfect: 1,
      excellent: 1,
      diligent: 1,
      practiced: 1,
    });

    const todayCell = ledger.cells[6];
    expect(todayCell.dateKey).toBe('2026-12-02');
    expect(todayCell.stamp).toBe('perfect');
    expect(todayCell.glyph).toBe('满');
    expect(todayCell.totalQuestions).toBe(10);
    expect(todayCell.correctCount).toBe(8);
    expect(todayCell.accuracy).toBe(80);
    expect(todayCell.sessionCount).toBe(2);
    expect(todayCell.ariaLabel).toContain('2026-12-02');
    expect(todayCell.ariaLabel).toContain('满');
    expect(todayCell.ariaLabel).toContain('10 题');
    expect(todayCell.ariaLabel).toContain('80%');
  });

  it('skips malformed timestamps and handles zero-question records without NaN', () => {
    const ledger = buildStampLedger(
      [
        makeRecord({
          id: 'r-bad-date',
          createdAt: 'not-a-timestamp',
          totalCount: 5,
          correctCount: 5,
          score: 100,
        }),
        makeRecord({
          id: 'r-zero-total',
          createdAt: '2026-12-02T12:00:00+08:00',
          totalCount: 0,
          correctCount: 0,
          score: 0,
        }),
      ],
      { days: 7, dailyGoal: 10, todayKey: '2026-12-02' }
    );

    const todayCell = ledger.cells[6];
    expect(todayCell.stamp).toBe('practiced');
    expect(todayCell.totalQuestions).toBe(0);
    expect(todayCell.accuracy).toBeNull();
    expect(Number.isNaN(todayCell.tiltDeg)).toBe(false);
  });

  it('awards excellent (优) when a graded isDailyChallenge session achieves 80% accuracy', () => {
    const questions: readonly QuestionItem[] = [1, 2, 3, 4, 5].map((n) => ({
      id: `dc-q-${n}`,
      grade: 2,
      semester: 'upper',
      subject: n === 5 ? 'science' : 'math',
      unitId: 'g2-upper-math-u1',
      unitTitle: '第1单元',
      editionName: '人教版',
      volumeLabel: '二年级上册',
      pageRange: 'P2-10',
      textbookPdfPath: 'test.pdf',
      type: 'single',
      difficulty: 'basic',
      stem: `口算第 ${n} 题`,
      options: ['A. 1', 'B. 2'],
      answer: 'A. 1',
      explanation: {
        keyPointHint: '考点',
        stepByStep: '步骤',
        dailyExample: '例子',
      },
      knowledgeTag: 'MA-TEST',
    }));

    const session = createQuizSession({
      id: 'daily-quiz-test',
      config: {
        grade: 2,
        semester: 'upper',
        subject: 'math',
        unitIds: ['g2-upper-math-u1'],
        difficulty: 'basic',
        count: 5,
        mode: 'custom',
        practiceMode: 'instant',
        isDailyChallenge: true,
      },
      questions,
      practiceMode: 'instant',
    });

    const graded = gradeQuizSession(
      {
        ...session,
        answers: {
          'dc-q-1': 'A. 1',
          'dc-q-2': 'A. 1',
          'dc-q-3': 'A. 1',
          'dc-q-4': 'A. 1',
          'dc-q-5': 'B. 2',
        },
      },
      60
    );

    expect(graded.record.isDailyChallenge).toBe(true);
    expect(graded.score).toBe(80);
    expect(getRecordSubjects({ ...graded.record, isDailyChallenge: undefined })).toEqual(['math', 'science']);
    const account = applyGradedQuizToAccount({
      ...INITIAL_DEMO_ACCOUNTS[0],
      lastPracticeDate: getTodayKey(),
      weeklyTrend: [{ dateLabel: '', dayLabel: '', overall: 0, count: 0 }],
    }, session, graded);
    expect(account.weeklyTrend).toHaveLength(7);
    expect(account.weeklyTrend[account.weeklyTrend.length - 1]).toMatchObject({
      math: 100,
      science: 0,
      overall: 50,
      count: 5,
    });


    const recordDateKey = extractRecordDateKey(graded.record.createdAt);
    expect(recordDateKey).not.toBeNull();
    const ledger = buildStampLedger([graded.record], {
      days: 7,
      dailyGoal: 20,
      todayKey: recordDateKey ?? undefined,
    });
    const todayCell = ledger.cells[ledger.cells.length - 1];
    expect(todayCell.stamp).toBe('excellent');
    expect(todayCell.glyph).toBe('优');
  });
});
