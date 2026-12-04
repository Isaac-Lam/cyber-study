export type GradeNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
export type StageId = 'primary' | 'junior';
export type Semester = 'upper' | 'lower';
export type SubjectId =
  | 'chinese'
  | 'math'
  | 'english'
  | 'morality'
  | 'science'
  | 'history'
  | 'geography'
  | 'biology'
  | 'physics'
  | 'chemistry';
export type DifficultyLevel = 'basic' | 'standard' | 'advanced';
export type QuestionType = 'single' | 'boolean' | 'fill' | 'listening' | 'speaking';
export type UserRole = 'student' | 'parent' | 'admin';
export type ThemeMode = 'light' | 'dark';
export type PracticeMode = 'instant' | 'exam';

export interface GradeMeta {
  readonly id: GradeNumber;
  readonly label: string;
  readonly shortLabel: string;
  readonly stage: StageId;
}

export interface SemesterMeta {
  readonly id: Semester;
  readonly label: string;
  readonly seasonHint: string;
}

export interface SubjectEditionMeta {
  readonly id: SubjectId;
  readonly name: string;
  readonly editionName: string;
  readonly editionBadge: string;
  readonly publisher: string;
  readonly description: string;
  readonly freePepDir: string;
}

// 1. FreePEP 树形目录节点：学段/ -> 年级 -> 学科 -> 教材版本 -> 上/下册 -> 单元章节
export interface TextbookTreeUnitNode {
  readonly id: string;
  readonly unitNumber: number;
  readonly title: string;
  readonly focusTag: string;
  readonly pageRange: string;
  readonly textbookPdfPath: string;
}

export interface TextbookTreeSemesterNode {
  readonly semester: Semester;
  readonly label: string;
  readonly volumeLabel: string;
  readonly textbookPdfPath: string;
  readonly freePepBookId?: string;
  readonly freePepBookTitle?: string;
  readonly freePepReaderUrl?: string;
  readonly freePepPdfUrl?: string;
  readonly units: readonly TextbookTreeUnitNode[];
}

export interface TextbookTreeEditionNode {
  readonly editionName: string;
  readonly publisher: string;
  readonly isGuangzhouDefault?: boolean;
  readonly isDefault?: boolean;
  readonly semesters: Partial<Readonly<Record<Semester, TextbookTreeSemesterNode>>>;
}

export interface TextbookTreeSubjectNode {
  readonly subject: SubjectId;
  readonly label: string;
  readonly editions: readonly TextbookTreeEditionNode[];
}

export interface TextbookTreeGradeNode {
  readonly grade: GradeNumber;
  readonly label: string;
  readonly stage?: StageId;
  readonly subjects: Partial<Readonly<Record<SubjectId, TextbookTreeSubjectNode>>>;
}

export interface FreePepTextbookTree {
  readonly stage?: string;
  readonly sourceRepo?: string;
  readonly repoUrl?: string;
  readonly readerBaseUrl?: string;
  readonly grades: readonly TextbookTreeGradeNode[];
}

export interface TextbookUnit {
  readonly id: string;
  readonly grade: GradeNumber;
  readonly semester: Semester;
  readonly subject: SubjectId;
  readonly unitNumber: number;
  readonly title: string;
  readonly focusTag: string;
  readonly editionName: string;
  readonly volumeLabel: string;
  readonly pageRange: string;
  readonly textbookPdfPath: string;
  readonly freePepBookId?: string;
  readonly freePepBookTitle?: string;
  readonly freePepReaderUrl?: string;
  readonly freePepPdfUrl?: string;
}

// 3. K12 知识点标签（goralcao/china-skill-taxonomy）
export interface KnowledgeTagMeta {
  readonly code: string;
  readonly label: string;
  readonly subject: SubjectId;
  readonly domain: string;
  readonly grades: readonly GradeNumber[];
  readonly tip: string;
}

// 4. 三段式通俗解析（RedSamerai/learning-content）
export interface StructuredExplanation {
  readonly keyPointHint: string;
  readonly stepByStep: string;
  readonly dailyExample: string;
}

// 2. 模块化 JSON 题库统一单题模型（wuwangzhang1216/congcong-school）
export interface ModularQuestionRecord {
  readonly id: string;
  readonly type: QuestionType;
  readonly difficulty: DifficultyLevel;
  readonly stem: string;
  readonly options?: readonly string[];
  readonly answer: string;
  readonly acceptedAnswers?: readonly string[];
  readonly explanation: StructuredExplanation;
  readonly knowledgeTag: string;
  readonly textbookPdfPath: string;
  readonly imageUrl?: string;
  readonly imageCaption?: string;
  readonly svgPreset?: string;
  readonly audioUrl?: string;
  readonly listeningText?: string;
  readonly speakingTarget?: string;
  readonly speakingPhonetic?: string;
}

export interface ModularQuestionPack {
  readonly packId: string;
  readonly grade: GradeNumber;
  readonly subject: SubjectId;
  readonly editionName: string;
  readonly units: Readonly<Record<string, readonly ModularQuestionRecord[]>>;
}

