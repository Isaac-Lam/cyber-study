import type { DetectedImportFormat } from '../../utils/smartQuestionParser';
import type { QuestionType } from '../../types/study';

export const TYPE_LABELS: Readonly<Record<QuestionType, string>> = {
  single: '单选',
  boolean: '判断',
  fill: '填空',
  listening: '听力题',
  speaking: '跟读题',
};

export const FORMAT_LABELS: Readonly<Record<DetectedImportFormat, string>> = {
  empty: '待输入',
  markdown: '自然文本 / Markdown 题单',
  json: '容错 JSON 题目列表',
  'json-pack': '模块化 JSON 题库包',
  csv: 'CSV 表格',
};

export const EMPTY_OPTION_RE = /^[A-D][.、]?\s*$/;
