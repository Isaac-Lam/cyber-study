import rawTree from './textbookTree.json';
import type {
  ChinaTextbookTree,
  DifficultyLevel,
  GradeMeta,
  GradeNumber,
  Semester,
  SemesterMeta,
  SubjectEditionMeta,
  SubjectId,
  TextbookUnit,
} from '../types/study';

export const CHINA_TEXTBOOK_REPO_URL =
  'https://github.com/TapXWorld/ChinaTextbook/tree/master';

// 严格对齐 TapXWorld/ChinaTextbook 的树形骨架：小学/ -> 年级 -> 学科 -> 教材版本 -> 上/下册 -> 单元章节
export const CHINA_TEXTBOOK_TREE: ChinaTextbookTree =
  rawTree as unknown as ChinaTextbookTree;

export const GRADES: readonly GradeMeta[] = [
  { id: 1, label: '一年级', shortLabel: '一' },
  { id: 2, label: '二年级', shortLabel: '二' },
  { id: 3, label: '三年级', shortLabel: '三' },
  { id: 4, label: '四年级', shortLabel: '四' },
  { id: 5, label: '五年级', shortLabel: '五' },
  { id: 6, label: '六年级', shortLabel: '六' },
];

export const SEMESTERS: readonly SemesterMeta[] = [
  { id: 'upper', label: '上册', seasonHint: '秋季学期' },
  { id: 'lower', label: '下册', seasonHint: '春季学期' },
];

export const DIFFICULTIES: readonly {
  readonly id: DifficultyLevel;
  readonly label: string;
  readonly badge: string;
  readonly hint: string;
}[] = [
  {
    id: 'basic',
    label: '基础巩固',
    badge: '课本夯实',
    hint: '紧扣课堂例题与基础字词算理，稳步打牢地基',
  },
  {
    id: 'standard',
    label: '同步提升',
    badge: '推荐 · 校测常考',
    hint: '贴合广州小学单元测试与期中高频易错题型',
  },
  {
    id: 'advanced',
    label: '培优拓展',
    badge: '思维进阶',
    hint: '综合运用、阅读推理与数学思维拔高训练',
  },
];

export const QUESTION_COUNTS: readonly (5 | 10 | 20)[] = [5, 10, 20];

export const SUBJECT_EDITIONS: Readonly<Record<SubjectId, SubjectEditionMeta>> = {
  chinese: {
    id: 'chinese',
    name: '语文',
    editionName: '统编/人教版',
    editionBadge: '统编版',
    publisher: '人民教育出版社',
    description: '广州公办小学统一使用 · 识字古诗与阅读表达',
    chinaTextbookDir: '小学/语文/统编版',
  },
  math: {
    id: 'math',
    name: '数学',
    editionName: '人教版',
    editionBadge: '人教版',
    publisher: '人民教育出版社',
    description: '广州小学主流数学教材 · 计算与空间思维',
    chinaTextbookDir: '小学/数学/人教版',
  },
  english: {
    id: 'english',
    name: '英语',
    editionName: '广州教科版',
    editionBadge: '教科版（广州）',
    publisher: '教育科学出版社',
    description: '广州本土同步英语 · 1-2年级口语启蒙 / 3-6年级同步',
    grade12Note: '1-2年级为广州教科版口语启蒙同步教材',
    chinaTextbookDir: '小学/英语/教科版（广州）',
  },
};

export function getGradeLabel(grade: GradeNumber): string {
  return GRADES.find((g) => g.id === grade)?.label ?? `${grade}年级`;
}

export function getSemesterLabel(semester: Semester): string {
  return semester === 'upper' ? '上册' : '下册';
}

export function getVolumeLabel(grade: GradeNumber, semester: Semester): string {
  return `${getGradeLabel(grade)}${getSemesterLabel(semester)}`;
}

export function getSubjectEditionForGrade(
  subject: SubjectId,
  grade: GradeNumber
): string {
  const gradeNode = CHINA_TEXTBOOK_TREE.grades.find((g) => g.grade === grade);
  const defaultEdition = gradeNode?.subjects[subject]?.editions.find(
    (e) => e.isGuangzhouDefault
  );
  if (defaultEdition) return defaultEdition.editionName;
  if (subject === 'english' && grade <= 2) {
    return '广州教科版（口语启蒙）';
  }
  return SUBJECT_EDITIONS[subject].editionName;
}

export function buildChinaTextbookPath(
  grade: GradeNumber,
  semester: Semester,
  subject: SubjectId
): string {
  const gradeNode = CHINA_TEXTBOOK_TREE.grades.find((g) => g.grade === grade);
  const edition = gradeNode?.subjects[subject]?.editions[0];
  const semNode = edition?.semesters[semester];
  if (semNode?.textbookPdfPath) return semNode.textbookPdfPath;

  const gradeLabel = getGradeLabel(grade);
  const semesterLabel = getSemesterLabel(semester);
  const meta = SUBJECT_EDITIONS[subject];
  return `${meta.chinaTextbookDir}/义务教育教科书·${meta.name}${gradeLabel}${semesterLabel}.pdf`;
}

export function buildChinaTextbookUrl(pdfPath: string): string {
  const basePath = pdfPath.split('#')[0];
  const encoded = basePath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  return `${CHINA_TEXTBOOK_REPO_URL}/${encoded}`;
}

// 从树形目录拍平生成索引表，同时完整保留树形路径 textbookPdfPath
export const ALL_TEXTBOOK_UNITS: readonly TextbookUnit[] = (() => {
  const units: TextbookUnit[] = [];

  for (const gradeNode of CHINA_TEXTBOOK_TREE.grades) {
    for (const subject of ['chinese', 'math', 'english'] as const) {
      const subjectNode = gradeNode.subjects[subject];
      const defaultEdition =
        subjectNode.editions.find((e) => e.isGuangzhouDefault) ??
        subjectNode.editions[0];
      if (!defaultEdition) continue;

      for (const semester of ['upper', 'lower'] as const) {
        const semNode = defaultEdition.semesters[semester];
        if (!semNode) continue;

        for (const u of semNode.units) {
          units.push({
            id: u.id,
            grade: gradeNode.grade,
            semester,
            subject,
            unitNumber: u.unitNumber,
            title: u.title,
            focusTag: u.focusTag,
            editionName: defaultEdition.editionName,
            volumeLabel: semNode.volumeLabel,
            pageRange: u.pageRange,
            textbookPdfPath: u.textbookPdfPath,
            chinaTextbookPath: semNode.textbookPdfPath,
            chinaTextbookUrl: buildChinaTextbookUrl(u.textbookPdfPath),
          });
        }
      }
    }
  }

  return units;
})();

const UNIT_BY_ID: ReadonlyMap<string, TextbookUnit> = new Map(
  ALL_TEXTBOOK_UNITS.map((u) => [u.id, u])
);

export function getUnitsForSelection(
  grade: GradeNumber,
  semester: Semester,
  subject: SubjectId
): readonly TextbookUnit[] {
  return ALL_TEXTBOOK_UNITS.filter(
    (u) => u.grade === grade && u.semester === semester && u.subject === subject
  );
}

export function getUnitById(unitId: string): TextbookUnit | undefined {
  return UNIT_BY_ID.get(unitId);
}
