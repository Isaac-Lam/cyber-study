import { describe, expect, it } from 'vitest';
import { generateQuizQuestions } from '../data/questionBank';
import type { ExamRecord, QuestionItem, QuizConfig } from '../types/study';
import {
  buildQuestionDedupeKey,
  buildQuestionHistoryRank,
  dedupeQuestionsById,
  dedupeQuestionsByStem,
  mergeQuestionHistory,
  normalizeQuestionStem,
  selectQuestionsWithHistory,
  selectTieredQuizQuestions,
  toQuestionHistoryEntries,
  type QuestionHistoryEntry,
} from './questionSelection';

function makeSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function makeQuestion(
  id: string,
  overrides: Partial<QuestionItem> = {}
): QuestionItem {
  return {
    id,
    grade: 3,
    semester: 'upper',
    subject: 'math',
    unitId: 'g3-upper-math-u1',
    unitTitle: '第1单元 时、分、秒',
    editionName: '人教版',
    volumeLabel: '三年级上册',
    pageRange: 'P2-8',
    textbookPdfPath: 'math.pdf',
    type: 'single',
    difficulty: 'standard',
    stem: `计算题 ${id}：10 + ${id} = ?`,
    options: ['A. 1', 'B. 2'],
    answer: 'A. 1',
    knowledgeTag: 'MA-UNIT-TIME',
    explanation: {
      keyPointHint: 'hint',
      stepByStep: 'step',
      dailyExample: 'example',
    },
    ...overrides,
  };
}

function makeExamRecord(id: string, questions: readonly QuestionItem[]): ExamRecord {
  return {
    id,
    createdAt: '2026-12-01T10:00:00.000Z',
    grade: 3,
    semester: 'upper',
    subject: 'math',
    editionName: '人教版',
    volumeLabel: '三年级上册',
    unitTitles: ['第1单元'],
    difficulty: 'standard',
    mode: 'sync',
    totalCount: questions.length,
    correctCount: questions.length,
    score: 100,
    durationSeconds: 60,
    items: questions.map((question) => ({
      question,
      userAnswer: question.answer,
      isCorrect: true,
    })),
  };
}

describe('questionSelection normalization & deduplication', () => {
  it('normalizes stems across unit prefixes, full-width chars, punctuation, and blank styles', () => {
    const a = normalizeQuestionStem('【分与合】书包里有 16 本绘本，还剩 ？ 本。');
    const b = normalizeQuestionStem('【标准分类】书包里有１６本绘本,还剩 ____ 本!');
    expect(a).toBe(b);
    expect(a).toBe('书包里有16本绘本还剩本');
  });

  it('falls back to question id when stem normalizes to empty', () => {
    const q1 = makeQuestion('img-1', { stem: '【看图】 ___ ？' });
    const q2 = makeQuestion('img-2', { stem: '【看图】 ？' });
    expect(buildQuestionDedupeKey(q1)).toBe('id::img-1');
    expect(buildQuestionDedupeKey(q2)).toBe('id::img-2');
    expect(dedupeQuestionsByStem([q1, q2])).toHaveLength(2);
  });

  it('deduplicates questions by id and by normalized stem within a single round', () => {
    const pool = [
      makeQuestion('q1', { stem: '【单位“1”应用】一根彩带长 24 米，用去 1/4，还剩 ？ 米。' }),
      makeQuestion('q1', { stem: '【单位“1”应用】一根彩带长 24 米，用去 1/4，还剩 ？ 米。' }),
      makeQuestion('q2', { stem: '【比例尺应用】一根彩带长 24 米，用去 1/4，还剩 ____ 米。' }),
      makeQuestion('q3', { stem: '一根彩带长 36 米，用去 1/4，还剩 ？ 米。' }),
    ];

    expect(dedupeQuestionsById(pool).map((q) => q.id)).toEqual(['q1', 'q2', 'q3']);
    const picked = selectQuestionsWithHistory(pool, 5, { rng: makeSeededRng(42) });
    expect(picked).toHaveLength(2);
    const keys = new Set(picked.map((q) => buildQuestionDedupeKey(q)));
    expect(keys.size).toBe(2);
  });
});

