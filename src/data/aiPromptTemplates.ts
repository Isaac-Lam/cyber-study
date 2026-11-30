import {
  getGradeLabel,
  getSemesterLabel,
  getSubjectEditionForGrade,
  SUBJECT_EDITIONS,
} from './curriculumData';
import type { GradeNumber, Semester, SubjectId } from '../types/study';

export type PromptQuestionKind =
  | 'single'
  | 'boolean'
  | 'fill'
  | 'listening'
  | 'speaking'
  | 'image';

export type PromptOutputFormat = 'markdown' | 'json';

export interface SvgPresetOption {
  readonly id: string;
  readonly subject: SubjectId;
  readonly label: string;
  readonly description: string;
}

export const SVG_PRESET_CATALOG: readonly SvgPresetOption[] = [
  // 数学 (8)
  {
    id: 'math-clock-3-15',
    subject: 'math',
    label: '钟面 3:15',
    description: '钟面示意图：3时15分（时针指3过一点、分针指3）',
  },
  {
    id: 'math-clock-8-30',
    subject: 'math',
    label: '钟面 8:30',
    description: '钟面示意图：8时30分（时针在8与9中间、分针指6）',
  },
  {
    id: 'math-rect-8x5',
    subject: 'math',
    label: '长方形 8×5',
    description: '长方形示意图：长 8 厘米、宽 5 厘米（适合周长/面积题）',
  },
  {
    id: 'math-square-6',
    subject: 'math',
    label: '正方形 边长6',
    description: '正方形示意图：边长 6 厘米（适合周长/面积题）',
  },
  {
    id: 'math-fraction-3-4',
    subject: 'math',
    label: '分数 3/4',
    description: '分数示意图：平均分成 4 份，涂色 3 份（表示 3/4）',
  },
  {
    id: 'math-numberline-0-10',
    subject: 'math',
    label: '数轴 0–10',
    description: '数轴示意图：0 到 10 刻度尺数轴（适合加减法/跳格/小数）',
  },
  {
    id: 'math-route-school',
    subject: 'math',
    label: '上学路线图',
    description: '路线图示意图：家 → 公园 → 学校的路线与距离标注',
  },
  {
    id: 'math-triangle-angle',
    subject: 'math',
    label: '三角形内角',
    description: '三角形角度示意图：标出已知角度求未知角',
  },
  // 语文 (4)
  {
    id: 'cn-spring-park',
    subject: 'chinese',
    label: '春日公园',
    description: '春日公园看图场景：柳树、小河、草地与放风筝的小朋友',
  },
  {
    id: 'cn-poem-boat',
    subject: 'chinese',
    label: '青山孤舟',
    description: '古诗意境插画：青山、江水、小船与飞鸟（适合古诗赏析）',
  },
  {
    id: 'cn-library-read',
    subject: 'chinese',
    label: '校园图书馆',
    description: '图书馆看图场景：书架、静静看书的小学生（适合看图说话/阅读）',
  },
  {
    id: 'cn-autumn-harvest',
    subject: 'chinese',
    label: '秋日丰收',
    description: '秋日丰收场景：金黄稻田、果园硕果（适合季节描写/成语）',
  },
  // 英语 (4)
  {
    id: 'en-weather-sunny',
    subject: 'english',
    label: '晴朗天气',
    description: '天气看图场景：sunny / warm / blue sky（适合天气句型）',
  },
  {
    id: 'en-fruit-basket',
    subject: 'english',
    label: '水果篮子',
    description: '水果篮看图场景：apples, bananas, oranges, grapes（适合名词/数量）',
  },
  {
    id: 'en-zoo-animals',
    subject: 'english',
    label: '动物园动物',
    description: '动物园看图场景：panda, elephant, monkey, giraffe',
  },
  {
    id: 'en-classroom-desk',
    subject: 'english',
    label: '教室课桌',
    description: '教室课桌方位场景：book on desk, pen in box, ball under chair（适合 in/on/under）',
  },
] as const;

