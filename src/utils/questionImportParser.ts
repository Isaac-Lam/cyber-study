import { getUnitById, getUnitsForSelection } from '../data/curriculumData';
import { hydrateQuestionPack } from '../data/packs';
import { createCustomQuestionItem } from '../data/questionBank';
import {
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

export interface ImportParseResult {
  readonly items: readonly QuestionItem[];
  readonly errors: readonly string[];
}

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
  if (str === 'basic' || str.includes('基础')) return 'basic';
  if (str === 'advanced' || str.includes('培优') || str.includes('拓展')) return 'advanced';
  return 'standard';
}

function parseQuestionType(val: unknown): QuestionType {
  const str = String(val ?? '').trim().toLowerCase();
  if (str === 'listening' || str.includes('听力')) return 'listening';
  if (str === 'speaking' || str.includes('跟读') || str.includes('口语')) return 'speaking';
  if (str === 'boolean' || str.includes('判断')) return 'boolean';
  if (str === 'fill' || str.includes('填空')) return 'fill';
  return 'single';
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

function parseStructuredExplanation(
  raw: Record<string, unknown>,
  knowledgeTag: string
): StructuredExplanation | string {
  const expField = raw.explanation;
  if (expField && typeof expField === 'object' && !Array.isArray(expField)) {
    const obj = expField as Record<string, unknown>;
    return {
      keyPointHint: String(obj.keyPointHint ?? obj['考点提示'] ?? '').trim(),
      stepByStep: String(obj.stepByStep ?? obj['一步步讲明白'] ?? '').trim(),
      dailyExample: String(obj.dailyExample ?? obj['生活小例子'] ?? '').trim(),
    };
  }

  const hint = String(raw.keyPointHint ?? raw['考点提示'] ?? '').trim();
  const steps = String(raw.stepByStep ?? raw['一步步讲明白'] ?? raw['解析'] ?? raw.explanation ?? '').trim();
  const example = String(raw.dailyExample ?? raw['生活小例子'] ?? '').trim();

  if (hint || example) {
    const tagMeta = getKnowledgeTagMeta(knowledgeTag);
    return {
      keyPointHint:
        hint || `本题重点考查【${tagMeta?.label ?? knowledgeTag}】。${tagMeta?.tip ?? ''}`,
      stepByStep: steps || '对照同步教材例题一步步推导即可得出答案！',
      dailyExample:
        example || '试着在日常生活中找到类似场景，用今天的方法算一算或说一说！',
    };
  }

  return steps;
}

function parseRawObject(
  raw: Record<string, unknown>,
  rowLabel: string,
  defaults: {
    readonly grade: GradeNumber;
    readonly semester: Semester;
    readonly subject: SubjectId;
  }
): { readonly item?: QuestionItem; readonly error?: string } {
  const grade = parseGrade(raw.grade ?? raw['年级'], defaults.grade);
  const semester = parseSemester(raw.semester ?? raw['学期'], defaults.semester);
  const subject = parseSubject(raw.subject ?? raw['学科'], defaults.subject);
  const unitId = resolveUnitId(
    raw.unitId ?? raw['单元ID'] ?? raw['单元'],
    raw.unitNumber ?? raw['单元序号'],
    grade,
    semester,
    subject
  );
  const difficulty = parseDifficulty(raw.difficulty ?? raw['难度']);
  const type = parseQuestionType(raw.type ?? raw['题型']);
  const stem = String(raw.stem ?? raw['题干'] ?? raw['题目'] ?? '').trim();
  const answer = String(
    raw.answer ?? raw.correctAnswer ?? raw['答案'] ?? raw['正确答案'] ?? ''
  ).trim();
  const rawTag = String(
    raw.knowledgeTag ?? raw['知识点标签'] ?? raw.keyPoint ?? raw['考点'] ?? ''
  ).trim();
  const knowledgeTag =
    rawTag && getKnowledgeTagMeta(rawTag)
      ? rawTag
      : getDefaultKnowledgeTagForSubject(subject);
  const textbookPdfPath = String(
    raw.textbookPdfPath ?? raw['课本路径'] ?? ''
  ).trim();

  const rawOptions = raw.options ?? raw['选项'];
  let options: string[] | undefined;
  if (Array.isArray(rawOptions)) {
    options = rawOptions.map((o) => String(o).trim()).filter(Boolean);
  } else if (typeof rawOptions === 'string' && rawOptions.trim()) {
    options = rawOptions
      .split(/[|｜;；]/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  if (!stem) {
    return { error: `${rowLabel}：缺少题干内容` };
  }
  if (!answer) {
    return { error: `${rowLabel}：缺少正确答案 (answer)` };
  }
  if (type === 'single' && (!options || options.length < 2)) {
    return { error: `${rowLabel}：单选题至少需要 2 个选项（请用 | 分隔）` };
  }

  const explanation = parseStructuredExplanation(raw, knowledgeTag);

  const item = createCustomQuestionItem({
    unitId,
    difficulty,
    type,
    stem,
    options,
    answer,
    explanation,
    knowledgeTag,
    textbookPdfPath: textbookPdfPath || undefined,
  });

  if (!item) {
    return { error: `${rowLabel}：题目格式无效，请检查字段` };
  }
  return { item };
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

export function parseCustomQuestionsText(
  rawText: string,
  defaults: {
    readonly grade: GradeNumber;
    readonly semester: Semester;
    readonly subject: SubjectId;
  }
): ImportParseResult {
  const trimmed = rawText.replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    return { items: [], errors: ['内容为空，请粘贴 JSON / CSV 或选择文件'] };
  }

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;

      // Support direct mounting of a congcong-school style ModularQuestionPack JSON!
      if (
        parsed &&
        typeof parsed === 'object' &&
        !Array.isArray(parsed) &&
        'units' in parsed &&
        typeof (parsed as { units?: unknown }).units === 'object'
      ) {
        const hydrated = hydrateQuestionPack(
          parsed as ModularQuestionPack,
          true
        );
        if (hydrated.length > 0) {
          return { items: hydrated, errors: [] };
        }
      }

      const list = Array.isArray(parsed)
        ? parsed
        : typeof parsed === 'object' &&
            parsed !== null &&
            Array.isArray((parsed as { questions?: unknown }).questions)
          ? (parsed as { questions: unknown[] }).questions
          : [parsed];

      const items: QuestionItem[] = [];
      const errors: string[] = [];

      list.forEach((entry, idx) => {
        if (!entry || typeof entry !== 'object') {
          errors.push(`第 ${idx + 1} 项不是有效的 JSON 对象`);
          return;
        }
        const res = parseRawObject(
          entry as Record<string, unknown>,
          `第 ${idx + 1} 题`,
          defaults
        );
        if (res.item) items.push(res.item);
        if (res.error) errors.push(res.error);
      });

      return { items, errors };
    } catch {
      return { items: [], errors: ['JSON 格式解析失败，请检查括号与引号是否完整'] };
    }
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    return {
      items: [],
      errors: ['CSV 至少需要 1 行表头和 1 行题目数据，可点击上方按钮下载标准模板'],
    };
  }

  const headers = parseCsvLine(lines[0]);
  const items: QuestionItem[] = [];
  const errors: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const rowObj: Record<string, unknown> = {};
    headers.forEach((h, colIdx) => {
      rowObj[h] = cols[colIdx] ?? '';
    });

    const res = parseRawObject(rowObj, `第 ${i + 1} 行`, defaults);
    if (res.item) items.push(res.item);
    if (res.error) errors.push(res.error);
  }

  return { items, errors };
}

