import { describe, expect, it } from 'vitest';
import type {
  ExamRecord,
  GradeNumber,
  MistakeEntry,
  QuestionItem,
  SubjectId,
} from '../types/study';
import {
  buildDailyChallenge,
  DAILY_CHALLENGE_DEFAULT_COUNT,
  DAILY_CHALLENGE_MAX_MISTAKES,
  hasCompletedDailyChallengeToday,
} from './dailyChallenge';

function makeQuestion(
  id: string,
  overrides: Partial<QuestionItem> = {}
): QuestionItem {
  const grade: GradeNumber = overrides.grade ?? 2;
  const subject: SubjectId = overrides.subject ?? 'math';
  return {
    id,
    grade,
    semester: overrides.semester ?? 'upper',
    subject,
    unitId: overrides.unitId ?? `g${grade}-upper-${subject}-u1`,
    unitTitle: overrides.unitTitle ?? '第1单元',
    editionName: overrides.editionName ?? '人教版',
    volumeLabel: overrides.volumeLabel ?? `${grade}年级上册`,
    pageRange: overrides.pageRange ?? 'P2-10',
    textbookPdfPath: overrides.textbookPdfPath ?? 'test.pdf',
    type: overrides.type ?? 'single',
    difficulty: overrides.difficulty ?? 'basic',
    stem: overrides.stem ?? `测试题干 ${id}`,
    options: overrides.options ?? ['A. 1', 'B. 2', 'C. 3', 'D. 4'],
    answer: overrides.answer ?? 'A. 1',
    explanation: overrides.explanation ?? {
      keyPointHint: '考点提示',
      stepByStep: '解析步骤',
      dailyExample: '生活例子',
    },
    knowledgeTag: overrides.knowledgeTag ?? 'MA-TEST',
    ...overrides,
  };
}

function makeMistake(
  question: QuestionItem,
  overrides: Partial<MistakeEntry> = {}
): MistakeEntry {
  return {
    questionId: question.id,
    question,
    wrongCount: overrides.wrongCount ?? 1,
    lastWrongAnswer: overrides.lastWrongAnswer ?? 'B. 2',
    lastWrongAt: overrides.lastWrongAt ?? '2026-12-01T10:00:00Z',
    mastered: overrides.mastered ?? false,
  };
}

function makeRecord(overrides: Partial<ExamRecord> = {}): ExamRecord {
  const q = makeQuestion('rec-q1');
  return {
    id: overrides.id ?? 'rec-1',
    createdAt: overrides.createdAt ?? '2026-12-02T09:00:00+08:00',
    grade: overrides.grade ?? 2,
    semester: overrides.semester ?? 'upper',
    subject: overrides.subject ?? 'math',
    editionName: '人教版',
    volumeLabel: '二年级上册',
    unitTitles: overrides.unitTitles ?? ['第1单元'],
    difficulty: 'basic',
    mode: overrides.mode ?? 'custom',
    isDailyChallenge: overrides.isDailyChallenge,
    totalCount: overrides.totalCount ?? 5,
    correctCount: overrides.correctCount ?? 5,
    score: overrides.score ?? 100,
    durationSeconds: overrides.durationSeconds ?? 90,
    items: overrides.items ?? [{ question: q, userAnswer: q.answer, isCorrect: true }],
  };
}

