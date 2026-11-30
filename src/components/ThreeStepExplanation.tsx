import React from 'react';
import { Bookmark, Footprints, Lightbulb, Tag } from 'lucide-react';
import { normalizeExplanation } from '../data/questionBank';
import { getKnowledgeTagMeta } from '../data/taxonomy';
import type { StructuredExplanation } from '../types/study';

export interface ThreeStepExplanationProps {
  readonly explanation: StructuredExplanation | string;
  readonly knowledgeTag: string;
  readonly compact?: boolean;
}

export const ThreeStepExplanation: React.FC<ThreeStepExplanationProps> = ({
  explanation,
  knowledgeTag,
  compact = false,
}) => {
  const parsed = normalizeExplanation(explanation, knowledgeTag);
  const tagMeta = getKnowledgeTagMeta(knowledgeTag);

  return (
    <div
      className={`rounded-md border border-rule-divider dark:border-dark-rule-divider bg-background/70 dark:bg-dark-surface-muted/50 ${
        compact ? 'p-3.5 space-y-2.5' : 'p-4 md:p-5 space-y-3'
      }`}
    >
      {/* Header with K12 Knowledge Tag */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule-divider dark:border-dark-rule-divider pb-2">
        <span className="font-serif text-xs md:text-sm font-bold text-primary">
          小老师三步讲义解析
        </span>
        <span
          title={`知识点编号：${knowledgeTag}`}
          className="inline-flex items-center gap-1 rounded-sm border border-primary/35 bg-primary-container dark:bg-dark-primary-container px-2 py-0.5 text-[11px] font-medium text-primary dark:text-on-primary"
        >
          <Tag className="h-3 w-3 shrink-0" strokeWidth={1.5} />
          <span>{tagMeta?.label ?? knowledgeTag}</span>
          {tagMeta?.domain && <span className="opacity-75">· {tagMeta.domain}</span>}
        </span>
      </div>

      {/* 3 Clean Ruled Editorial Rows */}
      <div className="divide-y divide-rule-divider dark:divide-dark-rule-divider">
        <div className="py-2 first:pt-0">
          <div className="flex items-center gap-1.5 text-xs font-bold text-primary mb-1">
            <Bookmark className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
            <span>① 考点提示</span>
          </div>
          <p className="text-xs md:text-sm leading-relaxed text-on-surface dark:text-dark-on-surface">
            {parsed.keyPointHint}
          </p>
        </div>

        <div className="py-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-success mb-1">
            <Footprints className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
            <span>② 一步步讲明白</span>
          </div>
          <p className="text-xs md:text-sm leading-relaxed text-on-surface dark:text-dark-on-surface">
            {parsed.stepByStep}
          </p>
        </div>

        <div className="pt-2.5">
          <div className="rounded-sm bg-highlighter-soft/75 dark:bg-dark-highlighter-soft/70 px-3 py-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-on-surface dark:text-highlighter mb-1">
              <Lightbulb className="h-3.5 w-3.5 shrink-0 text-warning" strokeWidth={1.5} />
              <span>③ 生活小例子</span>
            </div>
            <p className="text-xs md:text-sm leading-relaxed text-on-surface dark:text-dark-on-surface">
              {parsed.dailyExample}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ThreeStepExplanation;
