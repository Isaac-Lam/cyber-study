import { buildFreePepReaderUrl, getUnitById } from './curriculumData';
import { hydrateQuestionPack, loadGradePacks } from './packs';
import packStatsJson from './packStats.json';
import {
  getDefaultKnowledgeTagForSubject,
  getKnowledgeTagMeta,
} from './taxonomy';
import type {
  DifficultyLevel,
  GradeNumber,
  ModularQuestionPack,
  QuestionItem,
  QuizConfig,
  StructuredExplanation,
  SubjectId,
} from '../types/study';

interface PackStatsData {
  readonly totalQuestions: number;
  readonly bySubject: Readonly<Record<string, number>>;
  readonly byGradeSubject: Readonly<Record<string, number>>;
  readonly byUnit: Readonly<Record<string, number>>;
}

const PACK_STATS = packStatsJson as PackStatsData;

export const TOTAL_BUILTIN_QUESTIONS: number = PACK_STATS.totalQuestions;

// Minimal seed items required synchronously by initial demo accounts in mockData.ts
const DEMO_SEED_PACK: ModularQuestionPack = {
  packId: 'demo-seed',
  grade: 3,
  subject: 'math',
  editionName: '人教版',
  units: {
    'g3-upper-math-u1': [
      {
        id: 'g3-upper-math-u1-q1',
        type: 'single',
        difficulty: 'basic',
        stem: '时间单位换算：2 分 15 秒 = ？ 秒。',
        options: ['A. 215', 'B. 135', 'C. 125', 'D. 195'],
        answer: 'B. 135',
        explanation: {
          keyPointHint: '本题重点考查【时分秒与年月日换算】（60 进制时间换算）。时间单位是 60 进制：1 时 = 60 分，1 分 = 60 秒，千万别当成 100！',
          stepByStep: '1 分 = 60 秒（不是 100 秒哦！），2 × 60 + 15 = 135 秒！',
          dailyExample: '坐广州地铁算通勤时间，或者看动画片倒计时，满 60 秒进 1 分、满 60 分进 1 小时，出门再也不迟到！',
        },
        knowledgeTag: 'MA-UNIT-TIME',
        textbookPdfPath: '小学/数学/人教版/义务教育教科书·数学三年级上册.pdf#page=2-8',
      },
      {
        id: 'g3-upper-math-u1-q2',
        type: 'fill',
        difficulty: 'basic',
        stem: '时间单位换算：3 分 20 秒 = ____ 秒。',
        answer: '200',
        explanation: {
          keyPointHint: '本题重点考查【时分秒与年月日换算】（60 进制时间换算）。时间单位是 60 进制：1 时 = 60 分，1 分 = 60 秒，千万别当成 100！',
          stepByStep: '1 分 = 60 秒（不是 100 秒哦！），3 × 60 + 20 = 200 秒！',
          dailyExample: '坐广州地铁算通勤时间，或者看动画片倒计时，满 60 秒进 1 分、满 60 分进 1 小时，出门再也不迟到！',
        },
        knowledgeTag: 'MA-UNIT-TIME',
        textbookPdfPath: '小学/数学/人教版/义务教育教科书·数学三年级上册.pdf#page=2-8',
      },
    ],
    'g3-upper-math-u2': [
      {
        id: 'g3-upper-math-u2-q1',
        type: 'single',
        difficulty: 'basic',
        stem: '连续退位减法专练：503 - 209 = ？',
        options: ['A. 294', 'B. 304', 'C. 284', 'D. 394'],
        answer: 'A. 294',
        explanation: {
          keyPointHint: '本题重点考查【长度、质量与人民币单位换算】（万以内连续退位减法）。1 米=100 厘米，1 千米=1000 米，1 吨=1000 千克，1 元=10 角。',
          stepByStep: '相同数位对齐从个位减起，哪一位不够减向前一位借 1 当 10，结果是 294！',
          dailyExample: '去超市称水果看电子秤上的“克/千克”，或者绕操场跑 5 圈正好是 2 千米，单位感知立刻变清晰！',
        },
        knowledgeTag: 'MA-UNIT-MEASURE',
        textbookPdfPath: '小学/数学/人教版/义务教育教科书·数学三年级上册.pdf#page=9-20',
      },
      {
        id: 'g3-upper-math-u2-q2',
        type: 'single',
        difficulty: 'basic',
        stem: '连续退位减法专练：604 - 232 = ？',
        options: ['A. 372', 'B. 382', 'C. 362', 'D. 472'],
        answer: 'A. 372',
        explanation: {
          keyPointHint: '本题重点考查【长度、质量与人民币单位换算】（万以内连续退位减法）。1 米=100 厘米，1 千米=1000 米，1 吨=1000 千克，1 元=10 角。',
          stepByStep: '相同数位对齐从个位减起，哪一位不够减向前一位借 1 当 10，结果是 372！',
          dailyExample: '去超市称水果看电子秤上的“克/千克”，或者绕操场跑 5 圈正好是 2 千米，单位感知立刻变清晰！',
        },
        knowledgeTag: 'MA-UNIT-MEASURE',
        textbookPdfPath: '小学/数学/人教版/义务教育教科书·数学三年级上册.pdf#page=9-20',
      },
    ],
    'g3-upper-math-u3': [
      {
        id: 'g3-upper-math-u3-q1',
        type: 'fill',
        difficulty: 'basic',
        stem: '质量单位换算：3 吨 50 千克 = ____ 千克。',
        answer: '3050',
        explanation: {
          keyPointHint: '本题重点考查【长度、质量与人民币单位换算】（吨与千克进率）。1 米=100 厘米，1 千米=1000 米，1 吨=1000 千克，1 元=10 角。',
          stepByStep: '1 吨 = 1000 千克，3 × 1000 + 50 = 3050 千克！',
          dailyExample: '去超市称水果看电子秤上的“克/千克”，或者绕操场跑 5 圈正好是 2 千米，单位感知立刻变清晰！',
        },
        knowledgeTag: 'MA-UNIT-MEASURE',
        textbookPdfPath: '小学/数学/人教版/义务教育教科书·数学三年级上册.pdf#page=21-35',
      },
    ],
    'g3-upper-math-u6': [
      {
        id: 'g3-upper-math-u6-q2',
        type: 'single',
        difficulty: 'basic',
        stem: '【笔算乘法】同步计算：153 × 5 = ？',
        options: ['A. 760', 'B. 765', 'C. 775', 'D. 865'],
        answer: 'B. 765',
        explanation: {
          keyPointHint: '本题重点考查【长度、质量与人民币单位换算】（笔算乘法）。1 米=100 厘米，1 千米=1000 米，1 吨=1000 千克，1 元=10 角。',
          stepByStep: '从个位依次乘起并注意进位，153 × 5 = 765！',
          dailyExample: '去超市称水果看电子秤上的“克/千克”，或者绕操场跑 5 圈正好是 2 千米，单位感知立刻变清晰！',
        },
        knowledgeTag: 'MA-UNIT-MEASURE',
        textbookPdfPath: '小学/数学/人教版/义务教育教科书·数学三年级上册.pdf#page=59-78',
      },
    ],
    'g3-upper-chinese-u2': [
      {
        id: 'g3-upper-chinese-u2-q1',
        type: 'single',
        difficulty: 'standard',
        stem: '苏轼《赠刘景文》“一年好景君须记，最是橙黄橘绿时”描写的是哪个季节？',
        options: ['A. 深秋初冬', 'B. 早春二月', 'C. 盛夏七月', 'D. 寒冬腊月'],
        answer: 'A. 深秋初冬',
        explanation: {
          keyPointHint: '本题重点考查【古诗词默写与意境赏析】（古诗季节与情感）。先在脑海里画出诗句的画面，再记准关键字词不写错别字。',
          stepByStep: '橙黄橘绿正是深秋初冬硕果累累的好时节，诗人以此勉励朋友乐观向上。',
          dailyExample: '周末去白云山赏秋或珠江边散步时，试着把眼前的枫叶、江水配上学过的古诗念出来，背得特别牢！',
        },
        knowledgeTag: 'CH-POEM-RECITE',
        textbookPdfPath: '小学/语文/统编版/义务教育教科书·语文三年级上册.pdf#page=14-26',
      },
      {
        id: 'g3-upper-chinese-u2-q2',
        type: 'single',
        difficulty: 'standard',
        stem: '课文《海滨小城》紧扣哪两个关键词写出了广东海滨小城的风貌？',
        options: ['A. 美丽、整洁', 'B. 繁华、喧闹', 'C. 古老、神秘', 'D. 寒冷、辽阔'],
        answer: 'A. 美丽、整洁',
        explanation: {
          keyPointHint: '本题重点考查【古诗词默写与意境赏析】（借助关键句把握课文中心）。先在脑海里画出诗句的画面，再记准关键字词不写错别字。',
          stepByStep: '结尾总结句点明中心：“这座海滨小城真是又美丽又整洁。”',
          dailyExample: '周末去白云山赏秋或珠江边散步时，试着把眼前的枫叶、江水配上学过的古诗念出来，背得特别牢！',
        },
        knowledgeTag: 'CH-POEM-RECITE',
        textbookPdfPath: '小学/语文/统编版/义务教育教科书·语文三年级上册.pdf#page=14-26',
      },
      {
        id: 'g3-upper-chinese-u2-q3',
        type: 'fill',
        difficulty: 'standard',
        stem: '苏轼《惠崇春江晚景》：竹外桃花三两枝，____。',
        answer: '春江水暖鸭先知',
        explanation: {
          keyPointHint: '本题重点考查【古诗词默写与意境赏析】（三下古诗默写）。先在脑海里画出诗句的画面，再记准关键字词不写错别字。',
          stepByStep: '春水变暖，常在江中游水的鸭子最先感知到，观察非常细腻！',
          dailyExample: '周末去白云山赏秋或珠江边散步时，试着把眼前的枫叶、江水配上学过的古诗念出来，背得特别牢！',
        },
        knowledgeTag: 'CH-POEM-RECITE',
        textbookPdfPath: '小学/语文/统编版/义务教育教科书·语文三年级上册.pdf#page=14-26',
      },
      {
        id: 'g3-upper-chinese-u2-q4',
        type: 'single',
        difficulty: 'basic',
        stem: '《司马光》中“众皆弃去，光持石击瓮破之”的“皆”字意思是？',
        options: ['A. 全，都', 'B. 只有', 'C. 立刻', 'D. 害怕'],
        answer: 'A. 全，都',
        explanation: {
          keyPointHint: '本题重点考查【古诗词默写与意境赏析】（小古文重点字义）。先在脑海里画出诗句的画面，再记准关键字词不写错别字。',
          stepByStep: '“众皆弃去”意思是其他小朋友全都吓跑了，只有司马光沉着冷静砸缸救人！',
          dailyExample: '周末去白云山赏秋或珠江边散步时，试着把眼前的枫叶、江水配上学过的古诗念出来，背得特别牢！',
        },
        knowledgeTag: 'CH-POEM-RECITE',
        textbookPdfPath: '小学/语文/统编版/义务教育教科书·语文三年级上册.pdf#page=14-26',
      },
    ],
    'g3-upper-english-u1': [
      {
        id: 'g3-upper-english-u1-q1',
        type: 'single',
        difficulty: 'basic',
        stem: '— How are you, Ben?\n— ____',
        options: ['A. Fine, thank you.', 'B. Good afternoon.', 'C. Nice to meet you.', 'D. My name is Jiamin.'],
        answer: 'A. Fine, thank you.',
        explanation: {
          keyPointHint: '本题重点考查【日常问候与情景交际】（问候与应答）。根据早中晚时间与问答对象选择最礼貌地道的英文回应。',
          stepByStep: '人教版（PEP）三上 Unit 1 标准对话：“How are you?”回答“Fine, thank you.”。',
          dailyExample: '在电梯里或校园里碰到外教老师时，微笑着说一句“Good morning!”或“Fine, thank you.”，超有礼貌！',
        },
        knowledgeTag: 'EN-ORAL-GREETING',
        textbookPdfPath: '小学/英语/教科版（广州）/义务教育教科书·英语（三年级起点）三年级上册.pdf#page=2-13',
      },
      {
        id: 'g3-upper-english-u1-q2',
        type: 'single',
        difficulty: 'standard',
        stem: '把好朋友 Janet 介绍给妈妈时应说：Mum, ____ is my friend, Janet.',
        options: ['A. this', 'B. it', 'C. you', 'D. I'],
        answer: 'A. this',
        explanation: {
          keyPointHint: '本题重点考查【日常问候与情景交际】（This is 介绍人物）。根据早中晚时间与问答对象选择最礼貌地道的英文回应。',
          stepByStep: '介绍身边的人固定使用 “This is ...” 句型！',
          dailyExample: '在电梯里或校园里碰到外教老师时，微笑着说一句“Good morning!”或“Fine, thank you.”，超有礼貌！',
        },
        knowledgeTag: 'EN-ORAL-GREETING',
        textbookPdfPath: '小学/英语/教科版（广州）/义务教育教科书·英语（三年级起点）三年级上册.pdf#page=2-13',
      },
      {
        id: 'g3-upper-english-u1-q3',
        type: 'fill',
        difficulty: 'standard',
        stem: '补全特殊疑问词：— ____ is that lady?\n— She is my aunt.',
        answer: 'Who',
        acceptedAnswers: ['Who', 'who'],
        explanation: {
          keyPointHint: '本题重点考查【疑问词与一般疑问句答语】（Who 提问人物）。Who 问人、Where 问地点、How old 问年龄；用什么助动词问就用什么答。',
          stepByStep: '回答是人（my aunt），提问“是谁”用 Who！',
          dailyExample: '交到新朋友时，用 “What is your name?”“How old are you?” 聊天，一问一答特别自然！',
        },
        knowledgeTag: 'EN-GRAMMAR-QUESTION',
        textbookPdfPath: '小学/英语/教科版（广州）/义务教育教科书·英语（三年级起点）三年级上册.pdf#page=2-13',
      },
      {
        id: 'g3-upper-english-u1-q4',
        type: 'single',
        difficulty: 'basic',
        stem: '— Where is my toy car?\n— It is ____ the box.（在盒子里）',
        options: ['A. in', 'B. on', 'C. under', 'D. near'],
        answer: 'A. in',
        explanation: {
          keyPointHint: '本题重点考查【be动词、There be 与方位介词】（方位介词 in/on/under）。There be 遵循“就近原则”，方位介词记住 in 里面、on 上面、under 下面。',
          stepByStep: 'in 在……里面，on 在……上面，under 在……下面，near 在……附近。',
          dailyExample: '找书桌上的橡皮时，用英文自言自语一句“There is a desk... It is in the box.”，语法马上变顺口！',
        },
        knowledgeTag: 'EN-GRAMMAR-BE-PREP',
        textbookPdfPath: '小学/英语/教科版（广州）/义务教育教科书·英语（三年级起点）三年级上册.pdf#page=2-13',
      },
    ],
    'g6-upper-math-u1': [
      {
        id: 'g6-upper-math-u1-q1',
        type: 'single',
        difficulty: 'basic',
        stem: '【单位“1”应用】一根彩带长 24 米，用去它的 1/4，还剩下 ？ 米。',
        options: ['A. 6 米', 'B. 18 米', 'C. 23 米', 'D. 12 米'],
        answer: 'B. 18 米',
        explanation: {
          keyPointHint: '本题重点考查【长度、质量与人民币单位换算】（分数应用题单位“1”）。1 米=100 厘米，1 千米=1000 米，1 吨=1000 千克，1 元=10 角。',
          stepByStep: '单位“1”是全长 24 米，剩下 1 - 1/4 = 3/4，24 × 3/4 = 18 米！',
          dailyExample: '去超市称水果看电子秤上的“克/千克”，或者绕操场跑 5 圈正好是 2 千米，单位感知立刻变清晰！',
        },
        knowledgeTag: 'MA-UNIT-MEASURE',
        textbookPdfPath: '小学/数学/人教版/义务教育教科书·数学六年级上册.pdf#page=2-18',
      },
    ],
    'g6-upper-math-u5': [
      {
        id: 'g6-upper-math-u5-q2',
        type: 'fill',
        difficulty: 'basic',
        stem: '一个圆的半径是 3 厘米（π 取 3.14），它的面积是 ____ 平方厘米。',
        answer: '28.26',
        explanation: {
          keyPointHint: '本题重点考查【长度、质量与人民币单位换算】（圆的周长与面积公式）。1 米=100 厘米，1 千米=1000 米，1 吨=1000 千克，1 元=10 角。',
          stepByStep: '圆的面积 S = πr² = 3.14 × 3² = 28.26（平方厘米）。',
          dailyExample: '去超市称水果看电子秤上的“克/千克”，或者绕操场跑 5 圈正好是 2 千米，单位感知立刻变清晰！',
        },
        knowledgeTag: 'MA-UNIT-MEASURE',
        textbookPdfPath: '小学/数学/人教版/义务教育教科书·数学六年级上册.pdf#page=57-81',
      },
    ],
    'g6-upper-math-u6': [
      {
        id: 'g6-upper-math-u6-q1',
        type: 'single',
        difficulty: 'basic',
        stem: '书店一套科普丛书原价 100 元，周末打八折出售，买这套书便宜了多少元？',
        options: ['A. 80 元', 'B. 20 元', 'C. 10 元', 'D. 40 元'],
        answer: 'B. 20 元',
        explanation: {
          keyPointHint: '本题重点考查【长度、质量与人民币单位换算】（百分数折扣与差价）。1 米=100 厘米，1 千米=1000 米，1 吨=1000 千克，1 元=10 角。',
          stepByStep: '打八折即按原价的 80% 付款，便宜了 1 - 80% = 20%，100 × 20% = 20 元！',
          dailyExample: '去超市称水果看电子秤上的“克/千克”，或者绕操场跑 5 圈正好是 2 千米，单位感知立刻变清晰！',
        },
        knowledgeTag: 'MA-UNIT-MEASURE',
        textbookPdfPath: '小学/数学/人教版/义务教育教科书·数学六年级上册.pdf#page=82-95',
      },
    ],
  },
};