// 运行时完整题目对象（包含教材树上下文字段）
export interface QuestionItem extends ModularQuestionRecord {
  readonly grade: GradeNumber;
  readonly semester: Semester;
  readonly subject: SubjectId;
  readonly unitId: string;
  readonly unitTitle: string;
  readonly editionName: string;
  readonly volumeLabel: string;
  readonly pageRange: string;
  readonly freePepBookId?: string;
  readonly freePepBookTitle?: string;
  readonly freePepReaderUrl?: string;
  readonly freePepPdfUrl?: string;
  readonly isCustom?: boolean;
  readonly createdBy?: string;
  readonly createdByName?: string;
  readonly isPublic?: boolean;
  readonly createdAt?: string;
}

export interface QuizConfig {
  readonly grade: GradeNumber;
  readonly semester: Semester;
  readonly subject: SubjectId;
  readonly unitIds: readonly string[];
  readonly difficulty: DifficultyLevel;
  readonly count: 5 | 10 | 20;
  readonly mode: 'sync' | 'mistake-retry' | 'custom';
  readonly practiceMode?: PracticeMode;
  readonly isDailyChallenge?: boolean;
}

export interface QuizSession {
  readonly id: string;
  readonly config: QuizConfig;
  readonly questions: readonly QuestionItem[];
  readonly answers: Readonly<Record<string, string>>;
  readonly currentIndex: number;
  readonly startedAt: number;
  readonly elapsedSeconds: number;
  readonly submitted: boolean;
  readonly submittedAt?: number;
  readonly score?: number;
  readonly correctCount?: number;
  readonly practiceMode?: PracticeMode;
  readonly flaggedIds?: readonly string[];
  readonly checkedIds?: readonly string[];
}

export interface ExamRecord {
  readonly id: string;
  readonly createdAt: string;
  readonly grade: GradeNumber;
  readonly semester: Semester;
  readonly subject: SubjectId;
  readonly editionName: string;
  readonly volumeLabel: string;
  readonly unitTitles: readonly string[];
  readonly difficulty: DifficultyLevel;
  readonly mode: 'sync' | 'mistake-retry' | 'custom';
  readonly practiceMode?: PracticeMode;
  readonly isDailyChallenge?: boolean;
  readonly totalCount: number;
  readonly correctCount: number;
  readonly score: number;
  readonly durationSeconds: number;
  readonly items: readonly {
    readonly question: QuestionItem;
    readonly userAnswer: string;
    readonly isCorrect: boolean;
  }[];
}

export interface MistakeEntry {
  readonly questionId: string;
  readonly question: QuestionItem;
  readonly wrongCount: number;
  readonly lastWrongAnswer: string;
  readonly lastWrongAt: string;
  readonly mastered: boolean;
}

export interface ParentSettings {
  /** @deprecated plaintext PIN is never returned by the API; kept optional for local drafts */
  readonly pin?: string;
  /** True when server has a hashed PIN on file */
  readonly pinSet?: boolean;
  readonly pinEnabled?: boolean;
  readonly lockGrade: boolean;
  readonly defaultGrade: GradeNumber;
  readonly lockDifficulty: boolean;
  readonly defaultDifficulty: DifficultyLevel;
  readonly dailyGoalCount: 10 | 15 | 20 | 30;
}

export interface DailyAccuracyPoint
  extends Partial<Readonly<Record<SubjectId, number>>> {
  readonly dateLabel: string;
  readonly dayLabel: string;
  readonly overall: number;
  readonly count: number;
}

export interface UserAccount {
  readonly id: string;
  readonly username?: string;
  readonly isAuthenticated?: boolean;
  readonly name: string;
  readonly grade: GradeNumber;
  readonly avatarEmoji: string;
  readonly role: UserRole;
  readonly streakDays: number;
  readonly todayAnsweredCount: number;
  readonly lastPracticeDate: string;
  readonly parentSettings: ParentSettings;
  readonly records: readonly ExamRecord[];
  readonly mistakes: readonly MistakeEntry[];
  readonly weeklyTrend: readonly DailyAccuracyPoint[];
  /** Server sync revision; omit/0 for offline local drafts */
  readonly revision?: number;
  readonly updatedAt?: string | null;
}

export interface AdminUserSummary {
  readonly id: string;
  readonly username: string;
  readonly name: string;
  readonly grade: GradeNumber;
  readonly role: UserRole;
  readonly avatarEmoji: string;
  readonly disabled: boolean;
  readonly createdAt: string;
  readonly recordCount: number;
  readonly mistakeCount: number;
}

export interface AdminOverview {
  readonly totalUsers: number | null;
  readonly totalCustomQuestions: number;
  readonly totalRecords: number | null;
  readonly recentCustomCount: number;
  readonly userRole?: UserRole;
}

export interface UserSyncStatePayload {
  readonly streakDays: number;
  readonly todayAnsweredCount: number;
  readonly lastPracticeDate: string;
  readonly parentSettings: ParentSettings;
  readonly records: readonly ExamRecord[];
  readonly mistakes: readonly MistakeEntry[];
  readonly weeklyTrend: readonly DailyAccuracyPoint[];
  readonly revision?: number;
}
