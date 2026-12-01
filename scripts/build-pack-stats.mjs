#!/usr/bin/env node
/**
 * Generate lightweight exact question-count stats (`src/data/packStats.json`)
 * from all modular grade-subject packs in `src/data/packs/`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const packsDir = path.join(rootDir, 'src', 'data', 'packs');
const outPath = path.join(rootDir, 'src', 'data', 'packStats.json');

const packFiles = fs
  .readdirSync(packsDir)
  .filter((f) => /^g[1-9]-[a-z]+\.json$/i.test(f))
  .sort();

let totalQuestions = 0;
const bySubject = {};
const byGradeSubject = {};
const byUnit = {};

for (const file of packFiles) {
  const pack = JSON.parse(fs.readFileSync(path.join(packsDir, file), 'utf8'));
  const subject = pack.subject;
  const gradeKey = `g${pack.grade}-${subject}`;
  let packCount = 0;
  for (const [unitId, list] of Object.entries(pack.units || {})) {
    const count = Array.isArray(list) ? list.length : 0;
    byUnit[unitId] = (byUnit[unitId] || 0) + count;
    packCount += count;
  }
  bySubject[subject] = (bySubject[subject] || 0) + packCount;
  byGradeSubject[gradeKey] = packCount;
  totalQuestions += packCount;
}

const payload = {
  totalQuestions,
  bySubject,
  byGradeSubject,
  byUnit,
};

fs.writeFileSync(outPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
console.log(
  `Generated packStats.json: total=${totalQuestions}, subjects=${Object.keys(bySubject).length}, units=${Object.keys(byUnit).length}`
);
