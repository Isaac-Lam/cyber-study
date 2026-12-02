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
    description: '路线图示意图：家 → 书店（320 米）→ 学校（480 米）',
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
    description: '图书馆看图场景：书架、静静看书的学生（适合看图说话/阅读）',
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
  // 初中理化生地史 (5)
  {
    id: 'phy-circuit-series',
    subject: 'physics',
    label: '串联电路图',
    description: '物理串联电路示意图：电源、开关、两个小灯泡 L1/L2 与电流方向标注',
  },
  {
    id: 'bio-plant-cell',
    subject: 'biology',
    label: '植物细胞结构',
    description: '生物植物细胞示意图：细胞壁、细胞膜、细胞核、液泡、叶绿体与细胞质',
  },
  {
    id: 'chem-lab-flask',
    subject: 'chemistry',
    label: '化学实验装置',
    description: '化学实验器材示意图：锥形瓶、长颈漏斗、导管与集气瓶（适合制气/实验题）',
  },
  {
    id: 'geo-latitude-zones',
    subject: 'geography',
    label: '地球五带经纬',
    description: '地理地球五带示意图：赤道、南北回归线、南北极圈与热/温/寒带分布',
  },
  {
    id: 'his-dynasty-timeline',
    subject: 'history',
    label: '中国朝代时间轴',
    description: '历史中国古代朝代时间轴：夏商周 → 秦汉 → 魏晋南北朝 → 隋唐 → 宋元 → 明清',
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

function getSampleQuestionForSubject(subject: SubjectId, isJunior: boolean): {
  readonly stem: string;
  readonly options: readonly string[];
  readonly answer: string;
  readonly keyPoint: string;
  readonly stepByStep: string;
  readonly dailyExample: string;
} {
  switch (subject) {
    case 'math':
      return isJunior
        ? {
            stem: '下列运算结果等于 9 的是？',
            options: ['A. (-3)²', 'B. -3²', 'C. (-3) × 3', 'D. -|-9|'],
            answer: 'A. (-3)²',
            keyPoint: '有理数乘方的底数与符号辨析',
            stepByStep: '(-3)² 表示 (-3)×(-3)=9；而 -3² 表示 -(3×3)=-9，注意括号位置！',
            dailyExample: '记账时把括号看成“打包”，(-3)² 是把负号一起平方，负负得正。',
          }
        : {
            stem: '简便计算：398 + 205 的结果是多少？',
            options: ['A. 593', 'B. 603', 'C. 613', 'D. 503'],
            answer: 'B. 603',
            keyPoint: '万以内加减法的凑整巧算',
            stepByStep: '把 398 看成 400 - 2，先算 400 + 205 = 605，再减 2 得到 603。',
            dailyExample: '买 398 元的书包和 205 元的台灯，先按 400 + 205 算总价，再扣回 2 元零头。',
          };
    case 'chinese':
      return {
        stem: '苏轼诗句“竹外桃花三两枝，春江水暖鸭先知”描写的是哪个季节？',
        options: ['A. 春天', 'B. 夏天', 'C. 秋天', 'D. 冬天'],
        answer: 'A. 春天',
        keyPoint: '古诗词意象与季节判断',
        stepByStep: '诗中“桃花”盛开、“春江水暖”都点明了明媚的春天。',
        dailyExample: '春天去公园散步，看到桃花开了、湖面小鸭子游来游去就是这句诗的画面！',
      };
    case 'english':
      return {
        stem: '— How are you, Ben? — ____',
        options: [
          'A. Fine, thank you.',
          'B. Good night.',
          'C. My name is Lily.',
          'D. I am nine.',
        ],
        answer: 'A. Fine, thank you.',
        keyPoint: '日常问候语与礼貌应答',
        stepByStep: '别人问 "How are you?"（你好吗），标准礼貌回答是 "Fine, thank you."。',
        dailyExample: '早上见到老师或同学问好，笑着回答 "Fine, thank you!" 特别有礼貌。',
      };
    case 'morality':
      return {
        stem: '与同学发生小摩擦时，下列哪种做法最有利于化解矛盾？',
        options: [
          'A. 冷静倾听对方想法，友善沟通',
          'B. 立刻大声争吵互不相让',
          'C. 在背后说对方坏话',
          'D. 从此再也不理会所有同学',
        ],
        answer: 'A. 冷静倾听对方想法，友善沟通',
        keyPoint: '换位思考与友善交往',
        stepByStep: '遇到分歧先深呼吸冷静下来，听一听对方的想法，往往很快就能解开误会。',
        dailyExample: '小组合作画黑板报意见不同时，轮流说出理由再投票，效率高又开心！',
      };
    case 'science':
      return {
        stem: '植物制造养分（光合作用）主要依靠哪个器官？',
        options: ['A. 绿叶', 'B. 根毛', 'C. 种子', 'D. 果皮'],
        answer: 'A. 绿叶',
        keyPoint: '植物叶片与光合作用',
        stepByStep: '绿叶中含有叶绿素，能在阳光照射下把水和二氧化碳转化为养分并释放氧气。',
        dailyExample: '阳台上的绿萝总把叶子朝向窗户阳光的方向长，就是为了多吸收光能！',
      };
    case 'physics':
      return {
        stem: '在串联电路中，如果其中一个小灯泡的灯丝断了，另一个小灯泡会怎样？',
        options: ['A. 立即熄灭', 'B. 变得更亮', 'C. 亮度不变', 'D. 闪烁发光'],
        answer: 'A. 立即熄灭',
        keyPoint: '串联电路电流路径唯一的特点',
        stepByStep: '串联电路只有一条电流通路，任意一处断开整个电路都变为断路，所有用电器停止工作。',
        dailyExample: '老式节日小彩灯串联在一起，坏了一颗整串就不亮了，正是这个原理。',
      };
    case 'chemistry':
      return {
        stem: '下列变化中，属于化学变化的是？',
        options: ['A. 铁钉生锈', 'B. 冰块融化', 'C. 玻璃破碎', 'D. 酒精挥发'],
        answer: 'A. 铁钉生锈',
        keyPoint: '物理变化与化学变化的本质区别（有无新物质生成）',
        stepByStep: '铁钉生锈生成了新物质氧化铁，属于化学变化；冰融化、玻璃碎、酒精挥发只是状态或形状改变。',
        dailyExample: '雨天淋湿的自行车链条不擦干容易出现红褐色铁锈，这就是缓慢氧化的化学变化。',
      };
    case 'biology':
      return {
        stem: '与动物细胞相比，植物细胞特有的结构包括细胞壁、叶绿体和什么？',
        options: ['A. 液泡', 'B. 细胞核', 'C. 细胞膜', 'D. 线粒体'],
        answer: 'A. 液泡',
        keyPoint: '动植物细胞结构的异同',
        stepByStep: '动植物细胞都有细胞膜、细胞质、细胞核和线粒体；植物细胞特有细胞壁、液泡和绿色部分的叶绿体。',
        dailyExample: '切西瓜流出的甜甜汁液，其实就是储存在植物细胞液泡里的细胞液！',
      };
    case 'geography':
      return {
        stem: '划分地球热带与北温带的重要纬线是？',
        options: ['A. 北回归线 (23.5°N)', 'B. 赤道 (0°)', 'C. 北极圈 (66.5°N)', 'D. 本初子午线 (0°经线)'],
        answer: 'A. 北回归线 (23.5°N)',
        keyPoint: '地球五带的划分界线',
        stepByStep: '南北回归线之间是热带，北回归线与北极圈之间是北温带，北极圈以北是北寒带。',
        dailyExample: '广东从化、汕头等地建有北回归线标志塔，夏至日正午可以看到“立竿无影”！',
      };
    case 'history':
      return {
        stem: '中国历史上第一个统一的多民族封建国家建立于哪个朝代？',
        options: ['A. 秦朝', 'B. 夏朝', 'C. 唐朝', 'D. 宋朝'],
        answer: 'A. 秦朝',
        keyPoint: '秦统一六国与中央集权制度建立',
        stepByStep: '公元前 221 年秦王嬴政灭六国建立秦朝，统一文字、货币和度量衡，奠定大一统格局。',
        dailyExample: '今天我们全国各地通用统一的汉字和计量单位，源头就来自秦始皇的“书同文、车同轨”。',
      };
  }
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

  const isJunior = grade >= 7;
  const stageLabel = isJunior ? '初中' : '小学';
  const studentLabel = isJunior ? '初中生' : '小学生';
  const subjectName = SUBJECT_EDITIONS[subject].name;
  const editionName = getSubjectEditionForGrade(subject, grade);
  const gradeLabel = getGradeLabel(grade);
  const semesterLabel = getSemesterLabel(semester);

  const selectedTypes: PromptQuestionKind[] =
    config.types.length > 0 ? [...config.types] : ['single', 'fill'];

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
  const presetLines =
    subjectPresets.length > 0
      ? subjectPresets.map((p) => `- \`${p.id}\`：${p.description}`).join('\n')
      : '- 当前学科暂未设专属示意图，可直接选用下方通用学科配图 ID 或留空后在预览页上传本地图片';

  const allPresetLines = SVG_PRESET_CATALOG.map(
    (p) => `- \`${p.id}\`（${SUBJECT_EDITIONS[p.subject].name}）：${p.description}`
  ).join('\n');

  const topicClause = topicHint.trim()
    ? `\n- 重点范围/单元主题：${topicHint.trim()}`
    : '';

  const svgSection = hasImage
    ? `\n### 可用内置配图 ID（共 21 款，看图题请直接填入 ID，系统自动渲染高清矢量图）\n${presetLines}\n（完整 21 款内置配图列表：\n${allPresetLines}\n）`
    : `\n### 可选内置配图 ID（如需出看图题，可在【配图】或 svgPreset 字段填入以下 ID）\n${presetLines}`;

  const sample = getSampleQuestionForSubject(subject, isJunior);

  if (outputFormat === 'json') {
    const exampleItems: Record<string, unknown>[] = [];

    if (subject === 'english' && hasListening) {
      exampleItems.push({
        题型: '听力',
        题干: 'Listen carefully. What is Amy going to do this Sunday?',
        听力原文:
          'Hi, I am Amy. This Sunday is sunny. I am going to visit the zoo with my parents.',
        选项: [
          'A. Visit the zoo',
          'B. Go to the library',
          'C. Play football',
          'D. Watch TV',
        ],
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
      const samplePreset = subjectPresets[0] ?? SVG_PRESET_CATALOG[0];
      exampleItems.push({
        题型: '单选',
        题干: `看图作答：${sample.stem}`,
        配图: samplePreset.id,
        配图说明: samplePreset.label,
        选项: [...sample.options],
        答案: sample.answer,
        考点: sample.keyPoint,
        解析: sample.stepByStep,
        生活例子: sample.dailyExample,
      });
    }

    if (exampleItems.length === 0) {
      exampleItems.push({
        题型: '单选',
        题干: sample.stem,
        选项: [...sample.options],
        答案: sample.answer,
        考点: sample.keyPoint,
        解析: sample.stepByStep,
        生活例子: sample.dailyExample,
      });
    }

    return [
      `你是一位熟悉人教社统编/人教版（FreePEP 同步教材）${stageLabel}${gradeLabel}${semesterLabel}${subjectName}教学的资深教研老师。`,
      `请为我生成 ${count} 道高质量同步练习题，直接输出一个 JSON 数组（可使用 \`\`\`json 代码块包裹），方便我一键导入「Cyber智学」题库。`,
      '',
      '### 出题要求',
      `- 学科年级：${stageLabel}${gradeLabel}${semesterLabel} · ${subjectName}（${editionName}）`,
      `- 题型分布：${typeLabelList}${topicClause}`,
      `- 难度适合${studentLabel}，语言清晰亲切，每题必须包含「考点」「解析」「生活例子」三段式讲解。`,
      hasListening
        ? '- 英语听力题请设置 `"题型": "听力"`，并填写 `"听力原文"` 字段（地道简短的英文句子/对话）。'
        : '',
      hasSpeaking
        ? '- 英语跟读题请设置 `"题型": "跟读"`，并填写 `"跟读句子"`（英文标准句）和可选 `"音标"`，`"答案"` 与 `"跟读句子"` 相同。'
        : '',
      svgSection,
      '',
      '### 输出 JSON 示例（字段名支持中文或英文，系统会自动识别）',
      '```json',
      JSON.stringify(exampleItems, null, 2),
      '```',
      '',
      `请严格按照上述结构生成 ${count} 道不重复的题目，直接开始输出。`,
    ]
      .filter(Boolean)
      .join('\n')
      .replace(/\n{3,}/g, '\n\n');
  }

  // Default: Natural Markdown format
  const markdownExamples: string[] = [];

  if (finalTypes.includes('single') || finalTypes.length === 0) {
    markdownExamples.push(
      [
        `1. 【单选】${sample.stem}`,
        ...sample.options,
        `答案：${sample.answer}`,
        `【考点】${sample.keyPoint}`,
        `解析：${sample.stepByStep}`,
        `【生活例子】${sample.dailyExample}`,
      ].join('\n')
    );
  }

  if (hasImage) {
    const preset = subjectPresets[0] ?? SVG_PRESET_CATALOG[0];
    markdownExamples.push(
      [
        `2. 【单选】看图回答问题（结合配图「${preset.label}」作答）：`,
        `【配图】${preset.id}`,
        `【配图说明】${preset.label}`,
        'A. 选项一',
        'B. 选项二',
        'C. 选项三',
        'D. 选项四',
        '答案：A. 选项一',
        '【考点】观察示意图关键信息并进行推理',
        '解析：先仔细观察图中的关键标注与结构关系，再对照选项逐一排查。',
        '【生活例子】平时做题养成画简图、看标注的好习惯，思路一下子就清楚了！',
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
        '【生活例子】去动物园看大熊猫时，试着用英语介绍 "My favourite animal is the panda!"。',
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
        '5. 【填空】请根据同步教材核心知识点补全横线内容：____。',
        '答案：标准答案',
        '【考点】核心概念准确记忆',
        '解析：结合人教版同步课本对应章节例题推导即可得出答案。',
        '【生活例子】把课本公式或概念讲给家人听，记忆最牢固！',
      ].join('\n')
    );
  }

  return [
    `你是一位熟悉人教社统编/人教版（FreePEP 同步教材）${stageLabel}${gradeLabel}${semesterLabel}${subjectName}教学的资深教研老师。`,
    `请帮我出 ${count} 道同步练习题，我可以直接复制到「Cyber智学」里自动解析成可交互习题。`,
    '',
    '### 出题要求',
    `- 适用年级与学科：${stageLabel}${gradeLabel}${semesterLabel} · ${subjectName}（${editionName}）`,
    `- 包含题型：${typeLabelList}${topicClause}`,
    '- 每道题按 `1. `、`2. ` 顺序编号，写清楚选项（如有）、`答案：`、`【考点】`、`解析：`、`【生活例子】`。',
    hasListening
      ? '- 英语听力题请标注 `【听力】` 并附 `【听力原文】`（简短清晰英文，系统会自动语音朗读）。'
      : '',
    hasSpeaking
      ? '- 英语跟读题请标注 `【跟读】` 并附 `【跟读句子】`（标准英文句）和可选 `【音标】`。'
      : '',
    svgSection,
    '',
    '### 推荐输出格式示例（直接照着这个格式出题即可）',
    markdownExamples.join('\n\n'),
    '',
    `请现在为我生成 ${count} 道贴合${editionName}教材、题干清晰、答案准确的新题！`,
  ]
    .filter(Boolean)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n');
}
