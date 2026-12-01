import type { QuestionItem } from '../types/study';

function normalizedStem(stem: string): string {
  return stem.normalize('NFKC').replace(/\s+/g, '').replace(/[。.!?！？]+$/, '').toLowerCase();
}

export function createSimilarQuestionLookup(
  pool: readonly QuestionItem[],
  attemptedIds: ReadonlySet<string>
) {
  const units = new Map<string, QuestionItem[]>();
  for (const question of pool) {
    const group = units.get(question.unitId);
    if (group) group.push(question);
    else units.set(question.unitId, [question]);
  }

  return (source: QuestionItem): readonly QuestionItem[] => {
    if (!source.unitId || !source.knowledgeTag?.trim()) return [];
    const stem = normalizedStem(source.stem);
    const matches = (units.get(source.unitId) ?? []).filter((candidate) =>
      candidate.grade === source.grade &&
      candidate.semester === source.semester &&
      candidate.subject === source.subject &&
      candidate.knowledgeTag === source.knowledgeTag &&
      candidate.id !== source.id &&
      normalizedStem(candidate.stem) !== stem
    );
    const unseen = matches.filter((candidate) => !attemptedIds.has(candidate.id));
    return unseen.length > 0 ? unseen : matches;
  };
}
