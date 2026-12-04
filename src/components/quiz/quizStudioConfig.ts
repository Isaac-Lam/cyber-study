import type { PracticeMode, QuestionItem, SubjectId } from '../../types/study';
import { checkQuestionAnswer } from '../../data/questionBank';
import { stripOptionPrefix } from '../../utils/optionText';

export type QuizFontScale = 'standard' | 'large' | 'xlarge';
export type QuizReviewFilter = 'all' | 'wrong' | 'flagged';
export type ScratchTool = 'pencil' | 'red' | 'eraser';
export type ScratchPaper = 'grid' | 'dot';

/** A scratchpad stroke. Points are stored in logical CSS pixels and scaled isotropically if the viewport shrinks. */
export interface ScratchStroke {
  readonly tool: ScratchTool;
  readonly points: readonly (readonly [number, number])[];
}

export const FONT_SCALE_STORAGE_KEY = 'gz_quiz_font_scale_v1';
export const SCRATCH_WIDTH_STORAGE_KEY = 'gz_quiz_scratch_width_v1';

export const FONT_SCALE_OPTIONS: readonly {
  readonly id: QuizFontScale;
  readonly label: string;
}[] = [
  { id: 'standard', label: '标准' },
  { id: 'large', label: '大号' },
  { id: 'xlarge', label: '护眼特大' },
];

export interface FontScaleStyle {
  readonly stem: string;
  readonly option: string;
  readonly input: string;
  readonly optionMinHeight: string;
}

export const FONT_SCALE_STYLES: Readonly<Record<QuizFontScale, FontScaleStyle>> = {
  standard: {
    stem: 'text-lg md:text-[20px] leading-[1.75]',
    option: 'text-[15px] md:text-base',
    input: 'text-lg',
    optionMinHeight: 'min-h-[54px]',
  },
  large: {
    stem: 'text-2xl md:text-[26px] leading-[1.85]',
    option: 'text-xl md:text-[22px]',
    input: 'text-2xl',
    optionMinHeight: 'min-h-[66px]',
  },
  xlarge: {
    stem: 'text-3xl md:text-[34px] leading-[2] tracking-wide',
    option: 'text-2xl md:text-[28px] tracking-wide',
    input: 'text-3xl',
    optionMinHeight: 'min-h-[80px]',
  },
};

export const PRACTICE_MODE_OPTIONS: readonly {
  readonly id: PracticeMode;
  readonly label: string;
  readonly hint: string;
}[] = [
  { id: 'instant', label: '即时批改练', hint: '每题作答后立刻红笔批改并查看三步解析' },
  { id: 'exam', label: '全卷模拟考', hint: '整卷作答并计时，交卷后教师红笔统一批改' },
];

export function readStoredFontScale(): QuizFontScale {
  try {
    const raw = window.localStorage.getItem(FONT_SCALE_STORAGE_KEY);
    if (raw === 'standard' || raw === 'large' || raw === 'xlarge') return raw;
  } catch {
    // Ignore storage errors
  }
  return 'standard';
}

export function readStoredScratchWidthMode(): 'wide' | 'expanded' {
  try {
    const raw = window.localStorage.getItem(SCRATCH_WIDTH_STORAGE_KEY);
    if (raw === 'wide' || raw === 'expanded') return raw;
  } catch {
    // Ignore storage errors
  }
  return 'wide';
}

export function getSpeechLang(subject: SubjectId): string {
  return subject === 'english' ? 'en-US' : 'zh-CN';
}

export function buildSpeechText(question: QuestionItem): string {
  const parts: string[] = [question.stem];
  if (question.type === 'single' && question.options) {
    question.options.forEach((opt, idx) => {
      parts.push(`${String.fromCharCode(65 + idx)}. ${stripOptionPrefix(opt)}`);
    });
  }
  return parts.join('。 ');
}

export interface StreakSummary {
  readonly current: number;
  readonly best: number;
  /** Running streak length at the moment each question was checked (0 = wrong). */
  readonly runAtCheck: Readonly<Record<string, number>>;
}

export function computeStreakSummary(
  questions: readonly QuestionItem[],
  answers: Readonly<Record<string, string>>,
  checkedIds: readonly string[]
): StreakSummary {
  const byId = new Map(questions.map((q) => [q.id, q] as const));
  const runAtCheck: Record<string, number> = {};
  let run = 0;
  let best = 0;
  for (const id of checkedIds) {
    const q = byId.get(id);
    if (!q) continue;
    if (checkQuestionAnswer(q, answers[id] ?? '')) {
      run += 1;
      best = Math.max(best, run);
      runAtCheck[id] = run;
    } else {
      run = 0;
      runAtCheck[id] = 0;
    }
  }
  return { current: run, best, runAtCheck };
}
