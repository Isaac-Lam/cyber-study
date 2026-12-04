import type { QuestionItem } from '../types/study';
import {
  buildQuestionDedupeKey,
  getQuestionRecency,
  normalizeQuestionStem,
  shuffleWithRng,
  type QuestionHistoryRank,
  type RandomSource,
} from './questionSelection';

export function createSimilarQuestionLookup(
  pool: readonly QuestionItem[],
  attemptedIds: ReadonlySet<string>,
  historyRank?: QuestionHistoryRank
) {
  const units = new Map<string, QuestionItem[]>();
  for (const question of pool) {
    const group = units.get(question.unitId);
    if (group) group.push(question);
    else units.set(question.unitId, [question]);
  }

  return (source: QuestionItem): readonly QuestionItem[] => {
    if (!source.unitId || !source.knowledgeTag?.trim()) return [];
    const sourceStem = normalizeQuestionStem(source.stem);
    const seenIds = new Set<string>([source.id]);
    const seenKeys = new Set<string>();
    if (sourceStem) {
      seenKeys.add(`${source.subject}::${sourceStem}`);
    }

    const matches: QuestionItem[] = [];
    for (const candidate of units.get(source.unitId) ?? []) {
      if (
        candidate.grade !== source.grade ||
        candidate.semester !== source.semester ||
        candidate.subject !== source.subject ||
        candidate.knowledgeTag !== source.knowledgeTag ||
        seenIds.has(candidate.id)
      ) {
        continue;
      }
      const key = buildQuestionDedupeKey(candidate);
      if (seenKeys.has(key)) continue;
      seenIds.add(candidate.id);
      seenKeys.add(key);
      matches.push(candidate);
    }

    const isAttempted = (candidate: QuestionItem) =>
      attemptedIds.has(candidate.id) ||
      (historyRank ? getQuestionRecency(candidate, historyRank) !== null : false);

    const unseen = matches.filter((candidate) => !isAttempted(candidate));
    if (unseen.length > 0) return unseen;

    if (historyRank) {
      return [...matches].sort((a, b) => {
        const ra = getQuestionRecency(a, historyRank) ?? Number.MAX_SAFE_INTEGER;
        const rb = getQuestionRecency(b, historyRank) ?? Number.MAX_SAFE_INTEGER;
        return rb - ra;
      });
    }

    return matches;
  };
}

/**
 * Pick one similar question from pre-filtered candidates, favoring unseen or
 * least-recently-seen items while avoiding deterministic lock-in among ties.
 */
export function pickSimilarQuestion(
  candidates: readonly QuestionItem[],
  historyRank?: QuestionHistoryRank,
  rng: RandomSource = Math.random
): QuestionItem | null {
  if (candidates.length === 0) return null;
  if (!historyRank) {
    return shuffleWithRng(candidates, rng)[0] ?? null;
  }

  const unseen = candidates.filter((c) => getQuestionRecency(c, historyRank) === null);
  if (unseen.length > 0) {
    return shuffleWithRng(unseen, rng)[0] ?? null;
  }

  let oldestRecency = -1;
  for (const candidate of candidates) {
    const r = getQuestionRecency(candidate, historyRank) ?? Number.MAX_SAFE_INTEGER;
    if (r > oldestRecency) oldestRecency = r;
  }
  const oldestBand = candidates.filter(
    (c) => (getQuestionRecency(c, historyRank) ?? Number.MAX_SAFE_INTEGER) === oldestRecency
  );
  return shuffleWithRng(oldestBand, rng)[0] ?? null;
}
