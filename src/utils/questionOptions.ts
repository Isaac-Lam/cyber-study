const OPTION_PREFIX_RE = /^[A-F](?:\.\s+|[．、]\s*)(?=\S)/u;

/**
 * Strip a leading choice label (e.g. "A. ", "B．", "C、") from an option string
 * without depending on the option's array index and without mangling abbreviations
 * such as "A.M." or "B.C." where no whitespace follows the ASCII period.
 */
export function stripOptionPrefix(option: string): string {
  const trimmed = option.trim();
  return trimmed.replace(OPTION_PREFIX_RE, '').trim();
}

/**
 * Match both "boolean" and legacy "judge" question types, aligning frontend
 * rendering with scripts/check-data.mjs.
 */
export function isBooleanQuestionType(type: string): boolean {
  return type === 'boolean' || type === 'judge';
}