export const PROMPT_KIND_META: readonly {
  readonly id: PromptQuestionKind;
  readonly label: string;
  readonly shortHint: string;
  readonly englishOnly?: boolean;
}[] = [
  { id: 'single', label: '单选题', shortHint: '4 选 1 经典选择' },
  { id: 'boolean', label: '判断题', shortHint: '正确 / 错误' },
  { id: 'fill', label: '填空题', shortHint: '横线作答' },
  { id: 'listening', label: '英语听力题', shortHint: '附【听力原文】', englishOnly: true },
  { id: 'speaking', label: '英语跟读题', shortHint: '附【跟读句子】', englishOnly: true },
  { id: 'image', label: '看图题 (SVG配图)', shortHint: '调用内置示意图' },
];

export const AI_TOOL_BADGES = [
  '豆包 Doubao',
  'DeepSeek',
  'ChatGPT',
  'Claude',
  'Kimi',
] as const;

export interface AiPromptConfig {
  readonly subject: SubjectId;
  readonly grade: GradeNumber;
  readonly semester?: Semester;
  readonly types: readonly PromptQuestionKind[];
  readonly count: number;
  readonly outputFormat?: PromptOutputFormat;
  readonly topicHint?: string;
}

export function getSvgPresetsBySubject(subject: SubjectId): readonly SvgPresetOption[] {
  return SVG_PRESET_CATALOG.filter((p) => p.subject === subject);
}

export function getSvgPresetOption(id?: string): SvgPresetOption | undefined {
  if (!id) return undefined;
  return SVG_PRESET_CATALOG.find((p) => p.id === id);
}

