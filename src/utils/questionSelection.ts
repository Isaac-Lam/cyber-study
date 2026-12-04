import type { ExamRecord, QuestionItem } from '../types/study';

export type RandomSource = () => number;

export interface QuestionHistoryEntry {
  readonly id: string;
  readonly dedupeKey?: string;
}

export interface QuestionHistoryRank {
  /** 0 = most recently seen; larger index = seen longer ago; absent = never seen. */
  readonly idRecency: ReadonlyMap<string, number>;
  /** 0 = most recently seen normalized stem; absent = never seen. */
  readonly stemRecency: ReadonlyMap<string, number>;
}

export interface QuestionSelectionOptions {
  /** Persisted recent draw history (most recent first). */
  readonly recentHistory?: readonly QuestionHistoryEntry[];
  /** Submitted exam records (newest first). */
  readonly records?: readonly ExamRecord[];
  /** Questions currently in an active or just-finished session (highest avoidance). */
  readonly activeQuestions?: readonly QuestionItem[];
  /** Number of most recent history entries treated as "in cooldown". Defaults to max(count * 2, 10). */
  readonly cooldownWindow?: number;
  /** Optional deterministic RNG for testing. */
  readonly rng?: RandomSource;
}

export const MAX_RECENT_QUESTION_HISTORY = 200;

/**
 * Canonicalize a question stem so cosmetically different copies
 * (different `【...】` unit prefixes, full-width vs half-width chars,
 * whitespace, or `?` vs `____` blanks) collapse to the same key.
 */
