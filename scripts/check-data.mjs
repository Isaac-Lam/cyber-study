import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, '../src/data');
const packsDir = path.join(dataDir, 'packs');

const textbookTree = JSON.parse(fs.readFileSync(path.join(dataDir, 'textbookTree.json'), 'utf8'));
const taxonomy = JSON.parse(fs.readFileSync(path.join(dataDir, 'taxonomy.json'), 'utf8'));
const packFiles = fs.readdirSync(packsDir).filter((f) => f.endsWith('.json')).sort();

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
]);

const errors = [];
const pushError = (msg) => errors.push(msg);

// Index all units from textbookTree.json
const treeUnits = new Map();
for (const gradeObj of textbookTree.grades || []) {
  for (const [subjKey, subjObj] of Object.entries(gradeObj.subjects || {})) {
    for (const edition of subjObj.editions || []) {
      for (const [semKey, semObj] of Object.entries(edition.semesters || {})) {
        for (const unit of semObj.units || []) {
          if (treeUnits.has(unit.id)) {
            pushError(`Duplicate unit ID in textbookTree.json: ${unit.id}`);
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

const taxonomyTags = taxonomy.tags || {};
const seenQuestionIds = new Map();
let totalQuestions = 0;

if (packFiles.length === 0) {
  pushError('No pack JSON files found in src/data/packs');
}

for (const file of packFiles) {
  const pack = JSON.parse(fs.readFileSync(path.join(packsDir, file), 'utf8'));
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

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      totalQuestions++;
      const loc = `${file}:${unitId}[${i}] (${q.id || 'no-id'})`;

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

      if (q.svgPreset !== undefined && q.svgPreset !== null && q.svgPreset !== '') {
        if (typeof q.svgPreset !== 'string' || !VALID_SVG_PRESETS.has(q.svgPreset)) {
          pushError(`${loc}: invalid svgPreset "${q.svgPreset}"`);
        }
      }

      if (q.type === 'single' || q.type === 'boolean' || q.type === 'judge') {
        if (!Array.isArray(q.options) || q.options.length === 0) {
          pushError(`${loc}: missing/empty options for type "${q.type}"`);
        } else {
          if (q.options.some((o) => typeof o !== 'string' || !o.trim())) {
            pushError(`${loc}: empty option in options`);
          }
          if (new Set(q.options).size !== q.options.length) {
            pushError(`${loc}: duplicate options`);
          }
          if (!q.options.includes(q.answer)) {
            pushError(`${loc}: answer "${q.answer}" not in options`);
          }
        }
        if ((q.type === 'boolean' || q.type === 'judge') && q.answer !== '正确' && q.answer !== '错误') {
          pushError(`${loc}: unexpected boolean/judge answer "${q.answer}"`);
        }
      } else if (q.type === 'fill') {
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
          if (q.options.some((o) => typeof o !== 'string' || !o.trim())) {
            pushError(`${loc}: empty option in listening options`);
          }
          if (new Set(q.options).size !== q.options.length) {
            pushError(`${loc}: duplicate listening options`);
          }
          if (!q.options.includes(q.answer)) {
            pushError(`${loc}: listening answer "${q.answer}" not in options`);
          }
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
for (const [unitId, unit] of treeUnits.entries()) {
  if (unit.questionCount === 0) {
    zeroQuestionUnits++;
    pushError(`textbookTree unit "${unitId}" has 0 questions`);
  }
}

console.log(
  `Data check: ${packFiles.length} packs, ${totalQuestions} questions, ${treeUnits.size} units, ${Object.keys(taxonomyTags).length} tags, ${zeroQuestionUnits} zero-question units, ${errors.length} errors.`
);

if (errors.length > 0) {
  console.error('Errors (showing up to 20):');
  for (const err of errors.slice(0, 20)) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}
