/**
 * Strip a leading choice-label prefix (e.g. `A. `, `B、`, `(C)`, `D)`) from an option
 * string for display next to an external letter badge, without depending on the option's
 * array index and without mangling English abbreviations such as `A.M.`, `B.C.`, `A.D.`.
 */
const OPTION_PREFIX_RE =
  /^(?:[（(][A-Fa-f][)）][.．、:：\s]*|[A-Fa-f][、)）:：．]\s*|[A-Fa-f]\.(?:\s+|(?=[^A-Za-z.\s])))/;

export function stripOptionPrefix(option: string): string {
  const trimmed = option.trim();
  if (!trimmed) return '';
  const stripped = trimmed.replace(OPTION_PREFIX_RE, '').trim();
  return stripped.length > 0 ? stripped : trimmed;
}
