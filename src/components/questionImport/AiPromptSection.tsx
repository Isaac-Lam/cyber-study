import React from 'react';
import { Check, ChevronDown, ChevronUp, Copy, Sparkles } from 'lucide-react';
import {
  AI_TOOL_BADGES,
  PROMPT_KIND_META,
  type PromptOutputFormat,
  type PromptQuestionKind,
} from '../../data/aiPromptTemplates';
import { GRADES, SUBJECT_EDITIONS } from '../../data/curriculumData';
import { IMPORT_SUBJECT_IDS } from './importConstants';
import type { GradeNumber, SubjectId } from '../../types/study';

export interface AiPromptSectionProps {
  readonly promptSubject: SubjectId;
  readonly promptGrade: GradeNumber;
  readonly promptCount: number;
  readonly promptFormat: PromptOutputFormat;
  readonly promptTypes: readonly PromptQuestionKind[];
  readonly promptTopicHint: string;
  readonly showPromptPreview: boolean;
  readonly promptPreviewText: string;
  readonly copiedPrompt: boolean;
  readonly onSubjectChange: (subject: SubjectId) => void;
  readonly onGradeChange: (grade: GradeNumber) => void;
  readonly onCountChange: (count: number) => void;
  readonly onFormatChange: (format: PromptOutputFormat) => void;
  readonly onToggleType: (kind: PromptQuestionKind) => void;
  readonly onTopicHintChange: (hint: string) => void;
  readonly onTogglePreview: () => void;
  readonly onCopyPrompt: () => void;
}

/** One-click AI prompt template controls extracted from QuestionImportModal. */
export const AiPromptSection: React.FC<AiPromptSectionProps> = ({
  promptSubject,
  promptGrade,
  promptCount,
  promptFormat,
  promptTypes,
  promptTopicHint,
  showPromptPreview,
  promptPreviewText,
  copiedPrompt,
  onSubjectChange,
  onGradeChange,
  onCountChange,
  onFormatChange,
  onToggleType,
  onTopicHintChange,
  onTogglePreview,
  onCopyPrompt,
}) => (
  <section className="rounded-md border-[1.5px] border-primary/35 bg-primary-container/25 dark:bg-dark-primary-container/30 p-4 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-serif text-sm font-bold text-primary dark:text-dark-success">
            <Sparkles className="h-4 w-4" strokeWidth={1.5} />
            一键复制 AI 出题模板
          </span>
          <div className="flex flex-wrap items-center gap-1">
            {AI_TOOL_BADGES.map((tool) => (
              <span
                key={tool}
                className="rounded-sm border border-primary/25 bg-surface/80 dark:bg-dark-surface/80 px-1.5 py-0.5 text-[10px] font-medium text-on-surface-variant dark:text-dark-on-surface-variant"
              >
                {tool}
              </span>
            ))}
          </div>
        </div>
        <p className="text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
          选好学科年级与题型 → 复制提示词发给任意 AI → 把 AI 回复整段粘贴到下方即可自动解析！
        </p>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onTogglePreview}
          className="stationery-btn-outline inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold"
        >
          {showPromptPreview ? (
            <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.5} />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} />
          )}
          <span>{showPromptPreview ? '收起预览' : '预览模板'}</span>
        </button>
        <button
          type="button"
          onClick={onCopyPrompt}
          className="stationery-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold"
        >
          {copiedPrompt ? (
            <Check className="h-3.5 w-3.5" strokeWidth={2} />
          ) : (
            <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
          )}
          <span>{copiedPrompt ? '已复制提示词！' : '一键复制提示词'}</span>
        </button>
      </div>
    </div>

    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
      <label className="space-y-1">
        <span className="font-semibold text-on-surface-variant dark:text-dark-on-surface-variant">
          出题学科
        </span>
        <select
          value={promptSubject}
          onChange={(e) => onSubjectChange(e.target.value as SubjectId)}
          className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2.5 py-1.5 font-semibold text-on-surface dark:text-dark-on-surface"
        >
          {IMPORT_SUBJECT_IDS.map((sub) => (
            <option key={sub} value={sub}>
              {SUBJECT_EDITIONS[sub].name}
            </option>
          ))}
        </select>
      </label>

      <label className="space-y-1">
        <span className="font-semibold text-on-surface-variant dark:text-dark-on-surface-variant">
          适用年级
        </span>
        <select
          value={promptGrade}
          onChange={(e) => onGradeChange(Number(e.target.value) as GradeNumber)}
          className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2.5 py-1.5 font-semibold text-on-surface dark:text-dark-on-surface"
        >
          {GRADES.map((g) => (
            <option key={g.id} value={g.id}>
              {g.label}
            </option>
          ))}
        </select>
      </label>

      <label className="space-y-1">
        <span className="font-semibold text-on-surface-variant dark:text-dark-on-surface-variant">
          生成题量
        </span>
        <select
          value={promptCount}
          onChange={(e) => onCountChange(Number(e.target.value))}
          className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2.5 py-1.5 font-semibold text-on-surface dark:text-dark-on-surface"
        >
          {[5, 10, 15, 20].map((n) => (
            <option key={n} value={n}>
              {n} 道题
            </option>
          ))}
        </select>
      </label>

      <label className="space-y-1">
        <span className="font-semibold text-on-surface-variant dark:text-dark-on-surface-variant">
          AI 输出格式
        </span>
        <select
          value={promptFormat}
          onChange={(e) => onFormatChange(e.target.value as PromptOutputFormat)}
          className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2.5 py-1.5 font-semibold text-on-surface dark:text-dark-on-surface"
        >
          <option value="markdown">自然文本（推荐家长阅览）</option>
          <option value="json">结构化 JSON</option>
        </select>
      </label>
    </div>

    <div className="flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
      <div className="flex flex-wrap items-center gap-1.5">
        {PROMPT_KIND_META.filter(
          (k) => !k.englishOnly || promptSubject === 'english'
        ).map((kind) => {
          const active = promptTypes.includes(kind.id);
          return (
            <button
              key={kind.id}
              type="button"
              onClick={() => onToggleType(kind.id)}
              className={`rounded-sm border px-2 py-1 text-[11px] font-semibold transition-colors ${
                active
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface-variant dark:text-dark-on-surface-variant hover:border-primary'
              }`}
            >
              {kind.label}
            </button>
          );
        })}
      </div>

      <input
        type="text"
        value={promptTopicHint}
        onChange={(e) => onTopicHintChange(e.target.value)}
        placeholder="可选：指定单元/考点，如「长方形周长」"
        className="sm:w-64 rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2.5 py-1 text-xs text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
      />
    </div>

    {showPromptPreview && (
      <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface p-3 font-mono text-[11px] leading-relaxed text-on-surface dark:text-dark-on-surface">
        {promptPreviewText}
      </pre>
    )}
  </section>
);
