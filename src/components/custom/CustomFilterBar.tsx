import React from 'react';
import { Filter, RotateCcw, Search, Tag, X } from 'lucide-react';
import { DIFFICULTIES, GRADES } from '../../data/curriculumData';
import { getKnowledgeTagMeta } from '../../data/taxonomy';
import {
  type CustomFilterState,
  type DifficultyFilterValue,
  type GradeFilterValue,
  QUESTION_TYPE_OPTIONS,
  SUBJECT_FILTER_TABS,
  type SubjectFilterValue,
  type TypeFilterValue,
} from './customPracticeUtils';

export interface KnowledgeTagOption {
  readonly code: string;
  readonly label: string;
  readonly domain: string;
  readonly count: number;
}

export interface CustomFilterBarProps {
  readonly filters: CustomFilterState;
  readonly tagOptions: readonly KnowledgeTagOption[];
  readonly totalCount: number;
  readonly filteredCount: number;
  readonly hasActiveFilters: boolean;
  readonly onChangeFilters: (next: CustomFilterState) => void;
  readonly onResetFilters: () => void;
  readonly className?: string;
}

const SELECT_CLS =
  'w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-2.5 py-2 text-xs font-semibold text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none';

export const CustomFilterBar: React.FC<CustomFilterBarProps> = ({
  filters,
  tagOptions,
  totalCount,
  filteredCount,
  hasActiveFilters,
  onChangeFilters,
  onResetFilters,
  className = '',
}) => {
  const handleSubjectChange = (nextSubject: SubjectFilterValue) => {
    const tagMeta = getKnowledgeTagMeta(filters.knowledgeTag);
    const tagStillValid =
      filters.knowledgeTag === 'all' ||
      nextSubject === 'all' ||
      tagMeta?.subject === nextSubject;
    onChangeFilters({
      ...filters,
      subject: nextSubject,
      knowledgeTag: tagStillValid ? filters.knowledgeTag : 'all',
    });
  };

  return (
    <section
      aria-label="自定义题库多维筛选"
      className={`stationery-sheet p-4 md:p-5 space-y-4 no-print ${className}`}
    >
      {/* Search + Subject Segmented Strip */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant dark:text-dark-on-surface-variant"
            strokeWidth={1.5}
          />
          <input
            type="search"
            value={filters.keyword}
            onChange={(e) =>
              onChangeFilters({ ...filters, keyword: e.target.value })
            }
            placeholder="搜索题干关键词、单元标题、知识点或出题人..."
            aria-label="搜索题干关键词"
            className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted py-2 pl-9 pr-9 text-xs md:text-sm font-medium text-on-surface dark:text-dark-on-surface placeholder:text-on-surface-variant/70 dark:placeholder:text-dark-on-surface-variant/70 focus:border-primary focus:outline-none"
          />
          {filters.keyword.length > 0 && (
            <button
              type="button"
              onClick={() => onChangeFilters({ ...filters, keyword: '' })}
              aria-label="清空搜索关键词"
              className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-sm text-on-surface-variant dark:text-dark-on-surface-variant hover:text-warning"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="按学科筛选"
            className="grid grid-cols-4 gap-1 rounded-md border border-surface-border dark:border-dark-surface-border bg-surface-muted/50 dark:bg-dark-surface-muted p-0.5 min-w-[240px]"
          >
            {SUBJECT_FILTER_TABS.map((tab) => {
              const active = filters.subject === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSubjectChange(tab.id)}
                  aria-pressed={active}
                  className={`rounded-sm px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant dark:text-dark-on-surface-variant hover:text-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="stationery-btn-outline inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>重置筛选</span>
            </button>
          )}
        </div>
      </div>

      {/* 4-Column Taxonomy & Metadata Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-rule-divider dark:border-dark-rule-divider">
        <label className="space-y-1.5">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-on-surface-variant dark:text-dark-on-surface-variant">
            <Filter className="h-3.5 w-3.5" strokeWidth={1.5} />
            按年级筛选
          </span>
          <select
            value={filters.grade === 'all' ? 'all' : String(filters.grade)}
            onChange={(e) => {
              const raw = e.target.value;
              const grade: GradeFilterValue =
                raw === 'all' ? 'all' : (Number(raw) as GradeFilterValue);
              onChangeFilters({ ...filters, grade });
            }}
            className={SELECT_CLS}
          >
            <option value="all">全部年级 (1-6 年级)</option>
            {GRADES.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="block text-xs font-semibold text-on-surface-variant dark:text-dark-on-surface-variant">
            按难度梯度筛选
          </span>
          <select
            value={filters.difficulty}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                difficulty: e.target.value as DifficultyFilterValue,
              })
            }
            className={SELECT_CLS}
          >
            <option value="all">全部难度梯度</option>
            {DIFFICULTIES.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="block text-xs font-semibold text-on-surface-variant dark:text-dark-on-surface-variant">
            按题型筛选
          </span>
          <select
            value={filters.type}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                type: e.target.value as TypeFilterValue,
              })
            }
            className={SELECT_CLS}
          >
            {QUESTION_TYPE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-on-surface-variant dark:text-dark-on-surface-variant">
            <Tag className="h-3.5 w-3.5" strokeWidth={1.5} />
            按 K12 知识点筛选
          </span>
          <select
            value={filters.knowledgeTag}
            onChange={(e) =>
              onChangeFilters({ ...filters, knowledgeTag: e.target.value })
            }
            className={SELECT_CLS}
          >
            <option value="all">
              全部知识点（命中 {filteredCount} / {totalCount} 题）
            </option>
            {tagOptions.map((tag) => (
              <option key={tag.code} value={tag.code}>
                {tag.label}
                {tag.domain ? ` · ${tag.domain}` : ''}
                {tag.count > 0 ? ` (${tag.count})` : ''}
              </option>
            ))}
          </select>
        </label>
      </div>
    </section>
  );
};

export default CustomFilterBar;