export const BUILTIN_QUESTION_BANK: readonly QuestionItem[] =
  hydrateQuestionPack(DEMO_SEED_PACK, false);

export const QUESTION_BANK = BUILTIN_QUESTION_BANK;

const loadedGradeCache = new Map<GradeNumber, readonly QuestionItem[]>();
const inFlightGradeLoads = new Map<GradeNumber, Promise<readonly QuestionItem[]>>();
const loadedUnitCounts = new Map<string, number>();

export async function ensureGradePacksLoaded(
  grade: GradeNumber
): Promise<readonly QuestionItem[]> {
  const cached = loadedGradeCache.get(grade);
  if (cached) return cached;

  const existing = inFlightGradeLoads.get(grade);
  if (existing) return existing;

  const promise = loadGradePacks(grade)
    .then((packs) => {
      const items = packs.flatMap((pack) => hydrateQuestionPack(pack, false));
      const unitCounts = new Map<string, number>();
      for (const q of items) {
        unitCounts.set(q.unitId, (unitCounts.get(q.unitId) ?? 0) + 1);
      }
      for (const [uid, count] of unitCounts.entries()) {
        loadedUnitCounts.set(uid, count);
      }
      loadedGradeCache.set(grade, items);
      return items;
    })
    .finally(() => {
      inFlightGradeLoads.delete(grade);
    });

  inFlightGradeLoads.set(grade, promise);
  return promise;
}

