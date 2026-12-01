import { uploadMediaApi } from '../api/client';
import {
  buildFreePepReaderUrl,
  getUnitById,
  getUnitsForSelection,
} from '../data/curriculumData';
import { SVG_PRESET_CATALOG } from '../data/aiPromptTemplates';
import { hydrateQuestionPack } from '../data/packs';
import { normalizeExplanation } from '../data/questionBank';
import {
  ALL_KNOWLEDGE_TAGS,
  getDefaultKnowledgeTagForSubject,
  getKnowledgeTagMeta,
} from '../data/taxonomy';
import type {
  DifficultyLevel,
  GradeNumber,
  ModularQuestionPack,
  QuestionItem,
  QuestionType,
  Semester,
  StructuredExplanation,
  SubjectId,
} from '../types/study';

export type DetectedImportFormat =
  | 'json-pack'
  | 'json'
  | 'csv'
  | 'markdown'
  | 'empty';

export interface SmartParseDefaults {
  readonly grade: GradeNumber;
  readonly semester: Semester;
  readonly subject: SubjectId;
}

export interface SmartParseResult {
  readonly items: readonly QuestionItem[];
  readonly warnings: readonly string[];
  readonly detectedFormat: DetectedImportFormat;
}

const VALID_SVG_PRESET_IDS = new Set<string>(
  SVG_PRESET_CATALOG.map((p) => p.id)
);

function parseGrade(val: unknown, fallback: GradeNumber): GradeNumber {
  const str = String(val ?? '').trim();
  if (!str) return fallback;
  if (str.includes('初一') || str.includes('七')) return 7;
  if (str.includes('初二') || str.includes('八')) return 8;
  if (str.includes('初三') || str.includes('九')) return 9;
  const num = Number(str.replace(/[^\d]/g, ''));
  if (num >= 1 && num <= 9) return num as GradeNumber;
  if (str.includes('一')) return 1;
  if (str.includes('二')) return 2;
  if (str.includes('三')) return 3;
  if (str.includes('四')) return 4;
  if (str.includes('五')) return 5;
  if (str.includes('六')) return 6;
  return fallback;
}

function parseSemester(val: unknown, fallback: Semester): Semester {
  const str = String(val ?? '').trim().toLowerCase();
  if (str === 'lower' || str.includes('下') || str.includes('春')) return 'lower';
  if (str === 'upper' || str.includes('上') || str.includes('秋')) return 'upper';
  return fallback;
}

function parseSubject(val: unknown, fallback: SubjectId): SubjectId {
  const str = String(val ?? '').trim().toLowerCase();
  if (!str) return fallback;
  if (str === 'chinese' || str.includes('语')) return 'chinese';
  if (str === 'math' || str.includes('数')) return 'math';
  if (str === 'english' || str.includes('英')) return 'english';
  if (
    str === 'morality' ||
    str === 'ethics' ||
    str === 'politics' ||
    str.includes('道法') ||
    str.includes('道德') ||
    str.includes('法治') ||
    str.includes('思政') ||
    str.includes('政治')
  ) {
    return 'morality';
  }
  if (str === 'science' || str.includes('科学')) return 'science';
  if (str === 'history' || str.includes('历史')) return 'history';
  if (str === 'geography' || str === 'geo' || str.includes('地理')) return 'geography';
  if (str === 'biology' || str === 'bio' || str.includes('生物')) return 'biology';
  if (str === 'physics' || str === 'phy' || str.includes('物理')) return 'physics';
  if (str === 'chemistry' || str === 'chem' || str.includes('化学')) return 'chemistry';
  return fallback;
}

function parseDifficulty(val: unknown): DifficultyLevel {
  const str = String(val ?? '').trim().toLowerCase();
  if (str === 'basic' || str.includes('基础') || str.includes('简单')) return 'basic';
  if (
    str === 'advanced' ||
    str.includes('培优') ||
    str.includes('拓展') ||
    str.includes('拔高') ||
    str.includes('难')
  ) {
    return 'advanced';
  }
  return 'standard';
}

