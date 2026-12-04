const OPTION_PREFIX_RE =
  /^(?:[（(][A-Fa-f][)）][.．、:：\s]*|[A-Fa-f][、)）:：．]\s*|[A-Fa-f]\.(?:\s+|(?=[^A-Za-z.\s])))/u;

/**
 * Strip a leading choice label (e.g. "A. ", "B．", "C、", "(A)", "D)") from an option string
 * without depending on the option's array index and without mangling abbreviations
 * such as "A.M.", "B.C.", or "A.D.".
 */
export function stripOptionPrefix(option: string): string {
  const trimmed = option.trim();
  if (!trimmed) return '';
  const stripped = trimmed.replace(OPTION_PREFIX_RE, '').trim();
  return stripped.length > 0 ? stripped : trimmed;
}

/**
 * Match both "boolean" and legacy "judge" question types, aligning frontend
 * rendering with scripts/check-data.mjs.
 */
export function isBooleanQuestionType(type: string): boolean {
  return type === 'boolean' || type === 'judge';
}