export function normalizeQuestionStem(stem: string): string {
  return stem
    .normalize('NFKC')
    .toLowerCase()
    .replace(/【[^】]{1,30}】/gu, '')
    .replace(/[\s，。！？、；：“”‘’（）()_[\]"'?!.,:;—\-·]+/gu, '');
}

export function buildQuestionDedupeKey(
  question: Pick<QuestionItem, 'id' | 'subject' | 'stem'>
): string {
  const normalized = normalizeQuestionStem(question.stem ?? '');
  if (!normalized) {
    return `id::${question.id}`;
  }
  return `${question.subject}::${normalized}`;
}

export function shuffleWithRng<T>(
  items: readonly T[],
  rng: RandomSource = Math.random
): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const raw = rng();
    const clamped = Number.isFinite(raw) ? Math.min(0.9999999999, Math.max(0, raw)) : 0;
    const j = Math.floor(clamped * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function dedupeQuestionsById<T extends Pick<QuestionItem, 'id'>>(
  items: readonly T[]
): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const item of items) {
    if (!item?.id || seen.has(item.id)) continue;
    seen.add(item.id);
    result.push(item);
  }
  return result;
}

export function dedupeQuestionsByStem<
  T extends Pick<QuestionItem, 'id' | 'subject' | 'stem'>,
>(items: readonly T[]): T[] {
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();
  const result: T[] = [];
  for (const item of items) {
    if (!item?.id || seenIds.has(item.id)) continue;
    const key = buildQuestionDedupeKey(item);
    if (seenKeys.has(key)) continue;
    seenIds.add(item.id);
    seenKeys.add(key);
    result.push(item);
  }
  return result;
}

export function toQuestionHistoryEntries(
  questions: readonly Pick<QuestionItem, 'id' | 'subject' | 'stem'>[]
): QuestionHistoryEntry[] {
  return dedupeQuestionsById(questions).map((q) => ({
    id: q.id,
    dedupeKey: buildQuestionDedupeKey(q),
  }));
}

/**
 * Prepend newly drawn questions to an account's recent history (most recent first),
 * deduplicating by `id` and keeping at most `maxSize` entries.
 */
export function mergeQuestionHistory(
  drawn: readonly QuestionHistoryEntry[],
  existing: readonly QuestionHistoryEntry[] = [],
  maxSize: number = MAX_RECENT_QUESTION_HISTORY
): QuestionHistoryEntry[] {
  const limit = Math.max(0, Math.floor(maxSize));
  if (limit === 0) return [];

  const seenIds = new Set<string>();
  const merged: QuestionHistoryEntry[] = [];

  for (const entry of [...drawn, ...existing]) {
    if (!entry?.id || seenIds.has(entry.id)) continue;
    seenIds.add(entry.id);
    merged.push({
      id: entry.id,
      ...(entry.dedupeKey ? { dedupeKey: entry.dedupeKey } : {}),
    });
    if (merged.length >= limit) break;
  }

  return merged;
}

/**
 * Build a recency lookup from active questions (highest recency), persisted draw history,
 * and submitted exam records (newest first).
 */
export function buildQuestionHistoryRank(
  options: Pick<
    QuestionSelectionOptions,
    'recentHistory' | 'records' | 'activeQuestions'
  > = {}
): QuestionHistoryRank {
  const idRecency = new Map<string, number>();
  const stemRecency = new Map<string, number>();
  let rank = 0;

  const recordEntry = (id: string, dedupeKey?: string) => {
    if (!id) return;
    let recorded = false;
    if (!idRecency.has(id)) {
      idRecency.set(id, rank);
      recorded = true;
    }
    if (dedupeKey && !stemRecency.has(dedupeKey)) {
      stemRecency.set(dedupeKey, rank);
      recorded = true;
    }
    if (recorded) rank += 1;
  };

  if (options.activeQuestions) {
    for (const q of options.activeQuestions) {
      recordEntry(q.id, buildQuestionDedupeKey(q));
    }
  }

  if (options.recentHistory) {
    for (const entry of options.recentHistory) {
      recordEntry(entry.id, entry.dedupeKey);
    }
  }

  if (options.records) {
    for (const rec of options.records) {
      for (const item of rec.items) {
        if (!item?.question) continue;
        recordEntry(item.question.id, buildQuestionDedupeKey(item.question));
      }
    }
  }

  return { idRecency, stemRecency };
}

/**
 * Returns the most recent (smallest) rank index for a question across its ID and
 * normalized stem, or `null` if the question has never been seen.
 */
export function getQuestionRecency(
  question: Pick<QuestionItem, 'id' | 'subject' | 'stem'>,
  historyRank: QuestionHistoryRank
): number | null {
  const byId = historyRank.idRecency.get(question.id);
  const byStem = historyRank.stemRecency.get(buildQuestionDedupeKey(question));
  if (byId === undefined && byStem === undefined) return null;
  if (byId === undefined) return byStem ?? null;
  if (byStem === undefined) return byId;
  return Math.min(byId, byStem);
}

interface PartitionedCandidates {
  readonly unseen: QuestionItem[];
  readonly cooledDown: QuestionItem[];
  readonly inCooldown: QuestionItem[];
}

function sortByOldestFirst(
  items: readonly QuestionItem[],
  historyRank: QuestionHistoryRank,
  rng: RandomSource
): QuestionItem[] {
  // Shuffle first so items with equal recency are randomized, then sort oldest (highest rank) first.
  return shuffleWithRng(items, rng).sort((a, b) => {
    const ra = getQuestionRecency(a, historyRank) ?? Number.MAX_SAFE_INTEGER;
    const rb = getQuestionRecency(b, historyRank) ?? Number.MAX_SAFE_INTEGER;
    return rb - ra;
  });
}

function partitionCandidates(
  list: readonly QuestionItem[],
  historyRank: QuestionHistoryRank,
  cooldownWindow: number,
  rng: RandomSource,
  preferUnseenCustom: boolean
): PartitionedCandidates {
  const unseenCustom: QuestionItem[] = [];
  const unseenBuiltin: QuestionItem[] = [];
  const cooledDown: QuestionItem[] = [];
  const inCooldown: QuestionItem[] = [];

  for (const item of list) {
    const recency = getQuestionRecency(item, historyRank);
    if (recency === null) {
      if (preferUnseenCustom && item.isCustom) {
        unseenCustom.push(item);
      } else {
        unseenBuiltin.push(item);
      }
    } else if (recency >= cooldownWindow) {
      cooledDown.push(item);
    } else {
      inCooldown.push(item);
    }
  }

  return {
    unseen: preferUnseenCustom
      ? [...shuffleWithRng(unseenCustom, rng), ...shuffleWithRng(unseenBuiltin, rng)]
      : shuffleWithRng(unseenBuiltin, rng),
    cooledDown: sortByOldestFirst(cooledDown, historyRank, rng),
    inCooldown: sortByOldestFirst(inCooldown, historyRank, rng),
  };
}

/**
 * Pick up to `count` unique questions from a flat candidate pool, prioritizing:
 * 1) Never-seen questions (shuffled),
 * 2) Cooled-down questions outside `cooldownWindow` (oldest seen first),
 * 3) Remaining recently-seen questions (oldest seen first).
 *
 * Guarantees zero duplicate IDs and zero duplicate normalized stems in the result,
 * and degrades gracefully when fewer than `count` unique questions exist.
 */
export function selectQuestionsWithHistory(
  pool: readonly QuestionItem[],
  count: number,
  options: QuestionSelectionOptions = {}
): QuestionItem[] {
  const target = Math.max(0, Math.floor(count));
  if (target === 0 || pool.length === 0) return [];

  const rng = options.rng ?? Math.random;
  const cooldownWindow = Math.max(
    0,
    Math.floor(options.cooldownWindow ?? Math.max(target * 2, 10))
  );
  const historyRank = buildQuestionHistoryRank(options);
  const partitioned = partitionCandidates(pool, historyRank, cooldownWindow, rng, false);

  const picked: QuestionItem[] = [];
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();

  const takeFrom = (candidates: readonly QuestionItem[]) => {
    for (const item of candidates) {
      if (picked.length >= target) break;
      if (!item?.id || seenIds.has(item.id)) continue;
      const key = buildQuestionDedupeKey(item);
      if (seenKeys.has(key)) continue;
      seenIds.add(item.id);
      seenKeys.add(key);
      picked.push(item);
    }
  };

  takeFrom(partitioned.unseen);
  takeFrom(partitioned.cooledDown);
  takeFrom(partitioned.inCooldown);

  return picked;
}

/**
 * Tiered quiz generator selector (`tier1` = selected units & difficulty,
 * `tier2` = selected units & other difficulties, `tier3` = same grade/subject fallback).
 *
 * Priority order balances unit relevance with freshness & cooldown:
 * 1) Unseen in tier1 (unseen custom shuffled ahead of unseen builtin)
 * 2) Unseen in tier2
 * 3) Cooled-down in tier1 -> tier2 (outside cooldown window, oldest first)
 * 4) Unseen in tier3 (avoids immediately repeating just-finished questions on small units)
 * 5) Remaining in-cooldown tier1 -> tier2 -> cooled-down/in-cooldown tier3 (oldest first)
 *
 * Never pads a quiz with duplicate IDs or duplicate normalized stems.
 */
export function selectTieredQuizQuestions(
  tiers: {
    readonly tier1: readonly QuestionItem[];
    readonly tier2: readonly QuestionItem[];
    readonly tier3: readonly QuestionItem[];
  },
  count: number,
  options: QuestionSelectionOptions = {}
): QuestionItem[] {
  const target = Math.max(0, Math.floor(count));
  if (target === 0) return [];

  const rng = options.rng ?? Math.random;
  const cooldownWindow = Math.max(
    0,
    Math.floor(options.cooldownWindow ?? Math.max(target * 2, 10))
  );
  const historyRank = buildQuestionHistoryRank(options);

  const p1 = partitionCandidates(tiers.tier1, historyRank, cooldownWindow, rng, true);
  const p2 = partitionCandidates(tiers.tier2, historyRank, cooldownWindow, rng, true);
  const p3 = partitionCandidates(tiers.tier3, historyRank, cooldownWindow, rng, true);

  const picked: QuestionItem[] = [];
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();

  const takeFrom = (candidates: readonly QuestionItem[]) => {
    for (const item of candidates) {
      if (picked.length >= target) break;
      if (!item?.id || seenIds.has(item.id)) continue;
      const key = buildQuestionDedupeKey(item);
      if (seenKeys.has(key)) continue;
      seenIds.add(item.id);
      seenKeys.add(key);
      picked.push(item);
    }
  };

  // Stage 1: Fresh unseen questions from selected units
  takeFrom(p1.unseen);
  takeFrom(p2.unseen);

  // Stage 2: Cooled-down questions from selected units (oldest first)
  takeFrom(p1.cooledDown);
  takeFrom(p2.cooledDown);

  // Stage 3: Fresh unseen questions from other units in the same grade & subject
  takeFrom(p3.unseen);

  // Stage 4: Graceful fallback — oldest seen questions from selected units, then tier3
  takeFrom(p1.inCooldown);
  takeFrom(p2.inCooldown);
  takeFrom(p3.cooledDown);
  takeFrom(p3.inCooldown);

  return picked;
}
