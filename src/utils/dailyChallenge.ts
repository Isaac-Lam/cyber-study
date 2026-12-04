import type {
  ExamRecord,
  GradeNumber,
  MistakeEntry,
  QuestionItem,
  SubjectId,
} from '../types/study';
import { DAILY_CHALLENGE_UNIT_MARKER, extractRecordDateKey } from './stampLedger';

export const DAILY_CHALLENGE_DEFAULT_COUNT = 5;
export const DAILY_CHALLENGE_MAX_MISTAKES = 2;

export interface DailyChallengeInput {
  readonly dateKey: string;
  readonly grade: GradeNumber;
  readonly pool: readonly QuestionItem[];
  readonly mistakes?: readonly MistakeEntry[];
  readonly targetCount?: number;
  readonly maxMistakes?: number;
}

export interface DailyChallengeSelection {
  readonly dateKey: string;
  readonly grade: GradeNumber;
  readonly questions: readonly QuestionItem[];
  readonly mistakeQuestionIds: readonly string[];
  readonly mistakeCount: number;
  readonly freshCount: number;
  readonly subjects: readonly SubjectId[];
}

export interface DailyChallengeCompletionInput {
  readonly records: readonly ExamRecord[];
  readonly todayKey: string;
  readonly todayAnsweredCount: number;
  readonly lastPracticeDate?: string;
  readonly dailyGoal: number;
  readonly selection: DailyChallengeSelection;
}

function hashStringToSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function deterministicShuffle<T>(
  items: readonly T[],
  keyOf: (item: T) => string,
  seed: number
): T[] {
  const sorted = [...items].sort((a, b) => keyOf(a).localeCompare(keyOf(b)));
  const rand = mulberry32(seed);
  for (let i = sorted.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [sorted[i], sorted[j]] = [sorted[j], sorted[i]];
  }
  return sorted;
}

function normalizeStemKey(question: QuestionItem): string {
  const stem = question.stem
    .normalize('NFKC')
    .replace(/\s+/g, '')
    .replace(/[。.!?！？]+$/g, '')
    .toLowerCase();
  return `${question.subject}::${stem}`;
}

/**
 * Deterministic daily 5-question micro-challenge picker.
 * - Same (dateKey, grade) produces stable reproducible results regardless of pool ordering.
 * - Prioritizes up to `maxMistakes` (default 2) unmastered mistakes (same-grade first).
 * - Fills remaining slots from the loaded grade pool with cross-subject balance and deduplication.
 * - Degrades safely on small or empty pools.
 */
