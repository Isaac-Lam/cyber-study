import rawTree from './textbookTree.json';
import type {
  DifficultyLevel,
  FreePepTextbookTree,
  GradeMeta,
  GradeNumber,
  Semester,
  SemesterMeta,
  StageId,
  SubjectEditionMeta,
  SubjectId,
  TextbookTreeSemesterNode,
  TextbookUnit,
} from '../types/study';

export const FREEPEP_REPO_URL = 'https://github.com/siknet/FreePEP';
export const PEP_PORTAL_URL = 'https://jc.pep.com.cn/';
export const PEP_READER_BASE_URL = 'https://book.pep.com.cn';

// 严格对齐 siknet/FreePEP 人民教育出版社义务教育（六三学制）树形目录
export const FREEPEP_TEXTBOOK_TREE: FreePepTextbookTree =
  rawTree as unknown as FreePepTextbookTree;

export const STAGES: readonly {
  readonly id: StageId;
  readonly label: string;
  readonly gradeRange: string;
}[] = [
  { id: 'primary', label: '小学', gradeRange: '1–6年级' },
  { id: 'junior', label: '初中', gradeRange: '7–9年级' },
];

export const GRADES: readonly GradeMeta[] = [
  { id: 1, label: '一年级', shortLabel: '一', stage: 'primary' },
  { id: 2, label: '二年级', shortLabel: '二', stage: 'primary' },
  { id: 3, label: '三年级', shortLabel: '三', stage: 'primary' },
  { id: 4, label: '四年级', shortLabel: '四', stage: 'primary' },
  { id: 5, label: '五年级', shortLabel: '五', stage: 'primary' },
  { id: 6, label: '六年级', shortLabel: '六', stage: 'primary' },
  { id: 7, label: '七年级', shortLabel: '七', stage: 'junior' },
  { id: 8, label: '八年级', shortLabel: '八', stage: 'junior' },
  { id: 9, label: '九年级', shortLabel: '九', stage: 'junior' },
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
    hint: '紧扣课堂例题与基础概念，稳步打牢地基',
  },
  {
    id: 'standard',
    label: '同步提升',
    badge: '推荐 · 校测常考',
    hint: '贴合学校单元测试与期中高频易错题型',
  },
  {
    id: 'advanced',
    label: '培优拓展',
    badge: '思维进阶',
    hint: '综合运用、阅读推理与学科思维拔高训练',
  },
];

export const QUESTION_COUNTS: readonly (5 | 10 | 20)[] = [5, 10, 20];

export const ALL_SUBJECT_IDS: readonly SubjectId[] = [
  'chinese',
  'math',
  'english',
  'morality',
  'science',
  'history',
  'geography',
  'biology',
  'physics',
  'chemistry',
];

export const SUBJECT_EDITIONS: Readonly<Record<SubjectId, SubjectEditionMeta>> = {
  chinese: {
    id: 'chinese',
    name: '语文',
    editionName: '统编版（人教社）',
    editionBadge: '统编版',
    publisher: '人民教育出版社',
    description: '1–9年级同步 · 识字古诗、现代文阅读与写作表达',
    freePepDir: '义务教育（六三学制）/语文',
  },
  math: {
    id: 'math',
    name: '数学',
    editionName: '人教版',
    editionBadge: '人教版',
    publisher: '人民教育出版社',
    description: '1–9年级同步 · 数与代数、几何图形与逻辑推理',
    freePepDir: '义务教育（六三学制）/数学',
  },
  english: {
    id: 'english',
    name: '英语',
    editionName: '人教版（PEP/初中）',
    editionBadge: '人教版',
    publisher: '人民教育出版社',
    description: '3–9年级同步 · 听说跟读、词汇语法与语篇理解',
    freePepDir: '义务教育（六三学制）/英语',
  },
  morality: {
    id: 'morality',
    name: '道德与法治',
    editionName: '统编版（人教社）',
    editionBadge: '统编版',
    publisher: '人民教育出版社',
    description: '1–9年级同步 · 品德修养、法治意识与家国情怀',
    freePepDir: '义务教育（六三学制）/道德与法治',
  },
  science: {
    id: 'science',
    name: '科学',
    editionName: '人教鄂教版',
    editionBadge: '人教鄂教版',
    publisher: '人民教育出版社',
    description: '1–6年级小学科学 · 物质科学、生命与地球宇宙',
    freePepDir: '义务教育（六三学制）/科学',
  },
  history: {
    id: 'history',
    name: '历史',
    editionName: '统编版（人教社）',
    editionBadge: '统编版',
    publisher: '人民教育出版社',
    description: '7–9年级初中历史 · 中国史与世界史脉络精研',
    freePepDir: '义务教育（六三学制）/历史',
  },
  geography: {
    id: 'geography',
    name: '地理',
    editionName: '人教版',
    editionBadge: '人教版',
    publisher: '人民教育出版社',
    description: '7–8年级初中地理 · 地球地图、世界与区域地理',
    freePepDir: '义务教育（六三学制）/地理',
  },
  biology: {
    id: 'biology',
    name: '生物',
    editionName: '人教版',
    editionBadge: '人教版',
    publisher: '人民教育出版社',
    description: '7–8年级初中生物学 · 细胞结构、生物圈与遗传进化',
    freePepDir: '义务教育（六三学制）/生物学',
  },
  physics: {
    id: 'physics',
    name: '物理',
    editionName: '人教版',
    editionBadge: '人教版',
    publisher: '人民教育出版社',
    description: '8–9年级初中物理 · 声光热力电与实验探究',
    freePepDir: '义务教育（六三学制）/物理',
  },
  chemistry: {
    id: 'chemistry',
    name: '化学',
    editionName: '人教版',
    editionBadge: '人教版',
    publisher: '人民教育出版社',
    description: '9年级初中化学 · 物质变化、化学方程式与实验',
    freePepDir: '义务教育（六三学制）/化学',
  },
};

