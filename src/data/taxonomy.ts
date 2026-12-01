import rawTaxonomy from './taxonomy.json';
import type { KnowledgeTagMeta, SubjectId } from '../types/study';

interface RawTaxonomyFile {
  readonly version: string;
  readonly sourceReference: string;
  readonly tags: Readonly<Record<string, KnowledgeTagMeta>>;
}

const TAXONOMY = rawTaxonomy as unknown as RawTaxonomyFile;

export const KNOWLEDGE_TAG_MAP: Readonly<Record<string, KnowledgeTagMeta>> =
  TAXONOMY.tags;

export const ALL_KNOWLEDGE_TAGS: readonly KnowledgeTagMeta[] =
  Object.values(KNOWLEDGE_TAG_MAP);

export function getKnowledgeTagMeta(code: string): KnowledgeTagMeta | undefined {
  return KNOWLEDGE_TAG_MAP[code];
}

export function getKnowledgeTagLabel(code: string): string {
  return KNOWLEDGE_TAG_MAP[code]?.label ?? code;
}

export function getKnowledgeTagsBySubject(
  subject: SubjectId
): readonly KnowledgeTagMeta[] {
  return ALL_KNOWLEDGE_TAGS.filter((t) => t.subject === subject);
}

export function getDefaultKnowledgeTagForSubject(subject: SubjectId): string {
  const firstMatch = ALL_KNOWLEDGE_TAGS.find((t) => t.subject === subject);
  if (firstMatch) return firstMatch.code;
  if (subject === 'chinese') return 'CH-READ-CENTRAL';
  if (subject === 'math') return 'MA-CALC-MULT-DIV';
  if (subject === 'english') return 'EN-ORAL-GREETING';
  return `${subject.toUpperCase()}-CORE`;
}
