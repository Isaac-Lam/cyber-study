import { buildChinaTextbookUrl, getUnitById } from './curriculumData';
import { BUILTIN_MODULAR_PACKS, hydrateQuestionPack } from './packs';
import {
  getDefaultKnowledgeTagForSubject,
  getKnowledgeTagMeta,
} from './taxonomy';
import type {
  DifficultyLevel,
  QuestionItem,
  QuizConfig,
  StructuredExplanation,
  SubjectId,
} from '../types/study';

// 从 18 个模块化 JSON 题库包挂载全部内置题库（总计 2,088 题）
export const BUILTIN_QUESTION_BANK: readonly QuestionItem[] =
  BUILTIN_MODULAR_PACKS.flatMap((pack) => hydrateQuestionPack(pack, false));

export const QUESTION_BANK = BUILTIN_QUESTION_BANK;

const BUILTIN_COUNT_BY_UNIT: ReadonlyMap<string, number> = (() => {
  const counts = new Map<string, number>();
  for (const q of BUILTIN_QUESTION_BANK) {
    counts.set(q.unitId, (counts.get(q.unitId) ?? 0) + 1);
  }
  return counts;
})();

const BUILTIN_COUNT_BY_SUBJECT: ReadonlyMap<SubjectId, number> = (() => {
  const counts = new Map<SubjectId, number>();
  for (const q of BUILTIN_QUESTION_BANK) {
    counts.set(q.subject, (counts.get(q.subject) ?? 0) + 1);
  }
  return counts;
})();

export function normalizeExplanation(
  raw: StructuredExplanation | string | undefined,
  knowledgeTag: string
): StructuredExplanation {
  const tagMeta = getKnowledgeTagMeta(knowledgeTag);
  if (raw && typeof raw === 'object' && 'keyPointHint' in raw) {
    return {
      keyPointHint:
        raw.keyPointHint?.trim() ||
        `本题重点考查【${tagMeta?.label ?? knowledgeTag}】。${tagMeta?.tip ?? ''}`,
      stepByStep: raw.stepByStep?.trim() || '结合课本对应章节例题一步步推导即可得出答案！',
      dailyExample:
        raw.dailyExample?.trim() ||
        '试着把今天学到的知识讲给爸爸妈妈听，或在生活中找找同类场景，记得更牢哦！',
    };
  }

  const text = typeof raw === 'string' ? raw.trim() : '';
  return {
    keyPointHint: `本题重点考查【${tagMeta?.label ?? knowledgeTag}】。${tagMeta?.tip ?? ''}`,
    stepByStep: text || '对照同步教材对应页码的例题思路，一步步分析即可轻松解题！',
    dailyExample:
      '把这道题的小窍门用到日常作业和生活场景里，下次遇到同类题就能一眼秒杀啦！',
  };
}

function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function generateQuizQuestions(
  config: QuizConfig,
  customQuestions: readonly QuestionItem[] = []
): readonly QuestionItem[] {
  const combinedPool = [...customQuestions, ...BUILTIN_QUESTION_BANK];
  const selectedUnitSet = new Set(config.unitIds);

  const tier1 = combinedPool.filter(
    (q) =>
      q.grade === config.grade &&
      q.semester === config.semester &&
      q.subject === config.subject &&
      selectedUnitSet.has(q.unitId) &&
      q.difficulty === config.difficulty
  );

  const tier2 = combinedPool.filter(
    (q) =>
      q.grade === config.grade &&
      q.semester === config.semester &&
      q.subject === config.subject &&
      selectedUnitSet.has(q.unitId) &&
      q.difficulty !== config.difficulty
  );

  const tier3 = combinedPool.filter(
    (q) =>
      q.grade === config.grade &&
      q.subject === config.subject &&
      !(q.semester === config.semester && selectedUnitSet.has(q.unitId))
  );

  const picked: QuestionItem[] = [];
  const seenStem = new Set<string>();

  const pushUnique = (list: readonly QuestionItem[]) => {
    const customPart = list.filter((q) => q.isCustom);
    const builtinPart = shuffleArray(list.filter((q) => !q.isCustom));
    for (const item of [...customPart, ...builtinPart]) {
      if (picked.length >= config.count) break;
      const dedupeKey = `${item.subject}-${item.stem}`;
      if (!seenStem.has(dedupeKey)) {
        seenStem.add(dedupeKey);
        picked.push(item);
      }
    }
  };

  pushUnique(tier1);
  pushUnique(tier2);
  pushUnique(tier3);

  if (picked.length < config.count) {
    const seenIds = new Set(picked.map((q) => q.id));
    for (const item of [...tier1, ...tier2, ...tier3]) {
      if (picked.length >= config.count) break;
      if (!seenIds.has(item.id)) {
        seenIds.add(item.id);
        picked.push(item);
      }
    }
  }

  return picked.slice(0, config.count);
}