describe('buildDailyChallenge', () => {
  const basePool: readonly QuestionItem[] = [
    makeQuestion('g2-math-1', { grade: 2, subject: 'math' }),
    makeQuestion('g2-math-2', { grade: 2, subject: 'math' }),
    makeQuestion('g2-math-3', { grade: 2, subject: 'math' }),
    makeQuestion('g2-chinese-1', { grade: 2, subject: 'chinese' }),
    makeQuestion('g2-chinese-2', { grade: 2, subject: 'chinese' }),
    makeQuestion('g2-science-1', { grade: 2, subject: 'science' }),
    makeQuestion('g2-science-2', { grade: 2, subject: 'science' }),
    makeQuestion('g2-morality-1', { grade: 2, subject: 'morality' }),
    makeQuestion('g2-morality-2', { grade: 2, subject: 'morality' }),
    makeQuestion('g3-math-1', { grade: 3, subject: 'math' }),
  ];

  it('produces deterministic results for the same dateKey and grade regardless of input order', () => {
    const first = buildDailyChallenge({
      dateKey: '2026-12-02',
      grade: 2,
      pool: basePool,
      mistakes: [],
    });
    const second = buildDailyChallenge({
      dateKey: '2026-12-02',
      grade: 2,
      pool: [...basePool].reverse(),
      mistakes: [],
    });

    expect(first.questions).toHaveLength(DAILY_CHALLENGE_DEFAULT_COUNT);
    expect(first.questions.map((q) => q.id)).toEqual(
      second.questions.map((q) => q.id)
    );
    expect(first.questions.every((q) => q.grade === 2)).toBe(true);
  });

  it('changes the picked set across different dates', () => {
    const day1 = buildDailyChallenge({
      dateKey: '2026-12-02',
      grade: 2,
      pool: basePool,
    });
    const day2 = buildDailyChallenge({
      dateKey: '2026-12-03',
      grade: 2,
      pool: basePool,
    });
    const day3 = buildDailyChallenge({
      dateKey: '2026-12-04',
      grade: 2,
      pool: basePool,
    });

    const sigs = new Set([
      day1.questions.map((q) => q.id).join(','),
      day2.questions.map((q) => q.id).join(','),
      day3.questions.map((q) => q.id).join(','),
    ]);
    expect(sigs.size).toBeGreaterThan(1);
  });

  it('prioritizes up to 2 unmastered same-grade mistakes and fills remaining slots from grade pool', () => {
    const m1 = makeMistake(makeQuestion('m-g2-1', { grade: 2, subject: 'math' }));
    const m2 = makeMistake(makeQuestion('m-g2-2', { grade: 2, subject: 'chinese' }));
    const m3 = makeMistake(makeQuestion('m-g2-3', { grade: 2, subject: 'science' }));
    const masteredMistake = makeMistake(
      makeQuestion('m-g2-mastered', { grade: 2, subject: 'math' }),
      { mastered: true }
    );
    const otherGradeMistake = makeMistake(
      makeQuestion('m-g3-1', { grade: 3, subject: 'math' })
    );

    const res = buildDailyChallenge({
      dateKey: '2026-12-02',
      grade: 2,
      pool: basePool,
      mistakes: [otherGradeMistake, masteredMistake, m1, m2, m3],
    });

    expect(res.questions).toHaveLength(5);
    expect(res.mistakeCount).toBe(DAILY_CHALLENGE_MAX_MISTAKES);
    expect(res.freshCount).toBe(3);
    expect(res.mistakeQuestionIds).toHaveLength(2);
    // All picked mistakes should be unmastered and from grade 2 (same-grade preferred)
    for (const id of res.mistakeQuestionIds) {
      expect(['m-g2-1', 'm-g2-2', 'm-g2-3']).toContain(id);
    }
    expect(res.questions.some((q) => q.id === 'm-g2-mastered')).toBe(false);
    expect(res.questions.some((q) => q.id === 'm-g3-1')).toBe(false);
  });

  it('falls back to other-grade unmastered mistakes when same-grade mistakes are fewer than maxMistakes', () => {
    const sameGrade = makeMistake(makeQuestion('m-g2-only', { grade: 2, subject: 'math' }));
    const otherGrade = makeMistake(makeQuestion('m-g3-extra', { grade: 3, subject: 'english' }));

    const res = buildDailyChallenge({
      dateKey: '2026-12-02',
      grade: 2,
      pool: basePool,
      mistakes: [otherGrade, sameGrade],
    });

    expect(res.questions).toHaveLength(5);
    expect(res.mistakeCount).toBe(2);
    expect(res.mistakeQuestionIds).toEqual(['m-g2-only', 'm-g3-extra']);
  });

  it('deduplicates questions across mistakes and pool by id and normalized stem', () => {
    const sharedQ = makeQuestion('g2-math-1', {
      grade: 2,
      subject: 'math',
      stem: '3 × 4 = ？',
    });
    const duplicateStemInPool = makeQuestion('g2-math-dup-stem', {
      grade: 2,
      subject: 'math',
      stem: '3 × 4 = ?',
    });
    const pool = [
      sharedQ,
      duplicateStemInPool,
      makeQuestion('g2-chinese-1', { grade: 2, subject: 'chinese' }),
      makeQuestion('g2-science-1', { grade: 2, subject: 'science' }),
      makeQuestion('g2-morality-1', { grade: 2, subject: 'morality' }),
      makeQuestion('g2-math-2', { grade: 2, subject: 'math' }),
    ];

    const res = buildDailyChallenge({
      dateKey: '2026-12-02',
      grade: 2,
      pool,
      mistakes: [makeMistake(sharedQ)],
    });

    expect(res.questions).toHaveLength(5);
    const ids = res.questions.map((q) => q.id);
    expect(new Set(ids).size).toBe(5);
    expect(ids).toContain('g2-math-1');
    expect(ids).not.toContain('g2-math-dup-stem');
  });

  it('degrades gracefully when the pool has fewer than 5 questions or is empty', () => {
    const emptyRes = buildDailyChallenge({
      dateKey: '2026-12-02',
      grade: 2,
      pool: [],
      mistakes: [],
    });
    expect(emptyRes.questions).toEqual([]);
    expect(emptyRes.mistakeCount).toBe(0);
    expect(emptyRes.freshCount).toBe(0);

    const tinyPool = [
      makeQuestion('tiny-1', { grade: 2, subject: 'math' }),
      makeQuestion('tiny-2', { grade: 2, subject: 'chinese' }),
    ];
    const tinyRes = buildDailyChallenge({
      dateKey: '2026-12-02',
      grade: 2,
      pool: tinyPool,
      mistakes: [],
    });
    expect(tinyRes.questions).toHaveLength(2);
    expect(tinyRes.freshCount).toBe(2);
  });
});

