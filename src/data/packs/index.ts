import { getUnitById } from '../curriculumData';
import type { GradeNumber, ModularQuestionPack, QuestionItem } from '../../types/study';

const GRADE_PACK_LOADERS: Readonly<
  Record<GradeNumber, () => Promise<readonly ModularQuestionPack[]>>
> = {
  1: async () => {
    const [zh, ma, mo, sc] = await Promise.all([
      import('./g1-chinese.json'),
      import('./g1-math.json'),
      import('./g1-morality.json'),
      import('./g1-science.json'),
    ]);
    return [zh.default, ma.default, mo.default, sc.default] as unknown as readonly ModularQuestionPack[];
  },
  2: async () => {
    const [zh, ma, mo, sc] = await Promise.all([
      import('./g2-chinese.json'),
      import('./g2-math.json'),
      import('./g2-morality.json'),
      import('./g2-science.json'),
    ]);
    return [zh.default, ma.default, mo.default, sc.default] as unknown as readonly ModularQuestionPack[];
  },
  3: async () => {
    const [zh, ma, en, mo, sc] = await Promise.all([
      import('./g3-chinese.json'),
      import('./g3-math.json'),
      import('./g3-english.json'),
      import('./g3-morality.json'),
      import('./g3-science.json'),
    ]);
    return [zh.default, ma.default, en.default, mo.default, sc.default] as unknown as readonly ModularQuestionPack[];
  },
  4: async () => {
    const [zh, ma, en, mo, sc] = await Promise.all([
      import('./g4-chinese.json'),
      import('./g4-math.json'),
      import('./g4-english.json'),
      import('./g4-morality.json'),
      import('./g4-science.json'),
    ]);
    return [zh.default, ma.default, en.default, mo.default, sc.default] as unknown as readonly ModularQuestionPack[];
  },
  5: async () => {
    const [zh, ma, en, mo, sc] = await Promise.all([
      import('./g5-chinese.json'),
      import('./g5-math.json'),
      import('./g5-english.json'),
      import('./g5-morality.json'),
      import('./g5-science.json'),
    ]);
    return [zh.default, ma.default, en.default, mo.default, sc.default] as unknown as readonly ModularQuestionPack[];
  },
  6: async () => {
    const [zh, ma, en, mo, sc] = await Promise.all([
      import('./g6-chinese.json'),
      import('./g6-math.json'),
      import('./g6-english.json'),
      import('./g6-morality.json'),
      import('./g6-science.json'),
    ]);
    return [zh.default, ma.default, en.default, mo.default, sc.default] as unknown as readonly ModularQuestionPack[];
  },
  7: async () => {
    const [zh, ma, en, mo, hi, ge, bi] = await Promise.all([
      import('./g7-chinese.json'),
      import('./g7-math.json'),
      import('./g7-english.json'),
      import('./g7-morality.json'),
      import('./g7-history.json'),
      import('./g7-geography.json'),
      import('./g7-biology.json'),
    ]);
    return [zh.default, ma.default, en.default, mo.default, hi.default, ge.default, bi.default] as unknown as readonly ModularQuestionPack[];
  },
  8: async () => {
    const [zh, ma, en, mo, hi, ge, bi, ph] = await Promise.all([
      import('./g8-chinese.json'),
      import('./g8-math.json'),
      import('./g8-english.json'),
      import('./g8-morality.json'),
      import('./g8-history.json'),
      import('./g8-geography.json'),
      import('./g8-biology.json'),
      import('./g8-physics.json'),
    ]);
    return [zh.default, ma.default, en.default, mo.default, hi.default, ge.default, bi.default, ph.default] as unknown as readonly ModularQuestionPack[];
  },
  9: async () => {
    const [zh, ma, en, mo, hi, ph, chm] = await Promise.all([
      import('./g9-chinese.json'),
      import('./g9-math.json'),
      import('./g9-english.json'),
      import('./g9-morality.json'),
      import('./g9-history.json'),
      import('./g9-physics.json'),
      import('./g9-chemistry.json'),
    ]);
    return [zh.default, ma.default, en.default, mo.default, hi.default, ph.default, chm.default] as unknown as readonly ModularQuestionPack[];
  },
};

const gradePackCache = new Map<GradeNumber, readonly ModularQuestionPack[]>();
const gradePackPending = new Map<GradeNumber, Promise<readonly ModularQuestionPack[]>>();

/** Dynamically loads and caches the subject question packs for a single grade on demand. */
export async function loadGradePacks(
  grade: GradeNumber
): Promise<readonly ModularQuestionPack[]> {
  const cached = gradePackCache.get(grade);
  if (cached) return cached;

  const inflight = gradePackPending.get(grade);
  if (inflight) return inflight;

  const promise = GRADE_PACK_LOADERS[grade]().then((packs) => {
    gradePackCache.set(grade, packs);
    gradePackPending.delete(grade);
    return packs;
  });
  gradePackPending.set(grade, promise);
  return promise;
}

export async function ensureGradePacksLoaded(
  grade: GradeNumber
): Promise<readonly ModularQuestionPack[]> {
  return loadGradePacks(grade);
}

export function getLoadedGradePacks(
  grade: GradeNumber
): readonly ModularQuestionPack[] {
  return gradePackCache.get(grade) ?? [];
}

export function hydrateQuestionPack(
  pack: ModularQuestionPack,
  isCustom = false
): readonly QuestionItem[] {
  const items: QuestionItem[] = [];

  for (const [unitId, records] of Object.entries(pack.units)) {
    const unit = getUnitById(unitId);
    if (!unit) continue;

    for (const rec of records) {
      const textbookPdfPath = rec.textbookPdfPath || unit.textbookPdfPath;
      items.push({
        ...rec,
        grade: unit.grade,
        semester: unit.semester,
        subject: unit.subject,
        unitId: unit.id,
        unitTitle: unit.title,
        editionName: unit.editionName,
        volumeLabel: unit.volumeLabel,
        pageRange: unit.pageRange,
        textbookPdfPath,
        freePepBookId: unit.freePepBookId,
        freePepBookTitle: unit.freePepBookTitle,
        freePepReaderUrl: unit.freePepReaderUrl,
        freePepPdfUrl: unit.freePepPdfUrl,
        isCustom,
      });
    }
  }

  return items;
}
