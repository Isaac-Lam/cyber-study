export function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function looksLikeCsv(rawText: string): boolean {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return false;
  const header = lines[0];
  if (!header.includes(',')) return false;
  const headerLower = header.toLowerCase();
  return (
    headerLower.includes('stem') ||
    headerLower.includes('answer') ||
    header.includes('题干') ||
    header.includes('题目') ||
    header.includes('答案')
  );
}

// Inline option splitter for single-line options like "A. apple   B. banana   C. pear"
