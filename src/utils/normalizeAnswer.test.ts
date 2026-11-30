import { describe, expect, it } from 'vitest';
import { checkQuestionAnswer, normalizeAnswer } from '../data/questionBank';
import type { QuestionItem } from '../types/study';

describe('normalizeAnswer', () => {
  it('trims, collapses spaces, lowercases, and strips Chinese period', () => {
    expect(normalizeAnswer('  Hello   World。 ')).toBe('hello world');
  });
});

describe('checkQuestionAnswer', () => {
  const base = {
    id: 't1',
    grade: 3,
    semester: 'upper',
    subject: 'math',
    unitId: 'u1',
    unitTitle: '单元',
    editionName: '人教版',
    volumeLabel: '三年级上册',
    pageRange: 'p.1',
    textbookPdfPath: 'x.pdf',
    chinaTextbookPath: 'x.pdf',
    chinaTextbookUrl: 'https://example.com',
    difficulty: 'basic',
    stem: '1+1=?',
    explanation: { keyPointHint: 'a', stepByStep: 'b', dailyExample: 'c' },
    knowledgeTag: 'MA-CALC-MULT-DIV',
  } as const;

  it('matches fill answers case-insensitively', () => {
    const q = {
      ...base,
      type: 'fill',
      answer: 'Flower',
      acceptedAnswers: ['flower'],
    } as QuestionItem;
    expect(checkQuestionAnswer(q, 'flower')).toBe(true);
    expect(checkQuestionAnswer(q, 'rose')).toBe(false);
  });

  it('accepts speaking pass token', () => {
    const q = {
      ...base,
      type: 'speaking',
      answer: 'Hello',
      speakingTarget: 'Hello',
    } as QuestionItem;
    expect(checkQuestionAnswer(q, '__SPEAK_PASS__|Hello')).toBe(true);
  });
});
