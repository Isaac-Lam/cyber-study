import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outPath = path.resolve(__dirname, '../src/data/freepepCatalog.json');

const RAW_BASE = 'https://raw.githubusercontent.com/siknet/FreePEP/main';

const SUBJECT_MAP = {
  语文: 'chinese',
  数学: 'math',
  英语: 'english',
  道德与法治: 'morality',
  科学: 'science',
  历史: 'history',
  地理: 'geography',
  生物学: 'biology',
  物理: 'physics',
  化学: 'chemistry',
};

const GRADE_MAP = {
  一年级: 1,
  二年级: 2,
  三年级: 3,
  四年级: 4,
  五年级: 5,
  六年级: 6,
  七年级: 7,
  八年级: 8,
  九年级: 9,
};

const CC_MAP = {
  上册: 'upper',
  下册: 'lower',
  全一册: 'full',
};

function sanitizeTitle(title) {
  return String(title || '')
    .replace(/[\\/:*?"<>|]/g, '_')
    .trim();
}

function normalizeForMatch(str) {
  return String(str || '')
    .replace(/\.pdf$/i, '')
    .replace(/^(小学|初中)\s*[一二三四五六七八九]年级\s*六三学制\s*/g, '')
    .replace(/^义务教育教科书/g, '')
    .replace(/[·・\s()（）\-_—]/g, '')
    .toLowerCase();
}

function parsePdfMarkdownLinks(mdText) {
  const entries = [];
  const regex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+\.pdf)\)/gi;
  let match;
  while ((match = regex.exec(mdText)) !== null) {
    entries.push({
      label: match[1].trim(),
      url: match[2].trim(),
      norm: normalizeForMatch(match[1]),
    });
  }
  // Also handle plain URLs if any
  const urlRegex = /(https?:\/\/[^\s"'<>]+\/file\/([^\s"'<>]+\.pdf))/gi;
  while ((match = urlRegex.exec(mdText)) !== null) {
    const url = match[1].trim();
    const fileName = decodeURIComponent(match[2]);
    if (!entries.some((e) => e.url === url)) {
      entries.push({
        label: fileName.replace(/\.pdf$/i, ''),
        url,
        norm: normalizeForMatch(fileName),
      });
    }
  }
  return entries;
}

function scoreCandidate(book) {
  let score = 0;
  const title = book.title || '';
  const id = String(book.id || '');
  // Prefer PEP 3rd-grade start for primary English
  if (book.xk === '英语') {
    if (title.includes('PEP') && title.includes('三年级起点')) score += 1000;
    else if (title.includes('精通')) score += 200;
    else if (title.includes('一年级起点')) score += 100;
    else score += 500;
  }
  // Prefer newer 2024-2026 editions over 2013/2014
  const yearMatch = id.match(/(\d{2})\d$/);
  if (yearMatch) {
    const yy = Number(yearMatch[1]);
    score += yy * 10;
  }
  if (title.includes('2026') || title.includes('2025') || title.includes('2024')) {
    score += 500;
  }
  // Numeric id tiebreaker
  score += Number(id.slice(-4)) || 0;
  return score;
}

async function fetchText(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`);
  }
  return res.text();
}

async function main() {
  console.log('Fetching FreePEP catalog and PDF lists...');
  const [catalogRaw, txtListRaw, juniorTxtListRaw] = await Promise.all([
    fetchText(`${RAW_BASE}/pep_catalog.json`),
    fetchText(`${RAW_BASE}/txtlist.md`),
    fetchText(`${RAW_BASE}/789txtlist.md`),
  ]);

  const catalog = JSON.parse(catalogRaw);
  const pdfLinks = [
    ...parsePdfMarkdownLinks(txtListRaw),
    ...parsePdfMarkdownLinks(juniorTxtListRaw),
  ];

  const grouped = new Map();

  for (const item of catalog) {
    if (item.xd !== '小学（六三学制）' && item.xd !== '初中（六三学制）') continue;
    const subjectId = SUBJECT_MAP[item.xk];
    const grade = GRADE_MAP[item.nj];
    const semester = CC_MAP[item.cc];
    if (!subjectId || !grade || !semester) continue;
    // Skip science activity workbook
    if (subjectId === 'science' && item.title.includes('学生活动手册')) continue;
    // Skip primary English for G1-G2 if any
    if (subjectId === 'english' && grade <= 2) continue;

    const key = `${grade}|${subjectId}|${semester}`;
    const existing = grouped.get(key);
    if (!existing || scoreCandidate(item) > scoreCandidate(existing)) {
      grouped.set(key, item);
    }
  }

  const books = [];
  for (const [key, item] of grouped.entries()) {
    const [gradeStr, subjectId, semester] = key.split('|');
    const grade = Number(gradeStr);
    const normTitle = normalizeForMatch(item.title);
    const matchedPdf =
      pdfLinks.find((p) => p.norm === normTitle) ||
      pdfLinks.find((p) => p.norm.includes(normTitle) || normTitle.includes(p.norm)) ||
      null;

    books.push({
      grade,
      stage: grade <= 6 ? 'primary' : 'junior',
      subject: subjectId,
      subjectLabel: item.xk,
      semester,
      semesterLabel: item.cc,
      freePepBookId: String(item.id),
      freePepBookTitle: item.title,
      freePepReaderUrl: item.pdfurl || `https://book.pep.com.cn/${item.id}/`,
      freePepPdfUrl: matchedPdf ? matchedPdf.url : null,
      textbookPdfPath: `downloads/义务教育（六三学制）/${item.nj}/${sanitizeTitle(item.title)}.pdf`,
      thumbUrl: item.thumb || null,
    });
  }

  books.sort((a, b) => a.grade - b.grade || a.subject.localeCompare(b.subject) || a.semester.localeCompare(b.semester));

  const output = {
    sourceRepo: 'https://github.com/siknet/FreePEP',
    readerBaseUrl: 'https://book.pep.com.cn',
    syncedAt: new Date().toISOString().slice(0, 10),
    totalBooks: books.length,
    books,
  };

  fs.writeFileSync(outPath, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.log(`Wrote ${books.length} FreePEP books to ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
