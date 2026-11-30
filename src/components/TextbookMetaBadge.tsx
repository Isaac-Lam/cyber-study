import React from 'react';
import { BookOpen, ExternalLink } from 'lucide-react';

export interface TextbookMetaBadgeProps {
  readonly editionName: string;
  readonly volumeLabel: string;
  readonly unitTitle: string;
  readonly pageRange?: string;
  readonly chinaTextbookPath: string;
  readonly chinaTextbookUrl: string;
  readonly compact?: boolean;
}

export const TextbookMetaBadge: React.FC<TextbookMetaBadgeProps> = ({
  editionName,
  volumeLabel,
  unitTitle,
  pageRange,
  chinaTextbookPath,
  chinaTextbookUrl,
  compact = false,
}) => {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="inline-flex items-center gap-1.5 rounded-sm border border-primary/35 bg-primary-container dark:bg-dark-primary-container px-2 py-0.5 font-medium text-primary dark:text-on-primary">
        <BookOpen className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
        <span>
          {editionName} · {volumeLabel}
        </span>
      </span>
      <span className="inline-flex items-center rounded-sm border border-surface-border dark:border-dark-surface-border bg-surface-muted/70 dark:bg-dark-surface-muted px-2 py-0.5 font-medium text-on-surface dark:text-dark-on-surface">
        {unitTitle}
        {pageRange ? ` (${pageRange})` : ''}
      </span>
      {!compact && (
        <a
          href={chinaTextbookUrl}
          target="_blank"
          rel="noreferrer"
          title={`ChinaTextbook 课本索引：${chinaTextbookPath}`}
          className="inline-flex items-center gap-1 font-mono text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant hover:text-primary hover:underline"
        >
          <span className="max-w-[260px] truncate">{chinaTextbookPath}</span>
          <ExternalLink className="h-3 w-3 shrink-0" strokeWidth={1.5} />
        </a>
      )}
    </div>
  );
};

export default TextbookMetaBadge;
