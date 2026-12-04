import { describe, expect, it } from 'vitest';
import type { QuestionItem } from '../types/study';
import { buildQuestionHistoryRank, toQuestionHistoryEntries } from './questionSelection';
import { createSimilarQuestionLookup, pickSimilarQuestion } from './similarQuestions';

const source: QuestionItem = {
  id: 'original', grade: 3, semester: 'upper', subject: 'math',
  unitId: 'unit-4', unitTitle: '多位数乘一位数', editionName: '人教版',
  volumeLabel: '三年级上册', pageRange: '', textbookPdfPath: '',
  type: 'fill', difficulty: 'basic', stem: '１２ × 3 = ?', answer: '36',
  knowledgeTag: 'MA-CALC-MULT-DIV',
  explanation: { keyPointHint: '', stepByStep: '', dailyExample: '' },
};
const alternative: QuestionItem = { ...source, id: 'other', stem: '21 × 3 = ?', answer: '63' };

describe('similar question lookup', () => {
  it('requires a matching grade, semester, subject, unit and knowledge tag', () => {
    const wrongScope: QuestionItem[] = [
      { ...alternative, grade: 4 }, { ...alternative, semester: 'lower' },
      { ...alternative, subject: 'english' }, { ...alternative, unitId: 'another-unit' },
      { ...alternative, knowledgeTag: 'MA-UNIT-TIME' },
    ];
    const lookup = createSimilarQuestionLookup([...wrongScope, alternative], new Set());
    expect(lookup(source)).toEqual([alternative]);
  });

  it('does not offer the original, a reformatted copy, or an unrelated fallback', () => {
    const lookup = createSimilarQuestionLookup([
      source, { ...alternative, stem: '12×3=？' }, { ...alternative, id: source.id },
      { ...alternative, unitId: 'other-unit' },
    ], new Set());
    expect(lookup(source)).toEqual([]);
  });

  it('prefers unseen questions from either bank and falls back only within the same scope', () => {
    const custom = { ...alternative, id: 'custom', stem: '31 × 3 = ?', answer: '93', isCustom: true };
    const pool = [alternative, custom];
    expect(createSimilarQuestionLookup(pool, new Set([alternative.id]))(source)).toEqual([custom]);
    expect(createSimilarQuestionLookup(pool, new Set([custom.id]))(source)).toEqual([alternative]);
    expect(createSimilarQuestionLookup(pool, new Set([custom.id, alternative.id]))(source)).toEqual(pool);
  });

  it('does not infer a match from missing metadata', () => {
    for (const missing of [{ knowledgeTag: '' }, { unitId: '' }]) {
      const lookup = createSimilarQuestionLookup([{ ...alternative, ...missing }], new Set());
      expect(lookup({ ...source, ...missing })).toEqual([]);
    }
  });

  it('deduplicates repeated candidate stems and prioritizes least-recently-seen when all are attempted', () => {
    const dupAlt: QuestionItem = { ...alternative, id: 'other-dup', stem: '【变式】21 × 3 = ____' };
    const third: QuestionItem = { ...source, id: 'third', stem: '31 × 3 = ?', answer: '93' };
    const historyRank = buildQuestionHistoryRank({
      recentHistory: toQuestionHistoryEntries([third, alternative]),
    });

    const lookup = createSimilarQuestionLookup(
      [alternative, dupAlt, third],
      new Set([alternative.id, third.id]),
      historyRank
    );
    const result = lookup(source);
    expect(result).toHaveLength(2);
    // `alternative` was seen longer ago than `third`, so it comes first
    expect(result[0].id).toBe(alternative.id);
    expect(pickSimilarQuestion(result, historyRank)?.id).toBe(alternative.id);
  });
});