function parseExplicitType(val: unknown): QuestionType | null {
  const str = String(val ?? '').trim().toLowerCase();
  if (!str) return null;
  if (str === 'listening' || str.includes('听力')) return 'listening';
  if (
    str === 'speaking' ||
    str.includes('跟读') ||
    str.includes('口语') ||
    str.includes('朗读')
  ) {
    return 'speaking';
  }
  if (
    str === 'boolean' ||
    str.includes('判断') ||
    str === 'tf' ||
    str === 'true/false'
  ) {
    return 'boolean';
  }
  if (str === 'fill' || str.includes('填空') || str.includes('blank')) {
    return 'fill';
  }
  if (
    str === 'single' ||
    str.includes('单选') ||
    str.includes('选择') ||
    str.includes('choice')
  ) {
    return 'single';
  }
  return null;
}

function normalizeBooleanAnswer(raw: string): string | null {
  const s = raw.trim().toLowerCase();
  if (['正确', '对', '是', 'true', 't', 'yes', '√', '✓', 'right'].includes(s)) {
    return '正确';
  }
  if (['错误', '错', '否', 'false', 'f', 'no', '×', '✗', 'wrong'].includes(s)) {
    return '错误';
  }
  return null;
}

function resolveUnitId(
  rawUnitId: unknown,
  rawUnitNum: unknown,
  grade: GradeNumber,
  semester: Semester,
  subject: SubjectId
): string {
  const unitIdStr = String(rawUnitId ?? '').trim();
  if (unitIdStr && getUnitById(unitIdStr)) {
    return unitIdStr;
  }
  const units = getUnitsForSelection(grade, semester, subject);
  const unitNum = Number(String(rawUnitNum ?? '').replace(/[^\d]/g, ''));
  if (unitNum >= 1 && unitNum <= units.length) {
    return units[unitNum - 1].id;
  }
  if (unitIdStr) {
    const matched = units.find((u) => u.title.includes(unitIdStr));
    if (matched) return matched.id;
  }
  return units[0]?.id ?? 'g3-upper-math-u1';
}

function resolveKnowledgeTag(rawTag: string, subject: SubjectId): string {
  const trimmed = rawTag.trim();
  if (!trimmed) return getDefaultKnowledgeTagForSubject(subject);
  if (getKnowledgeTagMeta(trimmed)) return trimmed;
  const lower = trimmed.toLowerCase();
  const byLabel = ALL_KNOWLEDGE_TAGS.find(
    (t) =>
      t.subject === subject &&
      (t.label.toLowerCase().includes(lower) ||
        lower.includes(t.label.toLowerCase()) ||
        t.domain.toLowerCase().includes(lower))
  );
  return byLabel?.code ?? getDefaultKnowledgeTagForSubject(subject);
}

function parseOptionsField(rawOptions: unknown): string[] | undefined {
  if (Array.isArray(rawOptions)) {
    const list = rawOptions.map((o) => String(o).trim()).filter(Boolean);
    return list.length > 0 ? list : undefined;
  }
  if (rawOptions && typeof rawOptions === 'object') {
    const entries = Object.entries(rawOptions as Record<string, unknown>)
      .map(([k, v]) => {
        const val = String(v ?? '').trim();
        if (!val) return '';
        return /^[A-Fa-f][.、)）\s]/.test(val) ? val : `${k.toUpperCase()}. ${val}`;
      })
      .filter(Boolean);
    return entries.length > 0 ? entries : undefined;
  }
  if (typeof rawOptions === 'string' && rawOptions.trim()) {
    const list = rawOptions
      .split(/[|｜;；\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    return list.length > 0 ? list : undefined;
  }
  return undefined;
}

function matchAnswerToOption(
  rawAnswer: string,
  options?: readonly string[]
): string {
  const trimmed = rawAnswer.trim();
  if (!options || options.length === 0 || !trimmed) return trimmed;

  // Exact case-insensitive match
  const exact = options.find(
    (opt) => opt.trim().toLowerCase() === trimmed.toLowerCase()
  );
  if (exact) return exact;

  // Single letter answer like "A", "B.", "(C)", "选B"
  const letterMatch = trimmed.match(/^(?:选|答案[:：]?\s*)?\(?([A-Fa-f])\)?[.、)）]?$/);
  if (letterMatch) {
    const letter = letterMatch[1].toUpperCase();
    const byPrefix = options.find((opt) =>
      new RegExp(`^\\(?${letter}\\)?[.、)）:\\s]`, 'i').test(opt.trim())
    );
    if (byPrefix) return byPrefix;
    const idx = letter.charCodeAt(0) - 65;
    if (idx >= 0 && idx < options.length) return options[idx];
  }

  // Match option text without its "A. " prefix
  const byBody = options.find((opt) => {
    const stripped = opt.replace(/^\(?[A-Fa-f]\)?[.、)）:\s]+/, '').trim();
    return stripped.toLowerCase() === trimmed.toLowerCase();
  });
  if (byBody) return byBody;

  return trimmed;
}

