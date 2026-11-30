import { hydrateQuestionPack } from '../../data/packs';
import type { ModularQuestionPack, QuestionItem } from '../../types/study';
import type { SmartParseDefaults, SmartParseResult } from './shared';
import { normalizeRawRecord } from './shared';
import { tryExtractJson } from './jsonExtract';
import { looksLikeCsv, parseCsvLine } from './csv';
import { parseMarkdownQuestions } from './markdown';

export function parseSmartQuestions(
  rawText: string,
  defaults: SmartParseDefaults
): SmartParseResult {
  const cleaned = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    return { items: [], warnings: [], detectedFormat: 'empty' };
  }

  // 1. Try Tolerant JSON (including fenced blocks and AI prose wrappers)
  const parsedJson = tryExtractJson(cleaned);
  if (parsedJson !== null) {
    // Direct ModularQuestionPack support
    if (
      typeof parsedJson === 'object' &&
      !Array.isArray(parsedJson) &&
      'units' in parsedJson &&
      typeof (parsedJson as { units?: unknown }).units === 'object'
    ) {
      const hydrated = hydrateQuestionPack(
        parsedJson as ModularQuestionPack,
        true
      );
      if (hydrated.length > 0) {
        return {
          items: hydrated,
          warnings: [],
          detectedFormat: 'json-pack',
        };
      }
    }

    const list = Array.isArray(parsedJson)
      ? parsedJson
      : typeof parsedJson === 'object' &&
          parsedJson !== null &&
          Array.isArray((parsedJson as { questions?: unknown }).questions)
        ? (parsedJson as { questions: unknown[] }).questions
        : typeof parsedJson === 'object' &&
            parsedJson !== null &&
            Array.isArray((parsedJson as { items?: unknown }).items)
          ? (parsedJson as { items: unknown[] }).items
          : [parsedJson];

    const items: QuestionItem[] = [];
    const warnings: string[] = [];

    list.forEach((entry, idx) => {
      if (!entry || typeof entry !== 'object') {
        warnings.push(`第 ${idx + 1} 项不是有效的题目对象，已跳过`);
        return;
      }
      const res = normalizeRawRecord(
        entry as Record<string, unknown>,
        `第 ${idx + 1} 题`,
        defaults,
        idx
      );
      if (res.item) items.push(res.item);
      if (res.warning) warnings.push(res.warning);
    });

    return {
      items,
      warnings,
      detectedFormat: 'json',
    };
  }

  // 2. Try CSV
  if (looksLikeCsv(cleaned)) {
    const lines = cleaned
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const headers = parseCsvLine(lines[0]);
    const items: QuestionItem[] = [];
    const warnings: string[] = [];

    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      const rowObj: Record<string, unknown> = {};
      headers.forEach((h, colIdx) => {
        rowObj[h] = cols[colIdx] ?? '';
      });
      const res = normalizeRawRecord(rowObj, `第 ${i + 1} 行`, defaults, i);
      if (res.item) items.push(res.item);
      if (res.warning) warnings.push(res.warning);
    }

    return {
      items,
      warnings,
      detectedFormat: 'csv',
    };
  }

  // 3. Natural Markdown / Plain Text
  return parseMarkdownQuestions(cleaned, defaults);
}