describe('multi-round history avoidance, cooldown, and graceful degradation', () => {
  it('draws 3 consecutive rounds with zero repeats until the pool is exhausted', () => {
    const pool = Array.from({ length: 15 }, (_, i) =>
      makeQuestion(`q-${i + 1}`, { stem: `独立练习题 第 ${i + 1} 题` })
    );
    const rng = makeSeededRng(7);
    let history: QuestionHistoryEntry[] = [];
    const seenAcrossRounds = new Set<string>();

    for (let round = 0; round < 3; round++) {
      const drawn = selectQuestionsWithHistory(pool, 5, {
        recentHistory: history,
        cooldownWindow: 10,
        rng,
      });
      expect(drawn).toHaveLength(5);
      for (const q of drawn) {
        expect(seenAcrossRounds.has(q.id)).toBe(false);
        seenAcrossRounds.add(q.id);
      }
      history = mergeQuestionHistory(toQuestionHistoryEntries(drawn), history);
    }

    expect(seenAcrossRounds.size).toBe(15);
  });

  it('recycles oldest-seen questions first and avoids immediately repeating the previous round', () => {
    const pool = Array.from({ length: 12 }, (_, i) =>
      makeQuestion(`q-${i + 1}`, { stem: `循环测试题 ${i + 1}` })
    );
    const rng = makeSeededRng(99);
    let history: QuestionHistoryEntry[] = [];

    const round1 = selectQuestionsWithHistory(pool, 4, { recentHistory: history, cooldownWindow: 8, rng });
    history = mergeQuestionHistory(toQuestionHistoryEntries(round1), history);

    const round2 = selectQuestionsWithHistory(pool, 4, { recentHistory: history, cooldownWindow: 8, rng });
    history = mergeQuestionHistory(toQuestionHistoryEntries(round2), history);

    const round3 = selectQuestionsWithHistory(pool, 4, { recentHistory: history, cooldownWindow: 8, rng });
    history = mergeQuestionHistory(toQuestionHistoryEntries(round3), history);

    // Round 4 must recycle from round1 (oldest), with 0 overlap with round3 (just finished)
    const round4 = selectQuestionsWithHistory(pool, 4, { recentHistory: history, cooldownWindow: 8, rng });
    const round1Ids = new Set(round1.map((q) => q.id));
    const round3Ids = new Set(round3.map((q) => q.id));

    expect(round4).toHaveLength(4);
    expect(round4.every((q) => round1Ids.has(q.id))).toBe(true);
    expect(round4.some((q) => round3Ids.has(q.id))).toBe(false);
  });

  it('handles small pools where pool size < count without duplicating or looping', () => {
    const tinyPool = [
      makeQuestion('a', { stem: '小样本题目 A' }),
      makeQuestion('b', { stem: '小样本题目 B' }),
      makeQuestion('b-dup', { stem: '【变体标签】小样本题目 B！' }),
      makeQuestion('c', { stem: '小样本题目 C' }),
    ];

    const picked = selectQuestionsWithHistory(tinyPool, 10, { rng: makeSeededRng(1) });
    expect(picked).toHaveLength(3);
    expect(new Set(picked.map((q) => buildQuestionDedupeKey(q))).size).toBe(3);
  });

  it('handles boundary inputs safely (empty pool, count <= 0, invalid RNG values)', () => {
    const q = makeQuestion('only', { stem: '唯一题目' });
    expect(selectQuestionsWithHistory([], 5)).toEqual([]);
    expect(selectQuestionsWithHistory([q], 0)).toEqual([]);
    expect(selectQuestionsWithHistory([q], -3)).toEqual([]);
    expect(
      selectQuestionsWithHistory([q], 5, { rng: () => Number.NaN })
    ).toEqual([q]);
    expect(
      selectQuestionsWithHistory([q], 5, { rng: () => 2.5 })
    ).toEqual([q]);
    expect(mergeQuestionHistory(toQuestionHistoryEntries([q]), [], 0)).toEqual([]);
  });

  it('caps and deduplicates merged history keeping the newest position', () => {
    const e1 = { id: 'q1', dedupeKey: 'math::1' };
    const e2 = { id: 'q2', dedupeKey: 'math::2' };
    const e3 = { id: 'q3', dedupeKey: 'math::3' };
    const merged = mergeQuestionHistory([e3, e1], [e1, e2], 2);
    expect(merged).toEqual([e3, e1]);
  });

  it('uses submitted exam records and activeQuestions to avoid repeats even without local draw history', () => {
    const pool = Array.from({ length: 6 }, (_, i) =>
      makeQuestion(`r-${i + 1}`, { stem: `历史避让题 ${i + 1}` })
    );
    const records = [makeExamRecord('rec-1', pool.slice(0, 2))];
    const activeQuestions = pool.slice(2, 4);

    const picked = selectQuestionsWithHistory(pool, 2, {
      records,
      activeQuestions,
      rng: makeSeededRng(12),
    });

    expect(picked.map((q) => q.id).sort()).toEqual(['r-5', 'r-6']);

    const rank = buildQuestionHistoryRank({ records, activeQuestions });
    // activeQuestions have smaller (more recent) rank than submitted records
    expect(rank.idRecency.get('r-3')!).toBeLessThan(rank.idRecency.get('r-1')!);
  });
});