export const SAMPLE_JSON_TEMPLATE = JSON.stringify(
  [
    {
      id: 'custom-sample-1',
      grade: 2,
      semester: 'upper',
      subject: 'chinese',
      unitNumber: 1,
      type: 'single',
      difficulty: 'standard',
      stem: '《小蝌蚪找妈妈》里，小蝌蚪先长出了哪两只脚？',
      options: ['A. 两条后腿', 'B. 两条前腿', 'C. 尾巴先变短', 'D. 四条腿同时长'],
      answer: 'A. 两条后腿',
      knowledgeTag: 'CH-READ-CENTRAL',
      textbookPdfPath: '义务教育（六三学制）/语文/义务教育教科书·语文二年级上册.pdf',
      explanation: {
        keyPointHint: '考查课文《小蝌蚪找妈妈》中青蛙生长的变化顺序。',
        stepByStep: '小蝌蚪先长出两条后腿，再长出两条前腿，接着尾巴变短，最后尾巴不见了变成小青蛙！',
        dailyExample: '春天去公园的小池塘里观察小蝌蚪时，仔细看看它们是不是先冒出两只小后脚呀！',
      },
    },
    {
      id: 'custom-sample-2',
      grade: 3,
      semester: 'upper',
      subject: 'math',
      unitNumber: 2,
      type: 'fill',
      difficulty: 'standard',
      stem: '简便计算：398 + 205 = ____。',
      answer: '603',
      knowledgeTag: 'MA-CALC-SUB-BORROW',
      textbookPdfPath: '义务教育（六三学制）/数学/义务教育教科书·数学三年级上册.pdf',
      explanation: {
        keyPointHint: '考查万以内加减法的“凑整巧算”技巧。',
        stepByStep: '把接近整百的 398 看成 400 - 2，先算 400 + 205 = 605，再减去多加的 2，得 603！',
        dailyExample: '买一套 398 元的积木和 205 元的书包，可以先按 400 + 205 算总价，再扣回 2 元零头！',
      },
    },
  ],
  null,
  2
);

export const SAMPLE_CSV_TEMPLATE = [
  '年级,学期,学科,单元序号,难度,题型,题干,选项,答案,知识点标签,考点提示,一步步讲明白,生活小例子',
  '2,上册,语文,1,同步提升,单选,《小蝌蚪找妈妈》中，小蝌蚪先长出的是？,A. 两条后腿|B. 两条前腿|C. 尾巴先消失|D. 直接变青蛙,A. 两条后腿,CH-READ-CENTRAL,考查青蛙成长顺序记忆,先长后腿、再长前腿、最后尾巴变短消失,去公园池塘观察小蝌蚪时就能亲眼验证这个顺序',
  '3,上册,数学,2,基础巩固,填空,口算：450 + 280 = ____。,,730,MA-CALC-SUB-BORROW,考查几百几十进位加法,45个十加28个十等于73个十即730,攒压岁钱时把整百和整十分开加超快',
].join('\n');

export function triggerFileDownload(
  filename: string,
  content: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