export function normalizeExplanation(
  raw: StructuredExplanation | string | undefined,
  knowledgeTag: string
): StructuredExplanation {
  const tagMeta = getKnowledgeTagMeta(knowledgeTag);
  if (raw && typeof raw === 'object' && 'keyPointHint' in raw) {
    return {
      keyPointHint:
        raw.keyPointHint?.trim() ||
        `本题重点考查【${tagMeta?.label ?? knowledgeTag}】。${tagMeta?.tip ?? ''}`,
      stepByStep: raw.stepByStep?.trim() || '结合课本对应章节例题一步步推导即可得出答案！',
      dailyExample:
        raw.dailyExample?.trim() ||
        '试着把今天学到的知识讲给爸爸妈妈听，或在生活中找找同类场景，记得更牢哦！',
    };
  }

  const text = typeof raw === 'string' ? raw.trim() : '';
  return {
    keyPointHint: `本题重点考查【${tagMeta?.label ?? knowledgeTag}】。${tagMeta?.tip ?? ''}`,
    stepByStep: text || '对照同步教材对应页码的例题思路，一步步分析即可轻松解题！',
    dailyExample:
      '把这道题的小窍门用到日常作业和生活场景里，下次遇到同类题就能一眼秒杀啦！',
  };
}

function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function generateQuizQuestions(
  config: QuizConfig,
  customQuestions: readonly QuestionItem[] = [],
  builtinPool?: readonly QuestionItem[]
): readonly QuestionItem[] {
  const gradePool = builtinPool ?? loadedGradeCache.get(config.grade) ?? BUILTIN_QUESTION_BANK;
  const combinedPool = [...customQuestions, ...gradePool];
  const selectedUnitSet = new Set(config.unitIds);

  const tier1 = combinedPool.filter(
    (q) =>
      q.grade === config.grade &&
      q.semester === config.semester &&
      q.subject === config.subject &&
      selectedUnitSet.has(q.unitId) &&
      q.difficulty === config.difficulty
  );

  const tier2 = combinedPool.filter(
    (q) =>
      q.grade === config.grade &&
      q.semester === config.semester &&
      q.subject === config.subject &&
      selectedUnitSet.has(q.unitId) &&
      q.difficulty !== config.difficulty
  );

  const tier3 = combinedPool.filter(
    (q) =>
      q.grade === config.grade &&
      q.subject === config.subject &&
      !(q.semester === config.semester && selectedUnitSet.has(q.unitId))
  );

  const picked: QuestionItem[] = [];
  const seenStem = new Set<string>();

  const pushUnique = (list: readonly QuestionItem[]) => {
    const customPart = list.filter((q) => q.isCustom);
    const builtinPart = shuffleArray(list.filter((q) => !q.isCustom));
    for (const item of [...customPart, ...builtinPart]) {
      if (picked.length >= config.count) break;
      const dedupeKey = `${item.subject}-${item.stem}`;
      if (!seenStem.has(dedupeKey)) {
        seenStem.add(dedupeKey);
        picked.push(item);
      }
    }
  };

  pushUnique(tier1);
  pushUnique(tier2);
  pushUnique(tier3);

  if (picked.length < config.count) {
    const seenIds = new Set(picked.map((q) => q.id));
    for (const item of [...tier1, ...tier2, ...tier3]) {
      if (picked.length >= config.count) break;
      if (!seenIds.has(item.id)) {
        seenIds.add(item.id);
        picked.push(item);
      }
    }
  }

  return picked.slice(0, config.count);
}