export function buildAiPromptTemplate(config: AiPromptConfig): string {
  const {
    subject,
    grade,
    semester = 'upper',
    count,
    outputFormat = 'markdown',
    topicHint = '',
  } = config;

  const subjectName = SUBJECT_EDITIONS[subject].name;
  const editionName = getSubjectEditionForGrade(subject, grade);
  const gradeLabel = getGradeLabel(grade);
  const semesterLabel = getSemesterLabel(semester);

  const selectedTypes: PromptQuestionKind[] =
    config.types.length > 0 ? [...config.types] : ['single', 'fill'];

  // Filter out English-only kinds if user picked Chinese/Math
  const effectiveTypes = selectedTypes.filter((t) => {
    if ((t === 'listening' || t === 'speaking') && subject !== 'english') {
      return false;
    }
    return true;
  });
  const finalTypes: PromptQuestionKind[] =
    effectiveTypes.length > 0 ? effectiveTypes : ['single'];

  const hasListening = finalTypes.includes('listening');
  const hasSpeaking = finalTypes.includes('speaking');
  const hasImage = finalTypes.includes('image');

  const typeLabelList = finalTypes
    .map((id) => PROMPT_KIND_META.find((m) => m.id === id)?.label ?? id)
    .join('、');

  const subjectPresets = getSvgPresetsBySubject(subject);
  const presetLines = subjectPresets
    .map((p) => `- \`${p.id}\`：${p.description}`)
    .join('\n');

  const allPresetLines = SVG_PRESET_CATALOG.map(
    (p) => `- \`${p.id}\`（${SUBJECT_EDITIONS[p.subject].name}）：${p.description}`
  ).join('\n');

  const topicClause = topicHint.trim()
    ? `\n- 重点范围/单元主题：${topicHint.trim()}`
    : '';

  const svgSection = hasImage
    ? `\n### 可用内置配图 ID（看图题请直接从下方挑选，系统会自动渲染高清矢量图）\n${presetLines}\n（如跨学科需要，也可使用其他内置 ID：\n${allPresetLines}\n）`
    : `\n### 可选内置配图 ID（如需出看图题，可在【配图】或 svgPreset 字段填入以下 ID）\n${presetLines}`;

  if (outputFormat === 'json') {
    const exampleItems: Record<string, unknown>[] = [];

    if (subject === 'english' && hasListening) {
      exampleItems.push({
        题型: '听力',
        题干: 'Listen carefully. What is Amy going to do this Sunday?',
        听力原文: 'Hi, I am Amy. This Sunday is sunny. I am going to visit the zoo with my parents.',
        选项: ['A. Visit the zoo', 'B. Go to the library', 'C. Play football', 'D. Watch TV'],
        答案: 'A. Visit the zoo',
        考点: '抓住听力中时间 this Sunday 与核心动词短语 visit the zoo',
        解析: '听力原文提到 "I am going to visit the zoo with my parents."，所以选 A。',
        生活例子: '周末出门前，试着用 "I am going to..." 说说自己的计划吧！',
      });
    }

    if (subject === 'english' && hasSpeaking) {
      exampleItems.push({
        题型: '跟读',
        题干: '请大声跟读下面的英语礼貌用语，注意连读与语调：',
        跟读句子: 'Good morning! How are you today?',
        音标: '/ɡʊd ˈmɔːnɪŋ/ /haʊ ɑː juː təˈdeɪ/',
        答案: 'Good morning! How are you today?',
        考点: '日常早晨问候语的清晰发音与升调练习',
        解析: '先慢速读准 morning 和 today，再连起来微笑着大声读一遍！',
        生活例子: '早上进校门遇到英语老师时，可以直接用这句话打招呼！',
      });
    }

    if (hasImage) {
      const samplePreset = subjectPresets[0]?.id ?? 'math-rect-8x5';
      exampleItems.push(
        subject === 'math'
          ? {
              题型: '单选',
              题干: '看图计算：图中长方形长 8 厘米、宽 5 厘米，它的周长是多少厘米？',
              配图: 'math-rect-8x5',
              配图说明: '长 8 cm、宽 5 cm 的长方形示意图',
              选项: ['A. 13 厘米', 'B. 26 厘米', 'C. 40 厘米', 'D. 21 厘米'],
              答案: 'B. 26 厘米',
              考点: '长方形周长公式：(长 + 宽) × 2',
              解析: '先算长加宽 8 + 5 = 13，再乘 2 得 26 厘米。注意不要忘乘 2！',
              生活例子: '给长 8 厘米、宽 5 厘米的小贺卡四周边框贴一圈彩带，正好需要 26 厘米。',
            }
          : {
              题型: '单选',
              题干:
                subject === 'chinese'
                  ? '看图选择：下面哪个四字词语最适合形容图中的春日公园景色？'
                  : 'Look at the picture. What is the weather like today?',
              配图: samplePreset,
              配图说明: subjectPresets[0]?.label ?? '看图题示意图',
              选项:
                subject === 'chinese'
                  ? ['A. 春暖花开', 'B. 冰天雪地', 'C. 烈日炎炎', 'D. 鹅毛大雪']
                  : ['A. It is sunny.', 'B. It is snowy.', 'C. It is rainy.', 'D. It is foggy.'],
              答案: subject === 'chinese' ? 'A. 春暖花开' : 'A. It is sunny.',
              考点: subject === 'chinese' ? '看图辨析描写春天的四字词语' : '看图描述常见天气',
              解析:
                subject === 'chinese'
                  ? '图中有嫩绿的柳条、鲜花和放风筝的小朋友，最符合“春暖花开”。'
                  : '图中有大太阳和蓝天，用 sunny 表示晴朗的天气。',
              生活例子:
                subject === 'chinese'
                  ? '春天周末去公园踏青时，可以把看到的花草编进日记里！'
                  : '每天早上拉开窗帘，用一句 "It is sunny/cloudy today!" 播报天气吧！',
            }
      );
    }

    if (exampleItems.length === 0) {
      exampleItems.push({
        题型: '单选',
        题干:
          subject === 'math'
            ? '简便计算：298 + 105 的结果是多少？'
            : subject === 'chinese'
              ? '下列词语中，书写完全正确的一项是？'
              : '— Where is my book? — It is ____ the desk.（在书桌上）',
        选项:
          subject === 'math'
            ? ['A. 393', 'B. 403', 'C. 413', 'D. 303']
            : subject === 'chinese'
              ? ['A. 穿戴', 'B. 穿带', 'C. 穿代', 'D. 川戴']
              : ['A. on', 'B. in', 'C. under', 'D. behind'],
        答案:
          subject === 'math'
            ? 'B. 403'
            : subject === 'chinese'
              ? 'A. 穿戴'
              : 'A. on',
        考点: '核心同步知识点提示',
        解析: '用小学生听得懂的话一步步讲明白解题过程。',
        生活例子: '结合广州小朋友日常生活举一个趣味小例子。',
      });
    }

    return [
      `你是一位熟悉广州小学【${editionName}】${gradeLabel}${semesterLabel}${subjectName}教学的资深教研老师。`,
      `请为我生成 ${count} 道高质量同步练习题，直接输出一个 JSON 数组（可使用 \`\`\`json 代码块包裹），方便我一键导入「Cyber智学」题库。`,
      '',
      '### 出题要求',
      `- 学科年级：小学${gradeLabel}${semesterLabel} · ${subjectName}（${editionName}）`,
      `- 题型分布：${typeLabelList}${topicClause}`,
      '- 难度适合小学生，语言亲切，每题必须包含「考点」「解析」「生活例子」三段式讲解。',
      hasListening ? '- 英语听力题请设置 `"题型": "听力"`，并填写 `"听力原文"` 字段（地道简短的英文句子/对话）。' : '',
      hasSpeaking ? '- 英语跟读题请设置 `"题型": "跟读"`，并填写 `"跟读句子"`（英文标准句）和可选 `"音标"`，`"答案"` 与 `"跟读句子"` 相同。' : '',
      svgSection,
      '',
      '### 输出 JSON 示例（字段名支持中文或英文，系统会自动识别）',
      '```json',
      JSON.stringify(exampleItems, null, 2),
      '```',
      '',
      `请严格按照上述结构生成 ${count} 道不重复的题目，直接开始输出。`,
    ]
      .filter((line) => line !== undefined && line !== null)
      .join('\n')
      .replace(/\n{3,}/g, '\n\n');
  }

  // Default: Natural Markdown format (super readable for parents & zero-friction paste)
  const markdownExamples: string[] = [];

  if (finalTypes.includes('single') || finalTypes.length === 0) {
    markdownExamples.push(
      subject === 'math'
        ? [
            '1. 【单选】简便计算：398 + 205 的结果是多少？',
            'A. 593',
            'B. 603',
            'C. 613',
            'D. 503',
            '答案：B. 603',
            '【考点】万以内加减法的凑整巧算',
            '解析：把 398 看成 400 - 2，先算 400 + 205 = 605，再减 2 得到 603。',
            '【生活例子】买 398 元的书包和 205 元的台灯，先按 400 + 205 算总价，再扣回 2 元零头。',
          ].join('\n')
        : subject === 'chinese'
          ? [
              '1. 【单选】苏轼诗句“竹外桃花三两枝，春江水暖鸭先知”描写的是哪个季节？',
              'A. 春天',
              'B. 夏天',
              'C. 秋天',
              'D. 冬天',
              '答案：A. 春天',
              '【考点】古诗词意象与季节判断',
              '解析：诗中“桃花”盛开、“春江水暖”都点明了明媚的春天。',
              '【生活例子】春天去越秀公园散步，看到桃花开了、湖面小鸭子游来游去就是这句诗的画面！',
            ].join('\n')
          : [
              '1. 【单选】— How are you, Ben? — ____',
              'A. Fine, thank you.',
              'B. Good night.',
              'C. My name is Lily.',
              'D. I am nine.',
              '答案：A. Fine, thank you.',
              '【考点】日常问候语与礼貌应答',
              '解析：别人问 "How are you?"（你好吗），标准礼貌回答是 "Fine, thank you."。',
              '【生活例子】早上见到外教老师问好，笑着回答 "Fine, thank you!" 特别有礼貌。',
            ].join('\n')
    );
  }

  if (hasImage) {
    const preset = subjectPresets[0] ?? SVG_PRESET_CATALOG[0];
    markdownExamples.push(
      subject === 'math'
        ? [
            '2. 【单选】看图计算：图中长方形长 8 厘米、宽 5 厘米，它的周长是多少厘米？',
            `【配图】${preset.id}`,
            '【配图说明】长 8 cm、宽 5 cm 的长方形示意图',
            'A. 13 厘米',
            'B. 26 厘米',
            'C. 40 厘米',
            'D. 21 厘米',
            '答案：B. 26 厘米',
            '【考点】长方形周长 = (长 + 宽) × 2',
            '解析：周长是四条边的总长，(8 + 5) × 2 = 26（厘米）。',
            '【生活例子】给数学课本四边包上彩边，就是算它的周长。',
          ].join('\n')
        : [
            `2. 【单选】看图回答问题（请结合配图作答）：`,
            `【配图】${preset.id}`,
            `【配图说明】${preset.label}`,
            'A. 选项一',
            'B. 选项二',
            'C. 选项三',
            'D. 选项四',
            '答案：A. 选项一',
            '【考点】观察画面细节提取关键信息',
            '解析：先仔细观察图中的主要景物与人物动作，再对照选项排除。',
            '【生活例子】平时看绘本和路牌时，也可以多观察画面细节哦！',
          ].join('\n')
    );
  }

  if (hasListening && subject === 'english') {
    markdownExamples.push(
      [
        '3. 【听力】Listen carefully. What is Tom’s favourite animal?',
        '【听力原文】Hello, I am Tom. I like animals very much. My favourite animal is the panda because it is cute.',
        'A. Monkey',
        'B. Panda',
        'C. Elephant',
        'D. Giraffe',
        '答案：B. Panda',
        '【考点】抓取听力中的关键词 favourite animal',
        '解析：听力原文明确提到 "My favourite animal is the panda"，因此选 B。',
        '【生活例子】去广州动物园看大熊猫时，试着用英语介绍 "My favourite animal is the panda!"。',
      ].join('\n')
    );
  }

  if (hasSpeaking && subject === 'english') {
    markdownExamples.push(
      [
        '4. 【跟读】请大声跟读下面的英语常用句，注意发音清晰自然：',
        '【跟读句子】I go to school by bus every morning.',
        '【音标】/aɪ ɡəʊ tuː skuːl baɪ bʌs ˈevri ˈmɔːnɪŋ/',
        '答案：I go to school by bus every morning.',
        '【考点】日常出行表达 by bus 与节奏朗读',
        '解析：先读准 school、bus、morning 三个重读词，再连成完整句子大声读出来。',
        '【生活例子】每天坐公交或地铁上学时，心里默念一句英语出行句，口语越练越溜！',
      ].join('\n')
    );
  }

  if (finalTypes.includes('fill')) {
    markdownExamples.push(
      [
        '5. 【填空】3 分 20 秒 = ____ 秒。',
        '答案：200',
        '【考点】时分秒 60 进制换算',
        '解析：1 分 = 60 秒，3 × 60 + 20 = 200 秒。',
        '【生活例子】刷牙计时 3 分钟，其实就是 180 秒！',
      ].join('\n')
    );
  }

  return [
    `你是一位熟悉广州小学【${editionName}】${gradeLabel}${semesterLabel}${subjectName}教学的资深教研老师。`,
    `请帮我出 ${count} 道同步练习题，我可以直接复制到「Cyber智学」里自动解析成可交互习题。`,
    '',
    '### 出题要求',
    `- 适用年级与学科：小学${gradeLabel}${semesterLabel} · ${subjectName}（${editionName}）`,
    `- 包含题型：${typeLabelList}${topicClause}`,
    '- 每道题按 `1. `、`2. ` 顺序编号，写清楚选项（如有）、`答案：`、`【考点】`、`解析：`、`【生活例子】`。',
    hasListening ? '- 英语听力题请标注 `【听力】` 并附 `【听力原文】`（简短清晰英文，系统会自动语音朗读）。' : '',
    hasSpeaking ? '- 英语跟读题请标注 `【跟读】` 并附 `【跟读句子】`（标准英文句）和可选 `【音标】`。' : '',
    svgSection,
    '',
    '### 推荐输出格式示例（直接照着这个格式出题即可）',
    markdownExamples.join('\n\n'),
    '',
    `请现在为我生成 ${count} 道贴合教材、题干清晰、答案准确的新题！`,
  ]
    .filter((line) => line !== undefined && line !== null)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n');
}