function parseExplanationObject(
  raw: Record<string, unknown>,
  knowledgeTag: string
): StructuredExplanation {
  const expField = raw.explanation;
  if (expField && typeof expField === 'object' && !Array.isArray(expField)) {
    const obj = expField as Record<string, unknown>;
    return normalizeExplanation(
      {
        keyPointHint: String(
          obj.keyPointHint ?? obj['考点提示'] ?? obj['考点'] ?? ''
        ).trim(),
        stepByStep: String(
          obj.stepByStep ?? obj['一步步讲明白'] ?? obj['解析'] ?? ''
        ).trim(),
        dailyExample: String(
          obj.dailyExample ?? obj['生活小例子'] ?? obj['生活例子'] ?? ''
        ).trim(),
      },
      knowledgeTag
    );
  }

  const hint = String(
    raw.keyPointHint ?? raw['考点提示'] ?? raw['考点'] ?? ''
  ).trim();
  const steps = String(
    raw.stepByStep ??
      raw['一步步讲明白'] ??
      raw['解析'] ??
      raw['答案解析'] ??
      raw['讲解'] ??
      (typeof expField === 'string' ? expField : '') ??
      ''
  ).trim();
  const example = String(
    raw.dailyExample ?? raw['生活小例子'] ?? raw['生活例子'] ?? raw['生活应用'] ?? ''
  ).trim();

  if (hint || example) {
    return normalizeExplanation(
      {
        keyPointHint: hint,
        stepByStep: steps,
        dailyExample: example,
      },
      knowledgeTag
    );
  }

  return normalizeExplanation(steps, knowledgeTag);
}

