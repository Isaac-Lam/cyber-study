import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, '../src/data');
const packsDir = path.join(dataDir, 'packs');

const VALID_SUBJECTS = new Set([
  'chinese',
  'math',
  'english',
  'morality',
  'science',
  'history',
  'geography',
  'biology',
  'physics',
  'chemistry',
]);

const VALID_SVG_PRESETS = new Set([
  'math-clock-3-15',
  'math-clock-8-30',
  'math-rect-8x5',
  'math-square-6',
  'math-fraction-3-4',
  'math-numberline-0-10',
  'math-route-school',
  'math-triangle-angle',
  'cn-spring-park',
  'cn-poem-boat',
  'cn-library-read',
  'cn-autumn-harvest',
  'en-weather-sunny',
  'en-fruit-basket',
  'en-zoo-animals',
  'en-classroom-desk',
  'phy-circuit-series',
  'bio-plant-cell',
  'chem-lab-flask',
  'geo-latitude-zones',
  'his-dynasty-timeline',
]);

const FORBIDDEN_LEGACY_RE =
  /ChinaTextbook|TapXWorld|广州教科版|Module 1 Hobbies|Dim Sum|Where are you from\? Guangzhou|Dr Sun Yatsen|Where did you go on vacation\?/;

const CHOICE_PREFIX_RE = /^[A-D](?:\.\s+|[．、]\s*)(?=\S)/u;
const OPEN_ENDED_FILL_PROMPT_RE =
  /(?:写一个完整的句子|写一句(?:表达体会|完整|通顺)?的话|写一句话|写一段话|写几句话|仿写(?:一个|一句)?句子|用[“"「].+?[”"」]造句|谈谈你的(?:感受|体会|看法)|说说你的(?:感受|体会|看法))/u;

/**
 * Strip a leading A-D choice label without mangling abbreviations such as "A.M." or "B.C.".
 */
export function stripChoicePrefix(option) {
  if (typeof option !== 'string') return option;
  return option.trim().replace(CHOICE_PREFIX_RE, '').trim();
}

export function isOpenEndedFillPrompt(stem) {
  return typeof stem === 'string' && OPEN_ENDED_FILL_PROMPT_RE.test(stem);
}

export function validateChoiceOptions(
  q,
  {
    loc,
    pushError,
    optionLabel = 'options',
    duplicateLabel = 'duplicate options',
    answerLabel = 'answer',
  }
) {
  if (q.options.some((o) => typeof o !== 'string' || !o.trim())) {
    pushError(`${loc}: empty option in ${optionLabel}`);
  }
  const optionTexts = q.options.map((option) => stripChoicePrefix(option));
  if (new Set(optionTexts).size !== q.options.length) {
    pushError(`${loc}: ${duplicateLabel}`);
  }
  if (!q.options.includes(q.answer)) {
    pushError(`${loc}: ${answerLabel} "${q.answer}" not in options`);
  }
}

export function validateQuestionTypeFields(q, { loc, pushError }) {
  if (q.type === 'single' || q.type === 'boolean' || q.type === 'judge') {
    if (!Array.isArray(q.options) || q.options.length === 0) {
      pushError(`${loc}: missing/empty options for type "${q.type}"`);
    } else {
      validateChoiceOptions(q, { loc, pushError });
    }
    if ((q.type === 'boolean' || q.type === 'judge') && q.answer !== '正确' && q.answer !== '错误') {
      pushError(`${loc}: unexpected boolean/judge answer "${q.answer}"`);
    }
  } else if (q.type === 'fill') {
    if (isOpenEndedFillPrompt(q.stem)) {
      pushError(`${loc}: open-ended writing prompt cannot be graded as an exact-match blank`);
    }
    if (typeof q.answer !== 'string' || !q.answer.trim()) {
      pushError(`${loc}: empty fill answer`);
    }
  } else if (q.type === 'listening') {
    const hasListeningText = typeof q.listeningText === 'string' && q.listeningText.trim().length > 0;
    const hasAudioUrl = typeof q.audioUrl === 'string' && q.audioUrl.trim().length > 0;
    if (!hasListeningText && !hasAudioUrl) {
      pushError(`${loc}: listening question requires non-empty listeningText or audioUrl`);
    }
    if (Array.isArray(q.options) && q.options.length > 0) {
      validateChoiceOptions(q, {
        loc,
        pushError,
        optionLabel: 'listening options',
        duplicateLabel: 'duplicate listening options',
        answerLabel: 'listening answer',
      });
    } else if (typeof q.answer !== 'string' || !q.answer.trim()) {
      pushError(`${loc}: empty listening answer`);
    }
  } else if (q.type === 'speaking') {
    if (typeof q.speakingTarget !== 'string' || !q.speakingTarget.trim()) {
      pushError(`${loc}: speaking question requires non-empty speakingTarget`);
    } else if (q.answer !== q.speakingTarget) {
      pushError(`${loc}: speaking answer "${q.answer}" must match speakingTarget "${q.speakingTarget}"`);
    }
  } else {
    pushError(`${loc}: unknown question type "${q.type}"`);
  }
}

