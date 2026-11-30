import { DIFFICULTIES, GRADES, SUBJECT_EDITIONS } from '../../data/curriculumData';
import { getKnowledgeTagLabel } from '../../data/taxonomy';
import type {
  DifficultyLevel,
  GradeNumber,
  PracticeMode,
  QuestionItem,
  QuestionType,
  SubjectId,
} from '../../types/study';

export type SubjectFilterValue = 'all' | SubjectId;
export type GradeFilterValue = 'all' | GradeNumber;
export type DifficultyFilterValue = 'all' | DifficultyLevel;
export type TypeFilterValue = 'all' | QuestionType;

export interface CustomFilterState {
  readonly keyword: string;
  readonly subject: SubjectFilterValue;
  readonly grade: GradeFilterValue;
  readonly difficulty: DifficultyFilterValue;
  readonly type: TypeFilterValue;
  readonly knowledgeTag: string;
}

export const INITIAL_CUSTOM_FILTERS: CustomFilterState = {
  keyword: '',
  subject: 'all',
  grade: 'all',
  difficulty: 'all',
  type: 'all',
  knowledgeTag: 'all',
};

export const QUESTION_TYPE_OPTIONS: readonly {
  readonly id: TypeFilterValue;
  readonly label: string;
}[] = [
  { id: 'all', label: '全部题型' },
  { id: 'single', label: '单选题' },
  { id: 'boolean', label: '判断题' },
  { id: 'fill', label: '填空题' },
  { id: 'listening', label: '英语听力题' },
  { id: 'speaking', label: '英语跟读题' },
];

export const QUESTION_TYPE_LABELS: Readonly<Record<QuestionType, string>> = {
  single: '单选',
  boolean: '判断',
  fill: '填空',
  listening: '听力',
  speaking: '跟读',
};

export const SUBJECT_FILTER_TABS: readonly {
  readonly id: SubjectFilterValue;
  readonly label: string;
}[] = [
  { id: 'all', label: '全部' },
  { id: 'chinese', label: SUBJECT_EDITIONS.chinese.name },
  { id: 'math', label: SUBJECT_EDITIONS.math.name },
  { id: 'english', label: SUBJECT_EDITIONS.english.name },
];

export const PRACTICE_MODE_OPTIONS: readonly {
  readonly id: PracticeMode;
  readonly label: string;
  readonly hint: string;
}[] = [
  {
    id: 'instant',
    label: '即时批改练',
    hint: '逐题作答即刻红笔核对与查看三步解析',
  },
  {
    id: 'exam',
    label: '全卷模拟考',
    hint: '整卷计时完成后统一交卷打分',
  },
];

export type SourceBadgeVariant = 'editorial' | 'parent' | 'local';

export interface QuestionSourceBadge {
  readonly label: string;
  readonly variant: SourceBadgeVariant;
  readonly author?: string;
  readonly isPrivate: boolean;
}

export function getQuestionSourceBadge(q: QuestionItem): QuestionSourceBadge {
  const author = q.createdByName?.trim() || undefined;
  if (!q.createdBy && !author) {
    return {
      label: '本地导入',
      variant: 'local',
      isPrivate: true,
    };
  }

  const isEditorial =
    q.createdBy === 'user-admin' ||
    Boolean(author && (author.includes('教研') || author.includes('管理员')));

  if (isEditorial) {
    return {
      label: '教研精选',
      variant: 'editorial',
      author,
      isPrivate: q.isPublic === false,
    };
  }

  return {
    label: '家长录题',
    variant: 'parent',
    author,
    isPrivate: q.isPublic === false,
  };
}

export function getDifficultyLabel(difficulty: DifficultyLevel): string {
  return DIFFICULTIES.find((d) => d.id === difficulty)?.label ?? '同步提升';
}

export function getGradeShortLabel(grade: GradeNumber): string {
  return GRADES.find((g) => g.id === grade)?.label ?? `${grade}年级`;
}

export function formatShortDate(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${month}-${day}`;
}

export function filterCustomQuestions(
  questions: readonly QuestionItem[],
  filters: CustomFilterState
): readonly QuestionItem[] {
  const kw = filters.keyword.trim().toLowerCase();

  return questions.filter((q) => {
    if (filters.subject !== 'all' && q.subject !== filters.subject) {
      return false;
    }
    if (filters.grade !== 'all' && q.grade !== filters.grade) {
      return false;
    }
    if (filters.difficulty !== 'all' && q.difficulty !== filters.difficulty) {
      return false;
    }
    if (filters.type !== 'all' && q.type !== filters.type) {
      return false;
    }
    if (
      filters.knowledgeTag !== 'all' &&
      q.knowledgeTag !== filters.knowledgeTag
    ) {
      return false;
    }
    if (kw) {
      const tagLabel = getKnowledgeTagLabel(q.knowledgeTag).toLowerCase();
      const haystack = `${q.stem} ${q.unitTitle} ${q.createdByName ?? ''} ${tagLabel}`.toLowerCase();
      if (!haystack.includes(kw)) {
        return false;
      }
    }
    return true;
  });
}

export function hasActiveCustomFilters(filters: CustomFilterState): boolean {
  return (
    filters.keyword.trim().length > 0 ||
    filters.subject !== 'all' ||
    filters.grade !== 'all' ||
    filters.difficulty !== 'all' ||
    filters.type !== 'all' ||
    filters.knowledgeTag !== 'all'
  );
}

export function shuffleQuestions<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