function extractMediaFields(raw: Record<string, unknown>): {
  readonly imageUrl?: string;
  readonly imageCaption?: string;
  readonly svgPreset?: string;
  readonly audioUrl?: string;
  readonly listeningText?: string;
  readonly speakingTarget?: string;
  readonly speakingPhonetic?: string;
} {
  let imageUrl = String(
    raw.imageUrl ?? raw.image_url ?? raw['图片链接'] ?? raw['配图链接'] ?? raw['图片'] ?? ''
  ).trim();
  let svgPreset = String(
    raw.svgPreset ?? raw.svg_preset ?? raw['配图'] ?? raw['示意图'] ?? raw['预设配图'] ?? ''
  ).trim();

  // Smart cross-detection: if user put a URL in 配图 or a preset ID in 图片
  if (svgPreset && /^(https?:\/\/|\/api\/media\/|data:image\/)/i.test(svgPreset)) {
    if (!imageUrl) imageUrl = svgPreset;
    svgPreset = '';
  } else if (imageUrl && VALID_SVG_PRESET_IDS.has(imageUrl)) {
    if (!svgPreset) svgPreset = imageUrl;
    imageUrl = '';
  }

  // Strip accidental backticks or quotes around svgPreset ID
  if (svgPreset) {
    const cleanedPreset = svgPreset.replace(/[`'"\s]/g, '');
    if (VALID_SVG_PRESET_IDS.has(cleanedPreset)) {
      svgPreset = cleanedPreset;
    } else {
      // Try finding a valid preset ID inside a longer string like "math-rect-8x5（长方形）"
      const foundId = SVG_PRESET_CATALOG.find((p) => svgPreset.includes(p.id))?.id;
      svgPreset = foundId ?? '';
    }
  }

  const imageCaption = String(
    raw.imageCaption ?? raw.image_caption ?? raw['配图说明'] ?? raw['图片说明'] ?? raw['图注'] ?? ''
  ).trim();
  const audioUrl = String(
    raw.audioUrl ?? raw.audio_url ?? raw['音频'] ?? raw['音频链接'] ?? ''
  ).trim();
  const listeningText = String(
    raw.listeningText ??
      raw.listening_text ??
      raw['听力原文'] ??
      raw['听力文本'] ??
      raw['朗读文本'] ??
      ''
  ).trim();
  const speakingTarget = String(
    raw.speakingTarget ??
      raw.speaking_target ??
      raw['跟读句子'] ??
      raw['跟读文本'] ??
      raw['朗读句子'] ??
      raw['口语目标'] ??
      ''
  ).trim();
  const speakingPhonetic = String(
    raw.speakingPhonetic ??
      raw.speaking_phonetic ??
      raw['音标'] ??
      raw['发音提示'] ??
      ''
  ).trim();

  return {
    ...(imageUrl ? { imageUrl } : {}),
    ...(imageCaption ? { imageCaption } : {}),
    ...(svgPreset ? { svgPreset } : {}),
    ...(audioUrl ? { audioUrl } : {}),
    ...(listeningText ? { listeningText } : {}),
    ...(speakingTarget ? { speakingTarget } : {}),
    ...(speakingPhonetic ? { speakingPhonetic } : {}),
  };
}

function normalizeRawRecord(
  raw: Record<string, unknown>,
  rowLabel: string,
  defaults: SmartParseDefaults,
  seqIndex: number
): { readonly item?: QuestionItem; readonly warning?: string } {
  const grade = parseGrade(raw.grade ?? raw['年级'], defaults.grade);
  const semester = parseSemester(raw.semester ?? raw['学期'], defaults.semester);
  const media = extractMediaFields(raw);

  // Infer English subject automatically for listening/speaking if not explicitly set
  const explicitSubject = raw.subject ?? raw['学科'] ?? raw['科目'];
  const explicitType = parseExplicitType(raw.type ?? raw['题型'] ?? raw.questionType);
  const inferredSubject: SubjectId =
    explicitSubject !== undefined && String(explicitSubject).trim() !== ''
      ? parseSubject(explicitSubject, defaults.subject)
      : explicitType === 'listening' ||
          explicitType === 'speaking' ||
          media.listeningText ||
          media.speakingTarget
        ? 'english'
        : defaults.subject;

  const unitId = resolveUnitId(
    raw.unitId ?? raw.unit_id ?? raw['单元ID'] ?? raw['单元'],
    raw.unitNumber ?? raw['单元序号'],
    grade,
    semester,
    inferredSubject
  );
  const unit = getUnitById(unitId);
  if (!unit) {
    return { warning: `${rowLabel}：无法匹配有效教材单元` };
  }

  const difficulty = parseDifficulty(raw.difficulty ?? raw['难度']);
  const options = parseOptionsField(raw.options ?? raw['选项'] ?? raw.choices);

  let stem = String(
    raw.stem ?? raw['题干'] ?? raw['题目'] ?? raw['问题'] ?? raw.question ?? raw.title ?? ''
  ).trim();

  let rawAnswer = String(
    raw.answer ??
      raw.correctAnswer ??
      raw['答案'] ??
      raw['标准答案'] ??
      raw['正确答案'] ??
      raw['参考答案'] ??
      ''
  ).trim();

  // Determine final QuestionType
  let type: QuestionType;
  if (explicitType) {
    type = explicitType;
  } else if (media.listeningText || media.audioUrl) {
    type = 'listening';
  } else if (media.speakingTarget) {
    type = 'speaking';
  } else if (options && options.length >= 2) {
    type = 'single';
  } else if (rawAnswer && normalizeBooleanAnswer(rawAnswer)) {
    type = 'boolean';
  } else {
    type = 'fill';
  }

  // Speaking defaults
  let speakingTarget = media.speakingTarget;
  if (type === 'speaking') {
    if (!speakingTarget && rawAnswer) {
      speakingTarget = rawAnswer;
    }
    if (!rawAnswer && speakingTarget) {
      rawAnswer = speakingTarget;
    }
    if (!stem && speakingTarget) {
      stem = '请大声跟读下面的英语句子：';
    }
    if (!speakingTarget) {
      return { warning: `${rowLabel}：跟读题缺少「跟读句子」或答案内容` };
    }
  }

  // Listening defaults
  if (type === 'listening') {
    if (!media.listeningText && !media.audioUrl) {
      return { warning: `${rowLabel}：听力题缺少「听力原文」或音频链接` };
    }
    if (!stem) {
      stem = 'Listen carefully and choose the best answer.';
    }
  }

  if (!stem) {
    return { warning: `${rowLabel}：缺少题干内容，已跳过` };
  }

  // Normalize options & answer by type
  let finalOptions: readonly string[] | undefined = options;
  let finalAnswer = rawAnswer;

  if (type === 'boolean') {
    finalOptions = ['正确', '错误'];
    const normBool = normalizeBooleanAnswer(rawAnswer);
    finalAnswer = normBool ?? rawAnswer;
  } else if (type === 'single') {
    if (!finalOptions || finalOptions.length < 2) {
      return { warning: `${rowLabel}：单选题至少需要 2 个选项，已跳过` };
    }
    finalAnswer = matchAnswerToOption(rawAnswer, finalOptions);
  } else if (type === 'listening') {
    if (finalOptions && finalOptions.length >= 2) {
      finalAnswer = matchAnswerToOption(rawAnswer, finalOptions);
    } else {
      finalOptions = undefined;
    }
  } else if (type === 'fill' || type === 'speaking') {
    finalOptions = undefined;
  }

  if (!finalAnswer) {
    return { warning: `${rowLabel}：缺少正确答案，已跳过` };
  }

  const rawAccepted = raw.acceptedAnswers ?? raw['可接受答案'] ?? raw['等价答案'];
  let acceptedAnswers: string[] | undefined;
  if (Array.isArray(rawAccepted)) {
    acceptedAnswers = rawAccepted.map((a) => String(a).trim()).filter(Boolean);
  } else if (typeof rawAccepted === 'string' && rawAccepted.trim()) {
    acceptedAnswers = rawAccepted
      .split(/[|｜;；/]/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  const rawTag = String(
    raw.knowledgeTag ??
      raw['知识点标签'] ??
      raw['知识点'] ??
      raw.keyPoint ??
      ''
  ).trim();
  const knowledgeTag = resolveKnowledgeTag(rawTag, unit.subject);
  const explanation = parseExplanationObject(raw, knowledgeTag);
  const textbookPdfPath =
    String(raw.textbookPdfPath ?? raw['课本路径'] ?? '').trim() ||
    unit.textbookPdfPath;
  const freePepBookId =
    String(raw.freePepBookId ?? raw.free_pep_book_id ?? '').trim() ||
    unit.freePepBookId;
  const freePepReaderUrl =
    String(raw.freePepReaderUrl ?? raw.free_pep_reader_url ?? '').trim() ||
    unit.freePepReaderUrl ||
    buildFreePepReaderUrl(freePepBookId);

  const item: QuestionItem = {
    id: `custom-${Date.now()}-${seqIndex}-${Math.random().toString(36).slice(2, 6)}`,
    grade: unit.grade,
    semester: unit.semester,
    subject: unit.subject,
    unitId: unit.id,
    unitTitle: unit.title,
    editionName: unit.editionName,
    volumeLabel: unit.volumeLabel,
    pageRange: unit.pageRange,
    textbookPdfPath,
    freePepBookId,
    freePepBookTitle: unit.freePepBookTitle,
    freePepReaderUrl,
    freePepPdfUrl: unit.freePepPdfUrl,
    difficulty,
    type,
    stem,
    ...(finalOptions ? { options: finalOptions } : {}),
    answer: finalAnswer,
    ...(acceptedAnswers && acceptedAnswers.length > 0 ? { acceptedAnswers } : {}),
    explanation,
    knowledgeTag,
    isCustom: true,
    ...(media.imageUrl ? { imageUrl: media.imageUrl } : {}),
    ...(media.imageCaption ? { imageCaption: media.imageCaption } : {}),
    ...(media.svgPreset ? { svgPreset: media.svgPreset } : {}),
    ...(media.audioUrl ? { audioUrl: media.audioUrl } : {}),
    ...(media.listeningText ? { listeningText: media.listeningText } : {}),
    ...(speakingTarget ? { speakingTarget } : {}),
    ...(media.speakingPhonetic ? { speakingPhonetic: media.speakingPhonetic } : {}),
  };

  return { item };
}

function tryExtractJson(rawText: string): unknown | null {
  const candidates: string[] = [];

  // 1. Check fenced ```json ... ``` or ``` ... ``` blocks
  const fenceRegex = /```(?:json|JSON)?\s*([\s\S]*?)```/g;
  let match: RegExpExecArray | null = fenceRegex.exec(rawText);
  while (match !== null) {
    const inner = match[1].trim();
    if (inner.startsWith('[') || inner.startsWith('{')) {
      candidates.push(inner);
    }
    match = fenceRegex.exec(rawText);
  }

  // 2. Direct trimmed JSON
  const trimmed = rawText.trim();
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    candidates.push(trimmed);
  }

  // 3. Extract outermost [...] or {...} from surrounding AI prose
  const firstBracket = trimmed.indexOf('[');
  const lastBracket = trimmed.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    candidates.push(trimmed.slice(firstBracket, lastBracket + 1));
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate) as unknown;
    } catch {
      // Retry after removing trailing commas before ] or }
      try {
        const cleaned = candidate.replace(/,\s*([\]}])/g, '$1');
        return JSON.parse(cleaned) as unknown;
      } catch {
        // Continue trying next candidate
      }
    }
  }

  return null;
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function looksLikeCsv(rawText: string): boolean {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return false;
  const header = lines[0];
  if (!header.includes(',')) return false;
  const headerLower = header.toLowerCase();
  return (
    headerLower.includes('stem') ||
    headerLower.includes('answer') ||
    header.includes('题干') ||
    header.includes('题目') ||
    header.includes('答案')
  );
}

// Inline option splitter for single-line options like "A. apple   B. banana   C. pear"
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

function parseMarkdownQuestions(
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

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('读取本地文件失败'));
    reader.readAsDataURL(file);
  });
}

export interface MediaUploadOptions {
  readonly kind: 'image' | 'audio';
  readonly token?: string | null;
  readonly canUploadToServer: boolean;
}

export interface MediaUploadOutcome {
  readonly ok: boolean;
  readonly url?: string;
  readonly isLocalFallback?: boolean;
  readonly error?: string;
}

export async function uploadOrFallbackMedia(
  file: File,
  options: MediaUploadOptions
): Promise<MediaUploadOutcome> {
  const maxBytes = options.kind === 'image' ? 5 * 1024 * 1024 : 10 * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      ok: false,
      error:
        options.kind === 'image'
          ? '图片大小不能超过 5MB'
          : '音频大小不能超过 10MB',
    };
  }

  if (options.canUploadToServer && options.token) {
    const res = await uploadMediaApi(options.token, file);
    if (res.ok && res.url) {
      return { ok: true, url: res.url, isLocalFallback: false };
    }
    // If server upload rejected due to offline/network, fall back to DataURL for images
    if (options.kind === 'image') {
      try {
        const dataUrl = await readFileAsDataUrl(file);
        return { ok: true, url: dataUrl, isLocalFallback: true };
      } catch {
        return { ok: false, error: res.error ?? '媒体上传失败' };
      }
    }
    return { ok: false, error: res.error ?? '音频上传失败' };
  }

  if (options.kind === 'image') {
    try {
      const dataUrl = await readFileAsDataUrl(file);
      return { ok: true, url: dataUrl, isLocalFallback: true };
    } catch {
      return { ok: false, error: '读取本地图片失败' };
    }
  }

  return {
    ok: false,
    error: '离线模式暂不支持持久化 MP3 音频，请登录家长/管理员账号上传，或填写「听力原文」使用语音朗读',
  };
}

export const SAMPLE_SMART_MARKDOWN = `1. 【单选】看图计算：图中长方形长 8 厘米、宽 5 厘米，它的周长是多少厘米？
【配图】math-rect-8x5
【配图说明】长 8 cm、宽 5 cm 的长方形示意图
A. 13 厘米
B. 26 厘米
C. 40 厘米
D. 21 厘米
答案：B
【考点】长方形周长公式 (长 + 宽) × 2
解析：先算一组长加宽 8 + 5 = 13，再乘 2 得到 26 厘米！
【生活例子】给长 8 厘米、宽 5 厘米的贺卡四边贴彩带，正好需要 26 厘米。

2. 【听力】Listen carefully. What is Amy going to do this Sunday?
【听力原文】Hi, I am Amy. This Sunday is sunny. I am going to visit the zoo with my parents.
A. Visit the zoo
B. Go to the library
C. Play football
D. Watch TV
答案：A
【考点】捕捉听力中的关键动词短语 visit the zoo
解析：听力原文明确说到 "I am going to visit the zoo with my parents."，所以选 A。
【生活例子】周末出门前，试着用 "I am going to..." 说出自己的计划吧！

3. 【跟读】请大声跟读下面的英语礼貌问候句：
【跟读句子】Good morning! How are you today?
【音标】/ɡʊd ˈmɔːnɪŋ/ /haʊ ɑː juː təˈdeɪ/
答案：Good morning! How are you today?
【考点】日常早晨问候语的清晰发音与自然语调
解析：先读准 morning 和 today，再连起来微笑着大声读一遍！
【生活例子】早上进校园见到英语老师，可以直接用这句打招呼！`;
