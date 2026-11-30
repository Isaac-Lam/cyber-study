import React from 'react';

export interface QuizSegmentedOption<T extends string> {
  readonly id: T;
  readonly label: string;
  readonly title?: string;
  readonly disabled?: boolean;
}

export interface QuizSegmentedProps<T extends string> {
  readonly options: readonly QuizSegmentedOption<T>[];
  readonly value: T;
  readonly onChange: (next: T) => void;
  readonly ariaLabel: string;
  readonly disabled?: boolean;
  readonly size?: 'sm' | 'md';
  readonly className?: string;
}

export function QuizSegmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  disabled = false,
  size = 'sm',
  className = '',
}: QuizSegmentedProps<T>): React.ReactElement {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-0.5 rounded-md border border-surface-border dark:border-dark-surface-border bg-surface-muted dark:bg-dark-surface-muted p-0.5 ${className}`}
    >
      {options.map((opt) => {
        const selected = opt.id === value;
        const isDisabled = disabled || opt.disabled;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={selected}
            title={opt.title}
            disabled={isDisabled}
            onClick={(e) => {
              e.currentTarget.blur();
              onChange(opt.id);
            }}
            className={`rounded-sm border px-2.5 ${
              size === 'md' ? 'py-1.5 text-sm' : 'py-1 text-xs'
            } font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              selected
                ? 'border-primary bg-highlighter-soft dark:bg-dark-highlighter-soft text-primary dark:text-highlighter font-bold'
                : 'border-transparent text-on-surface-variant dark:text-dark-on-surface-variant hover:text-primary dark:hover:text-highlighter'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export default QuizSegmented;