describe('generateQuizQuestions tiered selection', () => {
  const baseConfig: QuizConfig = {
    grade: 3,
    semester: 'upper',
    subject: 'math',
    unitIds: ['g3-upper-math-u1'],
    difficulty: 'standard',
    count: 5,
    mode: 'sync',
  };

  it('never pads a quiz with duplicate stems even when distinct IDs share identical stems', () => {
    const builtinPool: QuestionItem[] = [
      makeQuestion('u1-q1', { stem: '100 以内进位笔算：35 + 21 = ？' }),
      makeQuestion('u1-q2', { stem: '100 以内进位笔算：35 + 21 = ____' }),
      makeQuestion('u1-q3', { stem: '100 以内进位笔算：49 + 31 = ？' }),
      makeQuestion('u2-q1', { unitId: 'g3-upper-math-u2', stem: '100 以内进位笔算：35 + 21 = ？' }),
      makeQuestion('u2-q2', { unitId: 'g3-upper-math-u2', stem: '100 以内进位笔算：49 + 31 = ？' }),
    ];

    const result = generateQuizQuestions(baseConfig, [], builtinPool, {
      rng: makeSeededRng(5),
    });
    expect(result).toHaveLength(2);
    expect(new Set(result.map((q) => buildQuestionDedupeKey(q))).size).toBe(2);
  });

  it('prefers unseen selected-unit questions first, then cooled-down selected-unit or unseen tier3', () => {
    const tier1 = Array.from({ length: 4 }, (_, i) =>
      makeQuestion(`t1-${i + 1}`, {
        unitId: 'g3-upper-math-u1',
        difficulty: 'standard',
        stem: `目标单元标准题 ${i + 1}`,
      })
    );
    const tier2 = Array.from({ length: 4 }, (_, i) =>
      makeQuestion(`t2-${i + 1}`, {
        unitId: 'g3-upper-math-u1',
        difficulty: 'basic',
        stem: `目标单元基础题 ${i + 1}`,
      })
    );
    const tier3 = Array.from({ length: 6 }, (_, i) =>
      makeQuestion(`t3-${i + 1}`, {
        unitId: 'g3-upper-math-u2',
        difficulty: 'standard',
        stem: `同年级拓展单元题 ${i + 1}`,
      })
    );
    const pool = [...tier1, ...tier2, ...tier3];
    const rng = makeSeededRng(21);

    // Round 1: 4 from tier1 + 1 from tier2 (all from selected unit)
    const round1 = generateQuizQuestions(baseConfig, [], pool, { rng });
    expect(round1).toHaveLength(5);
    expect(round1.filter((q) => q.id.startsWith('t1-'))).toHaveLength(4);
    expect(round1.filter((q) => q.id.startsWith('t2-'))).toHaveLength(1);

    // Round 2: remaining 3 unseen from tier2 + 2 unseen from tier3 (0 repeats from round 1!)
    const history1 = toQuestionHistoryEntries(round1);
    const round2 = generateQuizQuestions(baseConfig, [], pool, {
      recentHistory: history1,
      cooldownWindow: 10,
      rng,
    });
    const round1Ids = new Set(round1.map((q) => q.id));
    expect(round2).toHaveLength(5);
    expect(round2.some((q) => round1Ids.has(q.id))).toBe(false);
    expect(round2.filter((q) => q.id.startsWith('t2-'))).toHaveLength(3);
    expect(round2.filter((q) => q.id.startsWith('t3-'))).toHaveLength(2);
  });

  it('surfaces unseen custom questions promptly without repeating them in every subsequent round', () => {
    const customQuestions = [
      makeQuestion('c-1', { isCustom: true, stem: '家长自录题 1' }),
      makeQuestion('c-2', { isCustom: true, stem: '家长自录题 2' }),
    ];
    const builtinPool = Array.from({ length: 8 }, (_, i) =>
      makeQuestion(`b-${i + 1}`, { stem: `同步内置题 ${i + 1}` })
    );
    const rng = makeSeededRng(33);

    const round1 = generateQuizQuestions(baseConfig, customQuestions, builtinPool, { rng });
    expect(round1.slice(0, 2).every((q) => q.isCustom)).toBe(true);

    // Round 2: custom questions were just practiced, so remaining 5 unseen builtin questions are picked instead!
    const history1 = toQuestionHistoryEntries(round1);
    const round2 = generateQuizQuestions(baseConfig, customQuestions, builtinPool, {
      recentHistory: history1,
      cooldownWindow: 10,
      rng,
    });
    expect(round2).toHaveLength(5);
    expect(round2.some((q) => q.isCustom)).toBe(false);
  });

  it('returns cooled-down tier1 questions before tier3 when selected unit has enough history depth', () => {
    const tier1 = Array.from({ length: 6 }, (_, i) =>
      makeQuestion(`u1-${i + 1}`, { stem: `本单元题 ${i + 1}` })
    );
    const tier3 = Array.from({ length: 6 }, (_, i) =>
      makeQuestion(`u2-${i + 1}`, { unitId: 'g3-upper-math-u2', stem: `他单元题 ${i + 1}` })
    );
    // Suppose u1-1..u1-3 are old (rank 6..8 >= cooldown 4), u1-4..u1-6 are recent (rank 0..2)
    const history: QuestionHistoryEntry[] = [
      { id: 'u1-6', dedupeKey: buildQuestionDedupeKey(tier1[5]) },
      { id: 'u1-5', dedupeKey: buildQuestionDedupeKey(tier1[4]) },
      { id: 'u1-4', dedupeKey: buildQuestionDedupeKey(tier1[3]) },
      { id: 'other-1', dedupeKey: 'math::other1' },
      { id: 'other-2', dedupeKey: 'math::other2' },
      { id: 'other-3', dedupeKey: 'math::other3' },
      { id: 'u1-3', dedupeKey: buildQuestionDedupeKey(tier1[2]) },
      { id: 'u1-2', dedupeKey: buildQuestionDedupeKey(tier1[1]) },
      { id: 'u1-1', dedupeKey: buildQuestionDedupeKey(tier1[0]) },
    ];

    const picked = selectTieredQuizQuestions(
      { tier1, tier2: [], tier3 },
      3,
      { recentHistory: history, cooldownWindow: 4, rng: makeSeededRng(11) }
    );
    expect(picked.map((q) => q.id).sort()).toEqual(['u1-1', 'u1-2', 'u1-3']);
  });
});
