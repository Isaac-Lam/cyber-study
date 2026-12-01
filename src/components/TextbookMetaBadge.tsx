import React from 'react';
import { BookOpen, ExternalLink } from 'lucide-react';
import { getFreePepIndexUrl, PEP_PORTAL_URL } from '../data/curriculumData';
import type { GradeNumber } from '../types/study';

export interface TextbookMetaBadgeProps {
  readonly editionName: string;
  readonly volumeLabel: string;
  readonly unitTitle: string;
  readonly pageRange?: string;
  readonly grade?: GradeNumber;
  readonly textbookPdfPath?: string;
  readonly freePepBookId?: string;
  readonly freePepBookTitle?: string;
  readonly freePepReaderUrl?: string;
  readonly compact?: boolean;
}

export const TextbookMetaBadge: React.FC<TextbookMetaBadgeProps> = ({
  editionName,
  volumeLabel,
  unitTitle,
  pageRange,
  grade = 3,
  textbookPdfPath,
  freePepBookId,
  freePepBookTitle,
  compact = false,
}) => {
  const linkLabel = freePepBookTitle || textbookPdfPath || '人教社电子课本';
  const indexUrl = getFreePepIndexUrl(grade);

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
        <div className="flex flex-wrap items-center gap-2 text-[11px] no-print">
          <span className="max-w-[220px] truncate text-on-surface-variant dark:text-dark-on-surface-variant">
            {linkLabel}
          </span>
          {freePepBookId && (
            <span className="rounded-sm border border-surface-border dark:border-dark-surface-border px-1.5 py-0.5 font-mono text-[10px] text-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              书号 {freePepBookId}
            </span>
          )}
          <a
            href={PEP_PORTAL_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
          >
            人教社官方查阅
            <ExternalLink className="h-3 w-3 shrink-0" strokeWidth={1.5} />
          </a>
          <a
            href={indexUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-mono text-on-surface-variant dark:text-dark-on-surface-variant hover:text-primary hover:underline"
          >
            FreePEP 目录
            <ExternalLink className="h-3 w-3 shrink-0" strokeWidth={1.5} />
          </a>
        </div>
      )}
    </div>
  );
};

export default TextbookMetaBadge;
