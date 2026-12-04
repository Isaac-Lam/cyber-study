import { describe, expect, it } from 'vitest';
// @ts-expect-error scripts/check-data.mjs is plain ESM without declaration files
import { isOpenEndedFillPrompt, stripChoicePrefix, validateQuestionTypeFields } from '../../scripts/check-data.mjs';

function collectErrors(question: Record<string, unknown>): string[] {
  const errors: string[] = [];
  validateQuestionTypeFields(question, {
    loc: 'test-pack:u1[0] (q1)',
    pushError: (msg: string) => errors.push(msg),
  });
  return errors;
}

describe('check-data helpers', () => {
  describe('stripChoicePrefix', () => {
    it('strips A-D choice labels and preserves English abbreviations', () => {
      expect(stripChoicePrefix('A. Yes')).toBe('Yes');
      expect(stripChoicePrefix('B．苹果')).toBe('苹果');
      expect(stripChoicePrefix('C、 香蕉')).toBe('香蕉');
      expect(stripChoicePrefix('A.M.')).toBe('A.M.');
      expect(stripChoicePrefix('B.C. 221')).toBe('B.C. 221');
    });
  });

  describe('listening option deduplication', () => {
    it('rejects duplicate listening options that differ only by choice prefix', () => {
      const errors = collectErrors({
        type: 'listening',
        listeningText: 'Hello, nice to meet you.',
        options: ['A. Nice to meet you.', 'B. Nice to meet you.', 'C. Goodbye!', 'D. Good night!'],
        answer: 'A. Nice to meet you.',
      });
      expect(errors.some((e) => e.includes('duplicate listening options'))).toBe(true);
    });

    it('rejects duplicate listening options with Chinese punctuation prefixes', () => {
      const errors = collectErrors({
        type: 'listening',
        audioUrl: '/audio/q1.mp3',
        options: ['A．早上好', 'B、早上好', 'C. 晚上好', 'D. 再见'],
        answer: 'A．早上好',
      });
      expect(errors.some((e) => e.includes('duplicate listening options'))).toBe(true);
    });

    it('accepts distinct listening options including English abbreviations', () => {
      const errors = collectErrors({
        type: 'listening',
        listeningText: 'Class starts at 8 A.M.',
        options: ['A.M.', 'P.M.', 'B.C.', 'A.D.'],
        answer: 'A.M.',
      });
      expect(errors).toEqual([]);
    });

    it('accepts prefixed listening options wrapping distinct abbreviations', () => {
      const errors = collectErrors({
        type: 'listening',
        listeningText: 'Class starts at 8 A.M.',
        options: ['A. A.M.', 'B. P.M.', 'C. B.C.', 'D. A.D.'],
        answer: 'A. A.M.',
      });
      expect(errors).toEqual([]);
    });
  });

  describe('judge and open-ended fill rules', () => {
    it('validates judge type identically to boolean type', () => {
      expect(
        collectErrors({
          type: 'judge',
          options: ['正确', '错误'],
          answer: '正确',
        })
      ).toEqual([]);

      const badErrors = collectErrors({
        type: 'judge',
        options: ['是', '否'],
        answer: '是',
      });
      expect(badErrors.some((e) => e.includes('unexpected boolean/judge answer'))).toBe(true);
    });

    it('rejects open-ended writing prompts in fill questions and avoids false positives', () => {
      expect(isOpenEndedFillPrompt('请以“教室”为情境，用“新鲜”写一个完整的句子。')).toBe(true);
      expect(isOpenEndedFillPrompt('联系经历，写一句表达体会的话。')).toBe(true);
      expect(isOpenEndedFillPrompt('结合课文写一段话，谈谈你的感受。')).toBe(true);
      expect(isOpenEndedFillPrompt('根据意思写词语：用自己的话把内容说清楚。')).toBe(false);

      const errors = collectErrors({
        type: 'fill',
        stem: '结合课文，写一段话。',
        answer: '示范答案',
      });
      expect(errors.some((e) => e.includes('open-ended writing prompt'))).toBe(true);
    });
  });
});
