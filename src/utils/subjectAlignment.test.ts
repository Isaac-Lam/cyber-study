import { describe, expect, it } from 'vitest';
import { TREND_FILTER_TABS } from '../components/AccuracyTrendChart';
import { KNOWLEDGE_SUBJECT_TABS } from '../components/KnowledgeTagAnalytics';
import {
  IMPORT_SUBJECT_IDS,
  resolveGradeForSubject,
} from '../components/questionImport/importConstants';
import { buildAiPromptTemplate } from '../data/aiPromptTemplates';
import {
  ALL_SUBJECT_IDS,
  getSubjectsForGrade,
  getUnitsForSelection,
  SUBJECT_EDITIONS,
} from '../data/curriculumData';
import type { SubjectId } from '../types/study';
import { parseSmartQuestions } from './smartQuestionParser';

const EXPECTED_TEN_SUBJECTS: readonly SubjectId[] = [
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
];

describe('10-subject alignment across Import Modal, AI Prompt Templates, and Records Analytics', () => {
  it('exposes all 10 K12 subjects in IMPORT_SUBJECT_IDS in canonical order', () => {
    expect(IMPORT_SUBJECT_IDS).toEqual(EXPECTED_TEN_SUBJECTS);
    expect(IMPORT_SUBJECT_IDS).toEqual(ALL_SUBJECT_IDS);
    expect(IMPORT_SUBJECT_IDS.map((id) => SUBJECT_EDITIONS[id].name)).toEqual([
      '语文',
      '数学',
      '英语',
      '道德与法治',
      '科学',
      '历史',
      '地理',
      '生物',
      '物理',
      '化学',
    ]);
  });

  it('aligns KnowledgeTagAnalytics subject tabs with AccuracyTrendChart (全科 + all 10 subjects)', () => {
    expect(KNOWLEDGE_SUBJECT_TABS).toHaveLength(11);
    expect(KNOWLEDGE_SUBJECT_TABS[0]).toEqual({ id: 'all', label: '全科' });
    expect(KNOWLEDGE_SUBJECT_TABS.slice(1).map((t) => t.id)).toEqual(
      EXPECTED_TEN_SUBJECTS
    );
    expect(KNOWLEDGE_SUBJECT_TABS.slice(1).map((t) => t.label)).toEqual(
      TREND_FILTER_TABS.slice(1).map((t) => t.label)
    );
  });

  it('resolves a valid grade with textbook units when switching to any of the 10 subjects', () => {
    for (const subject of EXPECTED_TEN_SUBJECTS) {
      const gradeFromPrimary = resolveGradeForSubject(subject, 3);
      expect(getSubjectsForGrade(gradeFromPrimary)).toContain(subject);
      expect(getUnitsForSelection(gradeFromPrimary, 'upper', subject).length).toBeGreaterThan(0);

      const gradeFromJunior = resolveGradeForSubject(subject, 9);
      expect(getSubjectsForGrade(gradeFromJunior)).toContain(subject);
      expect(getUnitsForSelection(gradeFromJunior, 'upper', subject).length).toBeGreaterThan(0);
    }
  });

  it('generates AI prompt templates and smart-parses questions for all 10 subjects', () => {
    for (const subject of EXPECTED_TEN_SUBJECTS) {
      const grade = resolveGradeForSubject(subject, 3);
      const subjectName = SUBJECT_EDITIONS[subject].name;

      const mdPrompt = buildAiPromptTemplate({
        subject,
        grade,
        semester: 'upper',
        types: ['single'],
        count: 5,
        outputFormat: 'markdown',
      });
      expect(mdPrompt).toContain(subjectName);

      const jsonPrompt = buildAiPromptTemplate({
        subject,
        grade,
        semester: 'upper',
        types: ['single'],
        count: 5,
        outputFormat: 'json',
      });
      expect(jsonPrompt).toContain(subjectName);

      const parsed = parseSmartQuestions(
        `1. 【单选】${subjectName}同步练习测试题干？\nA. 选项一\nB. 选项二\n答案：A. 选项一\n解析：测试解析。`,
        { grade, semester: 'upper', subject }
      );
      expect(parsed.items).toHaveLength(1);
      expect(parsed.items[0].subject).toBe(subject);
      expect(parsed.items[0].grade).toBe(grade);
    }
  });
});