export async function generateQuizQuestionsAsync(
  config: QuizConfig,
  customQuestions: readonly QuestionItem[] = []
): Promise<readonly QuestionItem[]> {
  const gradePool = await ensureGradePacksLoaded(config.grade);
  return generateQuizQuestions(config, customQuestions, gradePool);
}

const SUBSCRIPT_DIGIT_MAP: Readonly<Record<string, string>> = {
  '₀': '0',
  '₁': '1',
  '₂': '2',
  '₃': '3',
  '₄': '4',
  '₅': '5',
  '₆': '6',
  '₇': '7',
  '₈': '8',
  '₉': '9',
};

const MULTI_BLANK_SEPARATOR_RE = /[；;，,、]/u;
const MULTI_BLANK_SPLIT_RE = /[；;，,、\s]+/u;
const BLANK_MARKER_RE = /_{2,}|＿{2,}/g;

export function normalizeAnswer(value: string): string {
  return value
    .replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (ch) => SUBSCRIPT_DIGIT_MAP[ch] ?? ch)
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/。/g, '')
    .toLowerCase();
}

function normalizeMultiBlankAnswer(value: string): string {
  return normalizeAnswer(value)
    .split(MULTI_BLANK_SPLIT_RE)
    .filter(Boolean)
    .join('|');
}