export const SUBJECT_META = SUBJECT_EDITIONS;

export function getStageForGrade(grade: GradeNumber): StageId {
  return grade <= 6 ? 'primary' : 'junior';
}

export function getSubjectsForGrade(grade: GradeNumber): readonly SubjectId[] {
  if (grade <= 2) {
    return ['chinese', 'math', 'morality', 'science'];
  }
  if (grade <= 6) {
    return ['chinese', 'math', 'english', 'morality', 'science'];
  }
  if (grade === 7) {
    return ['chinese', 'math', 'english', 'morality', 'history', 'geography', 'biology'];
  }
  if (grade === 8) {
    return ['chinese', 'math', 'english', 'morality', 'history', 'geography', 'biology', 'physics'];
  }
  return ['chinese', 'math', 'english', 'morality', 'history', 'physics', 'chemistry'];
}

export function getGradeLabel(grade: GradeNumber): string {
  return GRADES.find((g) => g.id === grade)?.label ?? `${grade}年级`;
}

export function getSemesterLabel(semester: Semester): string {
  return semester === 'upper' ? '上册' : '下册';
}

export function getVolumeLabel(grade: GradeNumber, semester: Semester): string {
  return `${getGradeLabel(grade)}${getSemesterLabel(semester)}`;
}

export function buildFreePepReaderUrl(bookId?: string): string {
  const cleaned = bookId?.trim();
  return cleaned ? `${PEP_READER_BASE_URL}/${encodeURIComponent(cleaned)}/` : FREEPEP_REPO_URL;
}

function getSemesterTreeNode(
  grade: GradeNumber,
  semester: Semester,
  subject: SubjectId
): {
  readonly editionName: string;
  readonly semNode?: TextbookTreeSemesterNode;
} {
  const gradeNode = FREEPEP_TEXTBOOK_TREE.grades.find((g) => g.grade === grade);
  const subjectNode = gradeNode?.subjects?.[subject];
  const defaultEdition =
    subjectNode?.editions.find((e) => e.isDefault ?? e.isGuangzhouDefault) ??
    subjectNode?.editions[0];
  return {
    editionName: defaultEdition?.editionName ?? SUBJECT_EDITIONS[subject].editionName,
    semNode: defaultEdition?.semesters?.[semester],
  };
}

export function getSubjectEditionForGrade(
  subject: SubjectId,
  grade: GradeNumber
): string {
  return getSemesterTreeNode(grade, 'upper', subject).editionName;
}

export function getFreePepIndexUrl(grade: GradeNumber): string {
  return getStageForGrade(grade) === 'junior'
    ? 'https://github.com/siknet/FreePEP/blob/main/789txtlist.md'
    : 'https://github.com/siknet/FreePEP/blob/main/txtlist.md';
}

export function getVolumeFreePepInfo(
  grade: GradeNumber,
  semester: Semester,
  subject: SubjectId
): {
  readonly bookId?: string;
  readonly bookTitle?: string;
  readonly portalUrl: string;
  readonly indexUrl: string;
  readonly readerUrl: string;
  readonly pdfUrl?: string;
  readonly textbookPdfPath: string;
} {
  const portalUrl = PEP_PORTAL_URL;
  const indexUrl = getFreePepIndexUrl(grade);
  const { semNode } = getSemesterTreeNode(grade, semester, subject);
  if (semNode) {
    return {
      bookId: semNode.freePepBookId,
      bookTitle: semNode.freePepBookTitle,
      portalUrl,
      indexUrl,
      readerUrl: semNode.freePepReaderUrl || buildFreePepReaderUrl(semNode.freePepBookId),
      pdfUrl: semNode.freePepPdfUrl,
      textbookPdfPath: semNode.textbookPdfPath,
    };
  }
  const gradeLabel = getGradeLabel(grade);
  const semesterLabel = getSemesterLabel(semester);
  const meta = SUBJECT_EDITIONS[subject];
  return {
    portalUrl,
    indexUrl,
    readerUrl: FREEPEP_REPO_URL,
    textbookPdfPath: `downloads/义务教育（六三学制）/${gradeLabel}/义务教育教科书·${meta.name}${gradeLabel}${semesterLabel}.pdf`,
  };
}

export function buildFreePepPath(
  grade: GradeNumber,
  semester: Semester,
  subject: SubjectId
): string {
  return getVolumeFreePepInfo(grade, semester, subject).textbookPdfPath;
}

// 从 FreePEP 树形目录拍平生成单元索引表
export const ALL_TEXTBOOK_UNITS: readonly TextbookUnit[] = (() => {
  const units: TextbookUnit[] = [];

  for (const gradeNode of FREEPEP_TEXTBOOK_TREE.grades) {
    for (const subject of ALL_SUBJECT_IDS) {
      const subjectNode = gradeNode.subjects?.[subject];
      if (!subjectNode) continue;
      const defaultEdition =
        subjectNode.editions.find((e) => e.isDefault ?? e.isGuangzhouDefault) ??
        subjectNode.editions[0];
      if (!defaultEdition) continue;

      for (const semester of ['upper', 'lower'] as const) {
        const semNode = defaultEdition.semesters?.[semester];
        if (!semNode) continue;

        const readerUrl =
          semNode.freePepReaderUrl || buildFreePepReaderUrl(semNode.freePepBookId);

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
            freePepBookId: semNode.freePepBookId,
            freePepBookTitle: semNode.freePepBookTitle,
            freePepReaderUrl: readerUrl,
            freePepPdfUrl: semNode.freePepPdfUrl,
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
