import { describe, expect, it } from 'vitest';
import { isBooleanQuestionType, stripOptionPrefix } from './questionOptions';

describe('stripOptionPrefix', () => {
  it('strips standard A-F choice prefixes with ASCII dot + space or Chinese punctuation', () => {
    expect(stripOptionPrefix('A. 苹果')).toBe('苹果');
    expect(stripOptionPrefix('B．香蕉')).toBe('香蕉');
    expect(stripOptionPrefix('C、橘子')).toBe('橘子');
    expect(stripOptionPrefix('D、 西瓜')).toBe('西瓜');
    expect(stripOptionPrefix('  F.   Extra option  ')).toBe('Extra option');
  });

  it('strips choice labels regardless of option order instead of relying on index badge', () => {
    const shuffled = ['C. 第三项', 'A. 第一项', 'D. 第四项', 'B. 第二项'];
    expect(shuffled.map((opt) => stripOptionPrefix(opt))).toEqual([
      '第三项',
      '第一项',
      '第四项',
      '第二项',
    ]);
  });

  it('preserves English abbreviations and initials without mangling them', () => {
    expect(stripOptionPrefix('A.M.')).toBe('A.M.');
    expect(stripOptionPrefix('A.M. 8:30')).toBe('A.M. 8:30');
    expect(stripOptionPrefix('B.C.')).toBe('B.C.');
    expect(stripOptionPrefix('B.C. 221')).toBe('B.C. 221');
    expect(stripOptionPrefix('J. K. Rowling')).toBe('J. K. Rowling');
  });

  it('strips only the choice prefix when an option starts with a label before an abbreviation', () => {
    expect(stripOptionPrefix('A. A.M.')).toBe('A.M.');
    expect(stripOptionPrefix('B. B.C. 221年')).toBe('B.C. 221年');
  });

  it('does not strip bare labels into an empty string', () => {
    expect(stripOptionPrefix('A.')).toBe('A.');
    expect(stripOptionPrefix('A．')).toBe('A．');
  });
});

describe('isBooleanQuestionType', () => {
  it('matches both boolean and legacy judge types', () => {
    expect(isBooleanQuestionType('boolean')).toBe(true);
    expect(isBooleanQuestionType('judge')).toBe(true);
    expect(isBooleanQuestionType('single')).toBe(false);
    expect(isBooleanQuestionType('fill')).toBe(false);
    expect(isBooleanQuestionType('listening')).toBe(false);
    expect(isBooleanQuestionType('speaking')).toBe(false);
  });
});