export function buildDailyChallenge(
  input: DailyChallengeInput
): DailyChallengeSelection {
  const targetCount = Math.max(
    0,
    Math.floor(input.targetCount ?? DAILY_CHALLENGE_DEFAULT_COUNT)
  );
  const maxMistakes = Math.min(
    targetCount,
    Math.max(0, Math.floor(input.maxMistakes ?? DAILY_CHALLENGE_MAX_MISTAKES))
  );

  const seed = hashStringToSeed(`cyber-study:daily:${input.dateKey}:g${input.grade}`);
  const picked: QuestionItem[] = [];
  const mistakeQuestionIds: string[] = [];
  const seenIds = new Set<string>();
  const seenStems = new Set<string>();

  const tryPush = (q: QuestionItem, fromMistake: boolean): boolean => {
    if (picked.length >= targetCount) return false;
    if (seenIds.has(q.id)) return false;
    const stemKey = normalizeStemKey(q);
    if (seenStems.has(stemKey)) return false;
    seenIds.add(q.id);
    seenStems.add(stemKey);
    picked.push(q);
    if (fromMistake) {
      mistakeQuestionIds.push(q.id);
    }
    return true;
  };

  // 1. Prioritize unmastered mistakes (same grade first, then other grades)
  const unmastered = (input.mistakes ?? []).filter(
    (m) => !m.mastered && Boolean(m.question?.id)
  );
  const sameGradeMistakes = deterministicShuffle(
    unmastered.filter((m) => m.question.grade === input.grade),
    (m) => m.question.id,
    seed ^ 0x9e3779b9
  );
  const otherGradeMistakes = deterministicShuffle(
    unmastered.filter((m) => m.question.grade !== input.grade),
    (m) => m.question.id,
    seed ^ 0x85ebca6b
  );

  for (const entry of [...sameGradeMistakes, ...otherGradeMistakes]) {
    if (mistakeQuestionIds.length >= maxMistakes) break;
    tryPush(entry.question, true);
  }

  // 2. Fill remaining slots from current grade pool with subject diversity (round-robin)
  const gradePool = input.pool.filter((q) => q.grade === input.grade);
  const fallbackPool = input.pool.filter((q) => q.grade !== input.grade);

  const pickWithSubjectSpread = (
    candidates: readonly QuestionItem[],
    roundSeed: number
  ) => {
    if (picked.length >= targetCount || candidates.length === 0) return;

    const bySubject = new Map<SubjectId, QuestionItem[]>();
    for (const q of candidates) {
      const list = bySubject.get(q.subject);
      if (list) list.push(q);
      else bySubject.set(q.subject, [q]);
    }

    const subjectOrder = deterministicShuffle(
      Array.from(bySubject.keys()),
      (s) => s,
      roundSeed ^ 0xc2b2ae35
    );

    const shuffledBuckets = new Map<SubjectId, QuestionItem[]>();
    for (const subject of subjectOrder) {
      const bucket = bySubject.get(subject) ?? [];
      shuffledBuckets.set(
        subject,
        deterministicShuffle(
          bucket,
          (q) => q.id,
          hashStringToSeed(`${roundSeed}:${subject}`)
        )
      );
    }

    let madeProgress = true;
    while (picked.length < targetCount && madeProgress) {
      madeProgress = false;
      for (const subject of subjectOrder) {
        if (picked.length >= targetCount) break;
        const bucket = shuffledBuckets.get(subject);
        if (!bucket || bucket.length === 0) continue;
        while (bucket.length > 0) {
          const candidate = bucket.shift();
          if (candidate && tryPush(candidate, false)) {
            madeProgress = true;
            break;
          }
        }
      }
    }
  };

  pickWithSubjectSpread(gradePool, seed);
  if (picked.length < targetCount && fallbackPool.length > 0) {
    pickWithSubjectSpread(fallbackPool, seed ^ 0x27d4eb2d);
  }

  const subjects = Array.from(new Set(picked.map((q) => q.subject)));

  return {
    dateKey: input.dateKey,
    grade: input.grade,
    questions: picked,
    mistakeQuestionIds,
    mistakeCount: mistakeQuestionIds.length,
    freshCount: picked.length - mistakeQuestionIds.length,
    subjects,
  };
}

/**
 * Checks whether the student has completed today's 5-question challenge or reached their daily goal.
 */
export function hasCompletedDailyChallengeToday(
  input: DailyChallengeCompletionInput
): boolean {
  const goal = Math.max(1, Math.floor(input.dailyGoal));
  const isStaleCounter =
    typeof input.lastPracticeDate === 'string' &&
    input.lastPracticeDate.length > 0 &&
    input.lastPracticeDate !== input.todayKey;
  if (!isStaleCounter && input.todayAnsweredCount >= goal) return true;

  const selectedIds = new Set(input.selection.questions.map((q) => q.id));
  let todayRecordQuestions = 0;

  for (const record of input.records) {
    const recDateKey = extractRecordDateKey(record.createdAt);
    if (recDateKey !== input.todayKey) continue;

    todayRecordQuestions += Math.max(0, record.totalCount);

    if (
      record.isDailyChallenge === true ||
      (Array.isArray(record.unitTitles) &&
        record.unitTitles.includes(DAILY_CHALLENGE_UNIT_MARKER))
    ) {
      return true;
    }

    if (selectedIds.size > 0 && record.items.length >= selectedIds.size) {
      const recordIds = new Set(record.items.map((item) => item.question.id));
      let matched = 0;
      for (const id of selectedIds) {
        if (recordIds.has(id)) matched += 1;
      }
      if (matched === selectedIds.size) {
        return true;
      }
    }
  }

  return todayRecordQuestions >= goal;
}
