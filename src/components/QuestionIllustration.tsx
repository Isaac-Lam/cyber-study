import React, { useState } from 'react';
import { ZoomIn, X } from 'lucide-react';
import { getSvgPreset } from '../data/svgPresets';

export interface QuestionIllustrationProps {
  readonly imageUrl?: string;
  readonly svgPreset?: string;
  readonly imageCaption?: string;
  readonly className?: string;
}

export const QuestionIllustration: React.FC<QuestionIllustrationProps> = ({
  imageUrl,
  svgPreset,
  imageCaption,
  className = '',
}) => {
  const [zoomed, setZoomed] = useState(false);
  const preset = getSvgPreset(svgPreset);
  const hasImage = Boolean(imageUrl?.trim());

  if (!hasImage && !preset) return null;

  return (
    <>
      <figure
        className={`rounded-md border border-surface-border dark:border-dark-surface-border bg-surface-muted/40 dark:bg-dark-surface-muted/50 p-3 space-y-2 ${className}`}
      >
        {hasImage ? (
          <div className="relative group flex justify-center">
            <img
              src={imageUrl}
              alt={imageCaption || '题目配图'}
              onClick={() => setZoomed(true)}
              className="max-h-64 w-auto max-w-full rounded-sm object-contain cursor-zoom-in border border-surface-border/70 dark:border-dark-surface-border"
            />
            <button
              type="button"
              onClick={() => setZoomed(true)}
              aria-label="放大查看配图"
              className="no-print absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-sm border border-surface-border dark:border-dark-surface-border bg-surface/90 dark:bg-dark-surface/90 px-2 py-1 text-[11px] font-medium text-on-surface dark:text-dark-on-surface opacity-85 hover:opacity-100"
            >
              <ZoomIn className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>查看大图</span>
            </button>
          </div>
        ) : preset ? (
          <div
            className="mx-auto max-w-[300px] [&>svg]:w-full [&>svg]:h-auto"
            aria-label={preset.label}
            dangerouslySetInnerHTML={{ __html: preset.svg }}
          />
        ) : null}

        {imageCaption && (
          <figcaption className="text-center text-xs font-medium text-on-surface-variant dark:text-dark-on-surface-variant">
            {imageCaption}
          </figcaption>
        )}
      </figure>

      {zoomed && hasImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="配图放大预览"
          onClick={() => setZoomed(false)}
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-on-surface/75 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] max-w-4xl rounded-lg border border-surface-border bg-surface p-3 shadow-keycap"
          >
            <button
              type="button"
              onClick={() => setZoomed(false)}
              aria-label="关闭放大预览"
              className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-md border border-surface-border bg-surface text-on-surface hover:border-primary"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <img
              src={imageUrl}
              alt={imageCaption || '题目配图放大'}
              className="max-h-[82vh] w-auto max-w-full object-contain rounded-sm"
            />
            {imageCaption && (
              <p className="mt-2 text-center text-xs text-on-surface-variant">
                {imageCaption}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default QuestionIllustration;