export function checkQuestionAnswer(
  question: QuestionItem,
  userAnswer: string | undefined
): boolean {
  if (!userAnswer || !userAnswer.trim()) return false;
  if (question.type === 'speaking') {
    if (userAnswer.startsWith('__SPEAK_PASS__|')) return true;
  }
  const normUser = normalizeAnswer(userAnswer);
  const candidates = [question.answer, ...(question.acceptedAnswers ?? [])];
  if (candidates.some((ans) => normalizeAnswer(ans) === normUser)) {
    return true;
  }
  if (question.type === 'fill') {
    const hasMultipleBlanks = (question.stem.match(BLANK_MARKER_RE)?.length ?? 0) >= 2;
    const multiUser = normalizeMultiBlankAnswer(userAnswer);
    return candidates.some((ans) => {
      if (!hasMultipleBlanks && !MULTI_BLANK_SEPARATOR_RE.test(ans)) {
        return false;
      }
      return normalizeMultiBlankAnswer(ans) === multiUser;
    });
  }
  return false;
}

export function getQuestionCountByUnit(
  unitId: string,
  customQuestions: readonly QuestionItem[] = []
): { readonly total: number; readonly custom: number } {
  const builtin = loadedUnitCounts.get(unitId) ?? PACK_STATS.byUnit[unitId] ?? 0;
  const custom = customQuestions.filter((q) => q.unitId === unitId).length;
  return { total: builtin + custom, custom };
}

