import { buildChinaTextbookUrl, getUnitById } from '../curriculumData';
import type { GradeNumber, ModularQuestionPack, QuestionItem } from '../../types/study';

const GRADE_PACK_LOADERS: Readonly<
  Record<GradeNumber, () => Promise<readonly ModularQuestionPack[]>>
> = {
  1: async () => {
    const [zh, ma, en] = await Promise.all([
      import('./g1-chinese.json'),
      import('./g1-math.json'),
      import('./g1-english.json'),
    ]);
    return [zh.default, ma.default, en.default] as unknown as readonly ModularQuestionPack[];
  },
  2: async () => {
    const [zh, ma, en] = await Promise.all([
      import('./g2-chinese.json'),
      import('./g2-math.json'),
      import('./g2-english.json'),
    ]);
    return [zh.default, ma.default, en.default] as unknown as readonly ModularQuestionPack[];
  },
  3: async () => {
    const [zh, ma, en] = await Promise.all([
      import('./g3-chinese.json'),
      import('./g3-math.json'),
      import('./g3-english.json'),
    ]);
    return [zh.default, ma.default, en.default] as unknown as readonly ModularQuestionPack[];
  },
  4: async () => {
    const [zh, ma, en] = await Promise.all([
      import('./g4-chinese.json'),
      import('./g4-math.json'),
      import('./g4-english.json'),
    ]);
    return [zh.default, ma.default, en.default] as unknown as readonly ModularQuestionPack[];
  },
  5: async () => {
    const [zh, ma, en] = await Promise.all([
      import('./g5-chinese.json'),
      import('./g5-math.json'),
      import('./g5-english.json'),
    ]);
    return [zh.default, ma.default, en.default] as unknown as readonly ModularQuestionPack[];
  },
  6: async () => {
    const [zh, ma, en] = await Promise.all([
      import('./g6-chinese.json'),
      import('./g6-math.json'),
      import('./g6-english.json'),
    ]);
    return [zh.default, ma.default, en.default] as unknown as readonly ModularQuestionPack[];
  },
};

/** Dynamically loads the 3 subject question packs for a single grade on demand. */
export async function loadGradePacks(
  grade: GradeNumber
): Promise<readonly ModularQuestionPack[]> {
  return GRADE_PACK_LOADERS[grade]();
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
        chinaTextbookPath: textbookPdfPath,
        chinaTextbookUrl: buildChinaTextbookUrl(textbookPdfPath),
        isCustom,
      });
    }
  }

  return items;
}
