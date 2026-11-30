import type { QuestionItem } from '../../types/study';
import type { SmartParseDefaults, SmartParseResult } from './shared';
import { normalizeRawRecord } from './shared';

function splitInlineOptions(line: string): string[] | null {
  const matches = [...line.matchAll(/(?:^|\s{2,}|\t)([A-Fa-f][.、)）]\s*)/g)];
  if (matches.length < 2) return null;
  const parts: string[] = [];
  for (let i = 0; i < matches.length; i++) {
    const start = (matches[i].index ?? 0) + (matches[i][0].length - matches[i][1].length);
    const end =
      i + 1 < matches.length
        ? (matches[i + 1].index ?? line.length)
        : line.length;
    const chunk = line.slice(start, end).trim();
    if (chunk) parts.push(chunk);
  }
  return parts.length >= 2 ? parts : null;
}

const QUESTION_START_RE =
  /^(?:#{1,4}\s*)?(?:\*\*)?(?:第\s*\d+\s*题|Q\s*\d+\s*[.、:：)]|\(\d+\)|（\d+）|\d+\s*[.、)）])(?:\*\*)?\s*/i;

const OPTION_LINE_RE = /^(?:[-*]\s*)?(?:\*\*)?([A-Fa-f])\s*[.、)）:：]\s*(?:\*\*)?(.*)$/;

const TAGGED_FIELD_RE =
  /^(?:[-*•]\s*)?(?:\*\*)?(?:【([^】]+)】|\[([^\]]+)\]|(答案|正确答案|标准答案|参考答案|Answer|可接受答案|等价答案|解析|答案解析|一步步讲明白|Explanation|考点|考点提示|知识点|生活例子|生活小例子|生活应用|听力原文|听力文本|朗读文本|Listening|Audio\s*Script|跟读句子|跟读文本|朗读句子|Speaking|音标|Phonetic|配图|配图说明|图片|图片说明|图注|音频|音频链接|题型|难度|年级|学期|学科))\s*(?:\*\*)?\s*[:：]?\s*(.*)$/i;

