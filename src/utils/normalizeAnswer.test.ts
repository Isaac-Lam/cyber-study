import { describe, expect, it } from 'vitest';
import { checkQuestionAnswer, ensureGradePacksLoaded, normalizeAnswer } from '../data/questionBank';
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

  it('grades both coefficients of potassium permanganate decomposition', async () => {
    const questions = await ensureGradePacksLoaded(9);
    const question = questions.find((q) => q.id === 'original-batch-chemistry-g9-upper-chemistry-u2-q027');
    expect(question).toBeDefined();
    for (const answer of ['2；1', '2,1', '2，1', '2 1', '2, 1']) {
      expect(checkQuestionAnswer(question!, answer)).toBe(true);
    }
    for (const answer of ['2；3', '2,3', '21']) {
      expect(checkQuestionAnswer(question!, answer)).toBe(false);
    }
  });

  it('grades g8 biology two-blank heredity fill question across separators', async () => {
    const questions = await ensureGradePacksLoaded(8);
    const question = questions.find((q) => q.id === 'original-batch-biology-g8-lower-biology-u2-q022');
    expect(question).toBeDefined();
    for (const answer of [
      '基因型；环境',
      '基因型,环境',
      '基因型，环境',
      '基因型 环境',
      '基因型, 环境',
      '基因型;环境',
      '基因型和环境',
      '基因,环境',
      '遗传物质 环境',
    ]) {
      expect(checkQuestionAnswer(question!, answer)).toBe(true);
    }
    expect(checkQuestionAnswer(question!, '基因型')).toBe(false);
  });

  it('grades g8 physics two-blank convex lens fill question across separators', async () => {
    const questions = await ensureGradePacksLoaded(8);
    const question = questions.find((q) => q.id === 'original-batch-physics-g8-upper-physics-u5-q014');
    expect(question).toBeDefined();
    for (const answer of [
      '正；放大',
      '正,放大',
      '正，放大',
      '正 放大',
      '正立；放大',
      '正立,放大',
      '正立，放大',
      '正立 放大',
      '正立放大',
    ]) {
      expect(checkQuestionAnswer(question!, answer)).toBe(true);
    }
    expect(checkQuestionAnswer(question!, '倒；放大')).toBe(false);
  });

  it('grades g9 chemistry phosphorus combustion two-blank fill question across separators and subscripts', async () => {
    const questions = await ensureGradePacksLoaded(9);
    const question = questions.find((q) => q.id === 'original-batch-chemistry-g9-upper-chemistry-u2-q023');
    expect(question).toBeDefined();
    for (const answer of [
      '2P₂O₅；P₂O₅',
      '2P₂O₅,P₂O₅',
      '2P₂O₅，P₂O₅',
      '2P₂O₅ P₂O₅',
      '2P2O5；P2O5',
      '2P2O5,P2O5',
      '2P2O5，P2O5',
      '2P2O5 P2O5',
      '2p2o5, p2o5',
    ]) {
      expect(checkQuestionAnswer(question!, answer)).toBe(true);
    }
    expect(checkQuestionAnswer(question!, 'P₂O₅；2P₂O₅')).toBe(false);
  });

  it('grades g9 chemistry hydrogen peroxide catalyst question cleanly without stem ambiguity', async () => {
    const questions = await ensureGradePacksLoaded(9);
    const question = questions.find((q) => q.id === 'original-batch-chemistry-g9-upper-chemistry-u2-q026');
    expect(question).toBeDefined();
    expect(question!.stem).not.toContain('横线处为');
    for (const answer of [
      '二氧化锰；MnO₂',
      '二氧化锰,MnO₂',
      '二氧化锰，MnO₂',
      '二氧化锰 MnO₂',
      '二氧化锰；MnO2',
      '二氧化锰,MnO2',
      '二氧化锰，MnO2',
      '二氧化锰 MnO2',
      'MnO₂；二氧化锰',
      'MnO2,二氧化锰',
      'MnO2，二氧化锰',
      'MnO2 二氧化锰',
    ]) {
      expect(checkQuestionAnswer(question!, answer)).toBe(true);
    }
    expect(checkQuestionAnswer(question!, '高锰酸钾；KMnO4')).toBe(false);
  });

  it('does not treat commas as whitespace for single-blank English phrases', () => {
    const q = {
      ...base,
      subject: 'english',
      type: 'fill',
      stem: 'Look! The students ____ (clean) the park.',
      answer: 'are cleaning',
    } as QuestionItem;
    expect(checkQuestionAnswer(q, 'are cleaning')).toBe(true);
    expect(checkQuestionAnswer(q, 'are, cleaning')).toBe(false);
  });
});
