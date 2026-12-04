import { describe, expect, it } from 'vitest';
import { buildSpeechText } from '../components/quiz/quizStudioConfig';
import type { QuestionItem } from '../types/study';
import { stripOptionPrefix } from './optionText';

describe('stripOptionPrefix', () => {
  it('strips standard option prefixes like A. / B. / C. / D. regardless of index', () => {
    expect(stripOptionPrefix('A. 8:32')).toBe('8:32');
    expect(stripOptionPrefix('B. 8:42')).toBe('8:42');
    expect(stripOptionPrefix('C. 215')).toBe('215');
    expect(stripOptionPrefix('D. 太阳')).toBe('太阳');
    expect(stripOptionPrefix('E. 选项五')).toBe('选项五');
    expect(stripOptionPrefix('F. 选项六')).toBe('选项六');
    expect(stripOptionPrefix('  A. 8:32  ')).toBe('8:32');
  });

  it('strips Chinese/parenthesized/colon/lowercase option prefix variants', () => {
    expect(stripOptionPrefix('A、春风')).toBe('春风');
    expect(stripOptionPrefix('B、 8:42')).toBe('8:42');
    expect(stripOptionPrefix('C) 42')).toBe('42');
    expect(stripOptionPrefix('D）选项四')).toBe('选项四');
    expect(stripOptionPrefix('(A) 100')).toBe('100');
    expect(stripOptionPrefix('（B）200')).toBe('200');
    expect(stripOptionPrefix('(C). hello')).toBe('hello');
    expect(stripOptionPrefix('A: 冒号选项')).toBe('冒号选项');
    expect(stripOptionPrefix('B：中文冒号')).toBe('中文冒号');
    expect(stripOptionPrefix('C．全角点')).toBe('全角点');
    expect(stripOptionPrefix('a. lowercase')).toBe('lowercase');
    expect(stripOptionPrefix('A.8:32')).toBe('8:32');
    expect(stripOptionPrefix('B.太阳')).toBe('太阳');
    expect(stripOptionPrefix('C.(-3)²')).toBe('(-3)²');
  });

  it('preserves English abbreviations such as A.M., B.C., A.D., P.M., e.g., U.S.A.', () => {
    expect(stripOptionPrefix('A.M.')).toBe('A.M.');
    expect(stripOptionPrefix('a.m.')).toBe('a.m.');
    expect(stripOptionPrefix('B.C.')).toBe('B.C.');
    expect(stripOptionPrefix('b.c.')).toBe('b.c.');
    expect(stripOptionPrefix('A.D.')).toBe('A.D.');
    expect(stripOptionPrefix('P.M.')).toBe('P.M.');
    expect(stripOptionPrefix('A.M. 8:00')).toBe('A.M. 8:00');
    expect(stripOptionPrefix('B.C. 221年')).toBe('B.C. 221年');
    expect(stripOptionPrefix('A.I. 技术')).toBe('A.I. 技术');
    expect(stripOptionPrefix('U.S.A.')).toBe('U.S.A.');
    expect(stripOptionPrefix('e.g. apple')).toBe('e.g. apple');
    expect(stripOptionPrefix('A.M')).toBe('A.M');
    expect(stripOptionPrefix('B.C')).toBe('B.C');
  });

  it('strips only the outer option prefix when option content starts with an abbreviation', () => {
    expect(stripOptionPrefix('A. A.M.')).toBe('A.M.');
    expect(stripOptionPrefix('B. B.C. 221')).toBe('B.C. 221');
    expect(stripOptionPrefix('C. A.D. 100')).toBe('A.D. 100');
    expect(stripOptionPrefix('(A) A.M.')).toBe('A.M.');
  });

  it('does not strip English articles, geographic/name initials, or bare prefixes', () => {
    expect(stripOptionPrefix('A book')).toBe('A book');
    expect(stripOptionPrefix('A red apple')).toBe('A red apple');
    expect(stripOptionPrefix('N. America')).toBe('N. America');
    expect(stripOptionPrefix('S. Pole')).toBe('S. Pole');
    expect(stripOptionPrefix('J. K. Rowling')).toBe('J. K. Rowling');
    expect(stripOptionPrefix('A.')).toBe('A.');
    expect(stripOptionPrefix('B.   ')).toBe('B.');
    expect(stripOptionPrefix('(A)')).toBe('(A)');
    expect(stripOptionPrefix('8:32')).toBe('8:32');
    expect(stripOptionPrefix('')).toBe('');
  });

  it('prevents duplicated option letters in buildSpeechText', () => {
    const q: QuestionItem = {
      id: 'q-time',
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
      stem: '现在是几时几分？',
      options: ['A. 8:32', 'B. 8:42', 'C. A.M.', 'D. B.C.'],
      answer: 'A. 8:32',
      explanation: {
        keyPointHint: '考点',
        stepByStep: '解析',
        dailyExample: '例子',
      },
      knowledgeTag: 'MA-UNIT-TIME',
    };

    const speech = buildSpeechText(q);
    expect(speech).toContain('A. 8:32');
    expect(speech).not.toContain('A. A. 8:32');
    expect(speech).toContain('B. 8:42');
    expect(speech).not.toContain('B. B. 8:42');
    expect(speech).toContain('C. A.M.');
    expect(speech).toContain('D. B.C.');
  });
});