export function runDataCheck() {
const textbookTree = JSON.parse(fs.readFileSync(path.join(dataDir, 'textbookTree.json'), 'utf8'));
const taxonomy = JSON.parse(fs.readFileSync(path.join(dataDir, 'taxonomy.json'), 'utf8'));
const freepepCatalog = JSON.parse(fs.readFileSync(path.join(dataDir, 'freepepCatalog.json'), 'utf8'));
const packFiles = fs.readdirSync(packsDir).filter((f) => f.endsWith('.json')).sort();

const errors = [];
const pushError = (msg) => errors.push(msg);

// Legacy string guard across data files
for (const file of ['textbookTree.json', 'taxonomy.json', 'freepepCatalog.json']) {
  const raw = fs.readFileSync(path.join(dataDir, file), 'utf8');
  if (FORBIDDEN_LEGACY_RE.test(raw)) {
    pushError(`${file} still contains forbidden legacy reference (ChinaTextbook/TapXWorld/广州教科版)`);
  }
}

if (!Array.isArray(freepepCatalog.books) || freepepCatalog.books.length === 0) {
  pushError('freepepCatalog.json has no books');
}

// Index all units from textbookTree.json
const treeUnits = new Map();
const coveredGrades = new Set();
const coveredSubjects = new Set();

for (const gradeObj of textbookTree.grades || []) {
  if (!Number.isInteger(gradeObj.grade) || gradeObj.grade < 1 || gradeObj.grade > 9) {
    pushError(`Invalid grade in textbookTree.json: ${gradeObj.grade}`);
  }
  coveredGrades.add(gradeObj.grade);

  for (const [subjKey, subjObj] of Object.entries(gradeObj.subjects || {})) {
    if (!VALID_SUBJECTS.has(subjKey)) {
      pushError(`Invalid subject "${subjKey}" in textbookTree.json grade ${gradeObj.grade}`);
    }
    coveredSubjects.add(subjKey);

    for (const edition of subjObj.editions || []) {
      for (const [semKey, semObj] of Object.entries(edition.semesters || {})) {
        if (!semObj.freePepBookId || !semObj.freePepReaderUrl?.startsWith('https://book.pep.com.cn/')) {
          pushError(`g${gradeObj.grade} ${subjKey} ${semKey}: missing valid FreePEP bookId/readerUrl`);
        }
        for (const unit of semObj.units || []) {
          if (treeUnits.has(unit.id)) {
            pushError(`Duplicate unit ID in textbookTree.json: ${unit.id}`);
          }
          if (!unit.freePepBookId || !unit.freePepReaderUrl?.startsWith('https://book.pep.com.cn/')) {
            pushError(`Unit "${unit.id}" missing valid FreePEP bookId/readerUrl`);
          }
          treeUnits.set(unit.id, {
            ...unit,
            grade: gradeObj.grade,
            subject: subjKey,
            semester: semKey,
            questionCount: 0,
          });
        }
      }
    }
  }
}

for (let g = 1; g <= 9; g++) {
  if (!coveredGrades.has(g)) pushError(`Missing grade ${g} in textbookTree.json`);
}
for (const s of VALID_SUBJECTS) {
  if (!coveredSubjects.has(s)) pushError(`Missing subject "${s}" in textbookTree.json`);
}

const taxonomyTags = taxonomy.tags || {};
const seenQuestionIds = new Map();
const seenStems = new Map();
let totalQuestions = 0;
let crossUnitDuplicateStems = 0;

function normalizeStemKey(stem) {
  return stem
    .normalize('NFKC')
    .toLowerCase()
    .replace(/【[^】]{1,30}】/gu, '')
    .replace(/[\s，。！？、；：“”‘’（）()_\[\]"'?!.,:;—\-·]+/gu, '');
}

if (packFiles.length === 0) {
  pushError('No pack JSON files found in src/data/packs');
}

for (const file of packFiles) {
  const raw = fs.readFileSync(path.join(packsDir, file), 'utf8');
  if (FORBIDDEN_LEGACY_RE.test(raw)) {
    pushError(`${file} still contains forbidden legacy reference (ChinaTextbook/TapXWorld/广州教科版)`);
  }
  const pack = JSON.parse(raw);

  if (!VALID_SUBJECTS.has(pack.subject)) {
    pushError(`${file}: invalid subject "${pack.subject}"`);
  }
  if (!Number.isInteger(pack.grade) || pack.grade < 1 || pack.grade > 9) {
    pushError(`${file}: invalid grade "${pack.grade}"`);
  }

  for (const [unitId, questions] of Object.entries(pack.units || {})) {
    const treeUnit = treeUnits.get(unitId);
    if (!treeUnit) {
      pushError(`${file}: unknown unitId "${unitId}"`);
      continue;
    }
    if (treeUnit.grade !== pack.grade || treeUnit.subject !== pack.subject) {
      pushError(
        `${file}: unit "${unitId}" grade/subject (${treeUnit.grade}/${treeUnit.subject}) mismatches pack (${pack.grade}/${pack.subject})`
      );
    }
    treeUnit.questionCount += questions.length;
    const seenUnitStems = new Map();

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      totalQuestions++;
      const loc = `${file}:${unitId}[${i}] (${q.id || 'no-id'})`;
      if (typeof q.id === 'string' && q.id.startsWith('thl529-')) {
        pushError(`${loc}: retired external question must not be included in public packs`);
      }
      if (typeof q.stem === 'string') {
        const key = normalizeStemKey(q.stem);
        if (key) {
          if (seenUnitStems.has(key)) {
            pushError(`${loc}: duplicate stem within unit "${unitId}" (first seen at ${seenUnitStems.get(key)})`);
          } else {
            seenUnitStems.set(key, loc);
          }
          const packStemKey = `${pack.subject}::${key}`;
          const previous = seenStems.get(packStemKey);
          const original = typeof q.id === 'string' && q.id.startsWith('original-');
          if (previous) {
            crossUnitDuplicateStems += 1;
            if (previous.original || original) {
              pushError(`${loc}: original question repeats stem of ${previous.loc}`);
            }
          }
          if (!previous || original) seenStems.set(packStemKey, { original, loc });
        }
      }

      if (typeof q.id !== 'string' || !q.id.trim()) {
        pushError(`${loc}: missing/empty id`);
      } else if (seenQuestionIds.has(q.id)) {
        pushError(`${loc}: duplicate question id "${q.id}" (first seen at ${seenQuestionIds.get(q.id)})`);
      } else {
        seenQuestionIds.set(q.id, loc);
      }

      for (const field of ['type', 'difficulty', 'stem', 'answer', 'knowledgeTag', 'textbookPdfPath']) {
        if (typeof q[field] !== 'string' || !q[field].trim()) {
          pushError(`${loc}: missing/empty field "${field}"`);
        }
      }

      if (q.textbookPdfPath && q.textbookPdfPath !== treeUnit.textbookPdfPath) {
        pushError(`${loc}: textbookPdfPath "${q.textbookPdfPath}" != unit "${treeUnit.textbookPdfPath}"`);
      }
      if (!q.freePepBookId || !q.freePepReaderUrl?.startsWith('https://book.pep.com.cn/')) {
        pushError(`${loc}: missing/invalid freePepBookId or freePepReaderUrl`);
      }

      if (q.svgPreset !== undefined && q.svgPreset !== null && q.svgPreset !== '') {
        if (typeof q.svgPreset !== 'string' || !VALID_SVG_PRESETS.has(q.svgPreset)) {
          pushError(`${loc}: invalid svgPreset "${q.svgPreset}"`);
        }
      }

      validateQuestionTypeFields(q, { loc, pushError });

      const tagMeta = taxonomyTags[q.knowledgeTag];
      if (!tagMeta) {
        pushError(`${loc}: unknown knowledgeTag "${q.knowledgeTag}"`);
      } else {
        if (tagMeta.subject !== pack.subject) {
          pushError(`${loc}: tag "${q.knowledgeTag}" subject "${tagMeta.subject}" != pack "${pack.subject}"`);
        }
        if (!Array.isArray(tagMeta.grades) || !tagMeta.grades.includes(pack.grade)) {
          pushError(`${loc}: tag "${q.knowledgeTag}" grades ${JSON.stringify(tagMeta.grades)} excludes pack grade ${pack.grade}`);
        }
      }

      const exp = q.explanation;
      if (!exp || typeof exp !== 'object') {
        pushError(`${loc}: missing explanation object`);
      } else {
        for (const step of ['keyPointHint', 'stepByStep', 'dailyExample']) {
          if (typeof exp[step] !== 'string' || !exp[step].trim()) {
            pushError(`${loc}: missing/empty explanation.${step}`);
          }
        }
      }
    }
  }
}

let zeroQuestionUnits = 0;
let underMinUnits = 0;
for (const [unitId, unit] of treeUnits.entries()) {
  if (unit.questionCount === 0) {
    zeroQuestionUnits++;
    pushError(`textbookTree unit "${unitId}" has 0 questions`);
  } else if (unit.questionCount < 2) {
    underMinUnits++;
    pushError(`textbookTree unit "${unitId}" has only ${unit.questionCount} question(s) (minimum 2 required)`);
  }
}

// Verify packStats.json matches actual pack totals
const packStatsPath = path.join(dataDir, 'packStats.json');
if (!fs.existsSync(packStatsPath)) {
  pushError('Missing src/data/packStats.json (run node scripts/build-pack-stats.mjs)');
} else {
  const packStats = JSON.parse(fs.readFileSync(packStatsPath, 'utf8'));
  if (packStats.totalQuestions !== totalQuestions) {
    pushError(
      `packStats.json totalQuestions (${packStats.totalQuestions}) != actual (${totalQuestions}); run node scripts/build-pack-stats.mjs`
    );
  }
  for (const [unitId, unit] of treeUnits.entries()) {
    if ((packStats.byUnit?.[unitId] ?? 0) !== unit.questionCount) {
      pushError(
        `packStats.json unit "${unitId}" (${packStats.byUnit?.[unitId] ?? 0}) != actual (${unit.questionCount})`
      );
    }
  }
}

// Soft quality signals (warnings): explanation template reuse + multimedia coverage.
const dailyExampleCounts = new Map();
let listeningCount = 0;
let speakingCount = 0;
let svgCount = 0;
for (const file of packFiles) {
  const pack = JSON.parse(fs.readFileSync(path.join(packsDir, file), 'utf8'));
  for (const questions of Object.values(pack.units || {})) {
    for (const q of questions) {
      if (q.type === 'listening') listeningCount += 1;
      if (q.type === 'speaking') speakingCount += 1;
      if (q.svgPreset) svgCount += 1;
      const daily = q.explanation?.dailyExample;
      if (typeof daily === 'string' && daily.trim()) {
        dailyExampleCounts.set(daily, (dailyExampleCounts.get(daily) || 0) + 1);
      }
    }
  }
}
const topDupes = [...dailyExampleCounts.entries()]
  .sort((a, b) => b[1] - a[1])
  .slice(0, 3);
const maxDup = topDupes[0]?.[1] || 0;
const uniqueDaily = dailyExampleCounts.size;
const warnings = [];
if (maxDup > 100) {
  warnings.push(
    `explanation.dailyExample heavily reused (top count=${maxDup}, unique=${uniqueDaily}/${totalQuestions}) — consider diversifying templates`
  );
}
if (listeningCount < Math.max(18, packFiles.length)) {
  warnings.push(
    `listening coverage low: ${listeningCount} listening questions across ${packFiles.length} packs`
  );
}
if (speakingCount < Math.max(18, packFiles.length)) {
  warnings.push(
    `speaking coverage low: ${speakingCount} speaking questions across ${packFiles.length} packs`
  );
}
if (svgCount < 30) {
  warnings.push(`svgPreset coverage low: only ${svgCount} illustrated questions`);
}
if (crossUnitDuplicateStems > 0) {
  warnings.push(
    `cross-unit duplicate stems detected across packs: ${crossUnitDuplicateStems} extra copies (runtime deduplication active)`
  );
}

console.log(
  `Data check: ${packFiles.length} packs, ${totalQuestions} questions, ${treeUnits.size} units, ${Object.keys(taxonomyTags).length} tags, ${freepepCatalog.books.length} FreePEP books, ${zeroQuestionUnits} zero-question units, ${underMinUnits} under-min units, listening=${listeningCount}, speaking=${speakingCount}, svg=${svgCount}, ${errors.length} errors, ${warnings.length} warnings.`
);
for (const w of warnings) {
  console.warn(`WARN: ${w}`);
}

if (errors.length > 0) {
  console.error('Errors (showing up to 20):');
  for (const err of errors.slice(0, 20)) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}
}

const isMainModule =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  runDataCheck();
}