function parseMarkdownQuestionBlock(
  blockText: string
): Record<string, unknown> | null {
  const lines = blockText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !/^[-=_*]{3,}$/.test(l));

  if (lines.length === 0) return null;

  const raw: Record<string, unknown> = {};
  const stemLines: string[] = [];
  const options: string[] = [];
  let activeMultiLineKey: string | null = null;

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];

    // First line: strip numbering prefix and optional leading 【题型】 badge
    if (i === 0) {
      line = line.replace(QUESTION_START_RE, '').trim();
      const leadingTypeMatch = line.match(
        /^(?:\*\*)?[【\[（(]\s*(单选题?|判断题?|填空题?|听力题?|跟读题?|口语题?|看图题?)\s*[】\]）)](?:\*\*)?\s*(.*)$/
      );
      if (leadingTypeMatch) {
        const badge = leadingTypeMatch[1];
        if (!badge.includes('看图')) {
          raw.type = badge;
        }
        line = leadingTypeMatch[2].trim();
      }
      if (line) {
        stemLines.push(line.replace(/^\*\*|\*\*$/g, '').trim());
      }
      continue;
    }

    // Check tagged field line (【听力原文】..., 答案：..., 解析：..., etc.)
    const tagMatch = line.match(TAGGED_FIELD_RE);
    if (tagMatch) {
      const label = (tagMatch[1] ?? tagMatch[2] ?? tagMatch[3] ?? '').trim();
      const value = (tagMatch[4] ?? '').replace(/^\*\*|\*\*$/g, '').trim();
      const labelLower = label.toLowerCase();

      if (
        ['答案', '正确答案', '标准答案', '参考答案', 'answer'].includes(labelLower)
      ) {
        raw.answer = value;
        activeMultiLineKey = 'answer';
        continue;
      }
      if (['可接受答案', '等价答案'].includes(labelLower)) {
        raw.acceptedAnswers = value;
        activeMultiLineKey = null;
        continue;
      }
      if (
        ['解析', '答案解析', '一步步讲明白', 'explanation'].includes(labelLower)
      ) {
        raw.stepByStep = value;
        activeMultiLineKey = 'stepByStep';
        continue;
      }
      if (['考点', '考点提示'].includes(labelLower)) {
        raw.keyPointHint = value;
        activeMultiLineKey = 'keyPointHint';
        continue;
      }
      if (['知识点', '知识点标签'].includes(labelLower)) {
        raw.knowledgeTag = value;
        activeMultiLineKey = null;
        continue;
      }
      if (['生活例子', '生活小例子', '生活应用'].includes(labelLower)) {
        raw.dailyExample = value;
        activeMultiLineKey = 'dailyExample';
        continue;
      }
      if (
        ['听力原文', '听力文本', '朗读文本', 'listening', 'audio script'].includes(
          labelLower
        )
      ) {
        raw.listeningText = value;
        activeMultiLineKey = 'listeningText';
        continue;
      }
      if (
        ['跟读句子', '跟读文本', '朗读句子', 'speaking'].includes(labelLower)
      ) {
        raw.speakingTarget = value;
        activeMultiLineKey = 'speakingTarget';
        continue;
      }
      if (['音标', '发音提示', 'phonetic'].includes(labelLower)) {
        raw.speakingPhonetic = value;
        activeMultiLineKey = null;
        continue;
      }
      if (['配图', '示意图', 'svgpreset'].includes(labelLower)) {
        raw.svgPreset = value;
        activeMultiLineKey = null;
        continue;
      }
      if (['图片', '图片链接', '配图链接'].includes(labelLower)) {
        raw.imageUrl = value;
        activeMultiLineKey = null;
        continue;
      }
      if (['配图说明', '图片说明', '图注'].includes(labelLower)) {
        raw.imageCaption = value;
        activeMultiLineKey = null;
        continue;
      }
      if (['音频', '音频链接'].includes(labelLower)) {
        raw.audioUrl = value;
        activeMultiLineKey = null;
        continue;
      }
      if (['题型'].includes(labelLower)) {
        raw.type = value;
        activeMultiLineKey = null;
        continue;
      }
      if (['难度'].includes(labelLower)) {
        raw.difficulty = value;
        activeMultiLineKey = null;
        continue;
      }
      if (['年级'].includes(labelLower)) {
        raw.grade = value;
        activeMultiLineKey = null;
        continue;
      }
      if (['学期'].includes(labelLower)) {
        raw.semester = value;
        activeMultiLineKey = null;
        continue;
      }
      if (['学科', '科目'].includes(labelLower)) {
        raw.subject = value;
        activeMultiLineKey = null;
        continue;
      }
    }

    // Check inline multiple options on one line ("A. xxx   B. yyy   C. zzz")
    const inlineOpts = splitInlineOptions(line);
    if (inlineOpts) {
      options.push(...inlineOpts);
      activeMultiLineKey = null;
      continue;
    }

    // Check single option line ("A. xxx")
    const optMatch = line.match(OPTION_LINE_RE);
    if (optMatch) {
      const letter = optMatch[1].toUpperCase();
      const body = optMatch[2].replace(/\*\*$/g, '').trim();
      if (body) {
        options.push(`${letter}. ${body}`);
      }
      activeMultiLineKey = null;
      continue;
    }

    // Continuation line
    if (activeMultiLineKey && typeof raw[activeMultiLineKey] === 'string') {
      raw[activeMultiLineKey] = `${raw[activeMultiLineKey]}\n${line}`;
    } else if (options.length === 0 && !raw.answer) {
      stemLines.push(line);
    }
  }

  const stem = stemLines.join('\n').trim();
  if (!stem && !raw.speakingTarget && !raw.listeningText) return null;

  raw.stem = stem;
  if (options.length > 0) {
    raw.options = options;
  }

  return raw;
}

export function parseMarkdownQuestions(
  rawText: string,
  defaults: SmartParseDefaults
): SmartParseResult {
  const lines = rawText.split(/\r?\n/);
  const blocks: string[] = [];
  let current: string[] = [];
  let started = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (QUESTION_START_RE.test(trimmed)) {
      if (current.length > 0) {
        blocks.push(current.join('\n'));
      }
      current = [line];
      started = true;
    } else if (started) {
      current.push(line);
    }
  }
  if (current.length > 0) {
    blocks.push(current.join('\n'));
  }

  // Fallback: if user pasted a single unnumbered question with 答案：
  if (blocks.length === 0 && rawText.trim().length > 0) {
    blocks.push(rawText.trim());
  }

  const items: QuestionItem[] = [];
  const warnings: string[] = [];

  blocks.forEach((block, idx) => {
    const rawObj = parseMarkdownQuestionBlock(block);
    if (!rawObj) {
      warnings.push(`第 ${idx + 1} 段未能识别出题目结构，已跳过`);
      return;
    }
    const res = normalizeRawRecord(rawObj, `第 ${idx + 1} 题`, defaults, idx);
    if (res.item) items.push(res.item);
    if (res.warning) warnings.push(res.warning);
  });

  if (items.length === 0 && warnings.length === 0) {
    warnings.push('未能从粘贴文本中识别出有效题目，请确认包含题干与「答案：」字段');
  }

  return {
    items,
    warnings,
    detectedFormat: 'markdown',
  };
}