describe('hasCompletedDailyChallengeToday', () => {
  it('returns true when today has an explicit isDailyChallenge record', () => {
    const selection = buildDailyChallenge({
      dateKey: '2026-12-02',
      grade: 2,
      pool: [makeQuestion('q1'), makeQuestion('q2')],
    });
    const completed = hasCompletedDailyChallengeToday({
      records: [
        makeRecord({
          createdAt: '2026-12-02T10:30:00+08:00',
          isDailyChallenge: true,
          totalCount: 5,
          correctCount: 4,
          score: 80,
        }),
      ],
      todayKey: '2026-12-02',
      todayAnsweredCount: 5,
      dailyGoal: 20,
      selection,
    });
    expect(completed).toBe(true);
  });

  it('returns true when today answered count meets dailyGoal', () => {
    const selection = buildDailyChallenge({
      dateKey: '2026-12-02',
      grade: 2,
      pool: [makeQuestion('q1')],
    });
    expect(
      hasCompletedDailyChallengeToday({
        records: [],
        todayKey: '2026-12-02',
        todayAnsweredCount: 20,
        dailyGoal: 20,
        selection,
      })
    ).toBe(true);
  });

  it('returns false when neither daily challenge nor daily goal is met today', () => {
    const selection = buildDailyChallenge({
      dateKey: '2026-12-02',
      grade: 2,
      pool: [makeQuestion('q1'), makeQuestion('q2')],
    });
    expect(
      hasCompletedDailyChallengeToday({
        records: [
          makeRecord({
            createdAt: '2026-12-01T18:00:00+08:00',
            isDailyChallenge: true,
          }),
        ],
        todayKey: '2026-12-02',
        todayAnsweredCount: 0,
        lastPracticeDate: '2026-12-01',
        dailyGoal: 10,
        selection,
      })
    ).toBe(false);
  });

  it('ignores stale todayAnsweredCount from a previous day when lastPracticeDate !== todayKey', () => {
    const selection = buildDailyChallenge({
      dateKey: '2026-12-02',
      grade: 2,
      pool: [makeQuestion('q1'), makeQuestion('q2')],
    });
    expect(
      hasCompletedDailyChallengeToday({
        records: [],
        todayKey: '2026-12-02',
        todayAnsweredCount: 25,
        lastPracticeDate: '2026-12-01',
        dailyGoal: 20,
        selection,
      })
    ).toBe(false);
  });
});