export function normalizeAnswer(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/。/g, '')
    .toLowerCase();
}

export function checkQuestionAnswer(
  question: QuestionItem,
  userAnswer: string | undefined
): boolean {
  if (!userAnswer || !userAnswer.trim()) return false;
  const normUser = normalizeAnswer(userAnswer);
  if (normUser === normalizeAnswer(question.answer)) return true;
  if (question.acceptedAnswers) {
    return question.acceptedAnswers.some((ans) => normalizeAnswer(ans) === normUser);
  }
  return false;
}

export function getQuestionCountByUnit(
  unitId: string,
  customQuestions: readonly QuestionItem[] = []
): { readonly total: number; readonly custom: number } {
  const builtin = BUILTIN_COUNT_BY_UNIT.get(unitId) ?? 0;
  const custom = customQuestions.filter((q) => q.unitId === unitId).length;
  return { total: builtin + custom, custom };
}

export function getSubjectBankCount(
  subject: SubjectId,
  customQuestions: readonly QuestionItem[] = []
): number {
  return (
    (BUILTIN_COUNT_BY_SUBJECT.get(subject) ?? 0) +
    customQuestions.filter((q) => q.subject === subject).length
  );
}

export function createCustomQuestionItem(input: {
  readonly unitId: string;
  readonly difficulty: DifficultyLevel;
  readonly type: QuestionItem['type'];
  readonly stem: string;
  readonly options?: readonly string[];
  readonly answer: string;
  readonly explanation: StructuredExplanation | string;
  readonly knowledgeTag?: string;
  readonly textbookPdfPath?: string;
}): QuestionItem | null {
  const unit = getUnitById(input.unitId);
  if (!unit) return null;

  const cleanedStem = input.stem.trim();
  const cleanedAnswer = input.answer.trim();
  if (!cleanedStem || !cleanedAnswer) return null;

  const finalOptions =
    input.type === 'boolean'
      ? ['正确', '错误']
      : input.type === 'single'
        ? (input.options ?? []).map((o) => o.trim()).filter(Boolean)
        : undefined;

  if (input.type === 'single' && (!finalOptions || finalOptions.length < 2)) {
    return null;
  }

  const knowledgeTag =
    input.knowledgeTag?.trim() || getDefaultKnowledgeTagForSubject(unit.subject);
  const pdfPath = input.textbookPdfPath?.trim() || unit.textbookPdfPath;

  return {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    grade: unit.grade,
    semester: unit.semester,
    subject: unit.subject,
    unitId: unit.id,
    unitTitle: unit.title,
    editionName: unit.editionName,
    volumeLabel: unit.volumeLabel,
    pageRange: unit.pageRange,
    textbookPdfPath: pdfPath,
    chinaTextbookPath: pdfPath,
    chinaTextbookUrl: buildChinaTextbookUrl(pdfPath),
    difficulty: input.difficulty,
    type: input.type,
    stem: cleanedStem,
    options: finalOptions,
    answer: cleanedAnswer,
    explanation: normalizeExplanation(input.explanation, knowledgeTag),
    knowledgeTag,
    isCustom: true,
  };
}
