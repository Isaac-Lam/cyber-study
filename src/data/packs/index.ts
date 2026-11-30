import g1Chinese from './g1-chinese.json';
import g1Math from './g1-math.json';
import g1English from './g1-english.json';
import g2Chinese from './g2-chinese.json';
import g2Math from './g2-math.json';
import g2English from './g2-english.json';
import g3Chinese from './g3-chinese.json';
import g3Math from './g3-math.json';
import g3English from './g3-english.json';
import g4Chinese from './g4-chinese.json';
import g4Math from './g4-math.json';
import g4English from './g4-english.json';
import g5Chinese from './g5-chinese.json';
import g5Math from './g5-math.json';
import g5English from './g5-english.json';
import g6Chinese from './g6-chinese.json';
import g6Math from './g6-math.json';
import g6English from './g6-english.json';
import { buildChinaTextbookUrl, getUnitById } from '../curriculumData';
import type { ModularQuestionPack, QuestionItem } from '../../types/study';

// 模块化 JSON 题库注册表（按“年级-学科-单元”组织，支持直接替换或挂载外部 JSON 题库包）
export const BUILTIN_MODULAR_PACKS: readonly ModularQuestionPack[] = [
  g1Chinese,
  g1Math,
  g1English,
  g2Chinese,
  g2Math,
  g2English,
  g3Chinese,
  g3Math,
  g3English,
  g4Chinese,
  g4Math,
  g4English,
  g5Chinese,
  g5Math,
  g5English,
  g6Chinese,
  g6Math,
  g6English,
] as unknown as readonly ModularQuestionPack[];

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
