import React from 'react';
import { Download, Image as ImageIcon, Tag, Trash2, Volume2 } from 'lucide-react';
import { SUBJECT_EDITIONS } from '../../data/curriculumData';
import { getKnowledgeTagLabel } from '../../data/taxonomy';
import type { QuestionItem } from '../../types/study';
import { triggerFileDownload } from '../../utils/questionImportParser';
import { TYPE_LABELS } from './importConstants';

interface ImportManagedLibraryProps {
  customQuestions: QuestionItem[];
  onDeleteCustomQuestion: (questionId: string) => void;
  onClearCustomQuestions: () => void;
}

export const ImportManagedLibrary: React.FC<ImportManagedLibraryProps> = ({
  customQuestions,
  onDeleteCustomQuestion,
  onClearCustomQuestions,
}) => (
  <div
    className="space-y-4"
    role="tabpanel"
    id="import-tab-manage"
    aria-labelledby="import-tab-manage-trigger"
  >
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-xs font-semibold text-on-surface-variant dark:text-dark-on-surface-variant">
        共 {customQuestions.length} 道自定义题目
      </span>
      {customQuestions.length > 0 && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              triggerFileDownload(
                'Cyber智学_我的自定义题库.json',
                JSON.stringify(customQuestions, null, 2),
                'application/json;charset=utf-8'
              )
            }
            className="inline-flex items-center gap-1 rounded-md border border-primary/40 bg-primary-container dark:bg-dark-primary-container px-2.5 py-1.5 text-xs font-semibold text-primary dark:text-on-primary"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
            导出备份
          </button>
          <button
            type="button"
            onClick={onClearCustomQuestions}
            className="inline-flex items-center gap-1 rounded-md border border-warning/40 bg-warning-container dark:bg-dark-warning-container px-2.5 py-1.5 text-xs font-semibold text-warning"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
            清空全部
          </button>
        </div>
      )}
    </div>

    {customQuestions.length === 0 ? (
      <div className="rounded-md border border-rule-divider dark:border-dark-rule-divider bg-background/60 dark:bg-dark-surface-muted/40 p-8 text-center text-xs text-on-surface-variant dark:text-dark-on-surface-variant space-y-1.5">
        <p className="font-serif text-sm font-bold text-on-surface dark:text-dark-on-surface">
          尚未导入自定义题目
        </p>
        <p>
          可切换到「AI 模板与智能粘贴解析」一键复制提示词并粘贴导入，或用「单题可视化录入」随时补充。
        </p>
      </div>
    ) : (
      <div className="divide-y divide-rule-divider dark:divide-dark-rule-divider border-y border-rule-divider dark:border-dark-rule-divider">
        {customQuestions.map((q) => (
          <div key={q.id} className="flex items-start justify-between gap-3 py-3">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="rounded-sm border border-primary/35 bg-primary-container dark:bg-dark-primary-container px-1.5 py-0.5 font-medium text-primary dark:text-on-primary">
                  {SUBJECT_EDITIONS[q.subject].name} · {q.volumeLabel}
                </span>
                <span className="rounded-sm border border-surface-border dark:border-dark-surface-border bg-surface-muted/60 dark:bg-dark-surface-muted px-1.5 py-0.5 font-semibold text-on-surface dark:text-dark-on-surface">
                  {TYPE_LABELS[q.type]}
                </span>
                {(q.imageUrl || q.svgPreset) && (
                  <span className="inline-flex items-center gap-0.5 rounded-sm border border-success/40 bg-success-container/60 px-1.5 py-0.5 font-medium text-success">
                    <ImageIcon className="h-3 w-3" strokeWidth={1.5} />
                    配图
                  </span>
                )}
                {q.audioUrl && (
                  <span className="inline-flex items-center gap-0.5 rounded-sm border border-primary/40 px-1.5 py-0.5 font-medium text-primary">
                    <Volume2 className="h-3 w-3" strokeWidth={1.5} />
                    音频
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded-sm border border-surface-border dark:border-dark-surface-border px-1.5 py-0.5 text-on-surface-variant dark:text-dark-on-surface-variant">
                  <Tag className="h-3 w-3 text-primary" strokeWidth={1.5} />
                  {getKnowledgeTagLabel(q.knowledgeTag)}
                </span>
              </div>
              <p className="text-sm font-medium text-on-surface dark:text-dark-on-surface">{q.stem}</p>
              <p className="text-xs font-semibold text-success">答案：{q.answer}</p>
            </div>
            <button
              type="button"
              onClick={() => onDeleteCustomQuestion(q.id)}
              aria-label="删除自定义题目"
              className="shrink-0 rounded-md p-1.5 text-on-surface-variant dark:text-dark-on-surface-variant hover:text-warning dark:hover:text-dark-warning transition-colors"
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
        ))}
      </div>
    )}
  </div>
);
