export function tryExtractJson(rawText: string): unknown | null {
  const candidates: string[] = [];

  // 1. Check fenced ```json ... ``` or ``` ... ``` blocks
  const fenceRegex = /```(?:json|JSON)?\s*([\s\S]*?)```/g;
  let match: RegExpExecArray | null = fenceRegex.exec(rawText);
  while (match !== null) {
    const inner = match[1].trim();
    if (inner.startsWith('[') || inner.startsWith('{')) {
      candidates.push(inner);
    }
    match = fenceRegex.exec(rawText);
  }

  // 2. Direct trimmed JSON
  const trimmed = rawText.trim();
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    candidates.push(trimmed);
  }

  // 3. Extract outermost [...] or {...} from surrounding AI prose
  const firstBracket = trimmed.indexOf('[');
  const lastBracket = trimmed.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    candidates.push(trimmed.slice(firstBracket, lastBracket + 1));
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate) as unknown;
    } catch {
      // Retry after removing trailing commas before ] or }
      try {
        const cleaned = candidate.replace(/,\s*([\]}])/g, '$1');
        return JSON.parse(cleaned) as unknown;
      } catch {
        // Continue trying next candidate
      }
    }
  }

  return null;
}