export function getSubjectBankCount(
  subject: SubjectId,
  customQuestions: readonly QuestionItem[] = []
): number {
  const builtin = PACK_STATS.bySubject[subject] ?? 0;
  return builtin + customQuestions.filter((q) => q.subject === subject).length;
}

export function createCustomQuestionItem(input: {
  readonly unitId: string;
  readonly difficulty: DifficultyLevel;
  readonly type: QuestionItem['type'];
  readonly stem: string;
  readonly options?: readonly string[];
  readonly answer: string;
  readonly explanation: StructuredExplanation | string;
  readonly knowledgeTag?: string;
  readonly textbookPdfPath?: string;
}): QuestionItem | null {
  const unit = getUnitById(input.unitId);
  if (!unit) return null;

  const cleanedStem = input.stem.trim();
  const cleanedAnswer = input.answer.trim();
  if (!cleanedStem || !cleanedAnswer) return null;

  const finalOptions =
    input.type === 'boolean'
      ? ['正确', '错误']
      : input.type === 'single'
        ? (input.options ?? []).map((o) => o.trim()).filter(Boolean)
        : undefined;

  if (input.type === 'single' && (!finalOptions || finalOptions.length < 2)) {
    return null;
  }

  const knowledgeTag =
    input.knowledgeTag?.trim() || getDefaultKnowledgeTagForSubject(unit.subject);
  const pdfPath = input.textbookPdfPath?.trim() || unit.textbookPdfPath;

  return {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    grade: unit.grade,
    semester: unit.semester,
    subject: unit.subject,
    unitId: unit.id,
    unitTitle: unit.title,
    editionName: unit.editionName,
    volumeLabel: unit.volumeLabel,
    pageRange: unit.pageRange,
    textbookPdfPath: pdfPath,
    freePepBookId: unit.freePepBookId,
    freePepBookTitle: unit.freePepBookTitle,
    freePepReaderUrl: unit.freePepReaderUrl ?? buildFreePepReaderUrl(unit.freePepBookId),
    freePepPdfUrl: unit.freePepPdfUrl,
    difficulty: input.difficulty,
    type: input.type,
    stem: cleanedStem,
    options: finalOptions,
    answer: cleanedAnswer,
    explanation: normalizeExplanation(input.explanation, knowledgeTag),
    knowledgeTag,
    isCustom: true,
  };
}
