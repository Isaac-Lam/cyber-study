import {
  buildFreePepReaderUrl,
  getUnitById,
  getUnitsForSelection,
} from '../../data/curriculumData';
import { SVG_PRESET_CATALOG } from '../../data/aiPromptTemplates';
import { normalizeExplanation } from '../../data/questionBank';
import {
  ALL_KNOWLEDGE_TAGS,
  getDefaultKnowledgeTagForSubject,
  getKnowledgeTagMeta,
} from '../../data/taxonomy';
import type {
  DifficultyLevel,
  GradeNumber,
  QuestionItem,
  QuestionType,
  Semester,
  StructuredExplanation,
  SubjectId,
} from '../../types/study';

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

export function parseGrade(val: unknown, fallback: GradeNumber): GradeNumber {
  const str = String(val ?? '').trim();
  const num = Number(str.replace(/[^\d]/g, ''));
  if (num >= 1 && num <= 9) return num as GradeNumber;
  if (str.includes('一')) return 1;
  if (str.includes('二')) return 2;
  if (str.includes('三')) return 3;
  if (str.includes('四')) return 4;
  if (str.includes('五')) return 5;
  if (str.includes('六')) return 6;
  if (str.includes('七')) return 7;
  if (str.includes('八')) return 8;
  if (str.includes('九')) return 9;
  return fallback;
}

export function parseSemester(val: unknown, fallback: Semester): Semester {
  const str = String(val ?? '').trim().toLowerCase();
  if (str === 'lower' || str.includes('下') || str.includes('春')) return 'lower';
  if (str === 'upper' || str.includes('上') || str.includes('秋')) return 'upper';
  return fallback;
}

export function parseSubject(val: unknown, fallback: SubjectId): SubjectId {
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

export function parseDifficulty(val: unknown): DifficultyLevel {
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

export function parseExplicitType(val: unknown): QuestionType | null {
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

export function normalizeBooleanAnswer(raw: string): string | null {
  const s = raw.trim().toLowerCase();
  if (['正确', '对', '是', 'true', 't', 'yes', '√', '✓', 'right'].includes(s)) {
    return '正确';
  }
  if (['错误', '错', '否', 'false', 'f', 'no', '×', '✗', 'wrong'].includes(s)) {
    return '错误';
  }
  return null;
}

export function resolveUnitId(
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

export function resolveKnowledgeTag(rawTag: string, subject: SubjectId): string {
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

export function parseOptionsField(rawOptions: unknown): string[] | undefined {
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

export function matchAnswerToOption(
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

export function parseExplanationObject(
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

export function extractMediaFields(raw: Record<string, unknown>): {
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

export function normalizeRawRecord(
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

