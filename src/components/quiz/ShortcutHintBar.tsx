import React from 'react';
import { Keyboard } from 'lucide-react';
import type { PracticeMode } from '../../types/study';

export interface ShortcutHintBarProps {
  readonly practiceMode: PracticeMode;
  readonly className?: string;
}

const KEYCAP =
  'inline-flex min-w-[22px] items-center justify-center rounded-sm border-[1.5px] border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-1.5 font-mono text-[11px] font-bold text-on-surface dark:text-dark-on-surface shadow-keycap-soft dark:shadow-keycap-dark';

export const ShortcutHintBar: React.FC<ShortcutHintBarProps> = ({
  practiceMode,
  className = '',
}) => {
  const items: readonly { readonly keys: readonly string[]; readonly label: string }[] = [
    { keys: ['A–D', '1–4'], label: '选项' },
    { keys: ['←', '→'], label: '翻题' },
    {
      keys: ['Enter'],
      label: practiceMode === 'instant' ? '批改 / 下一题' : '下一题',
    },
    { keys: ['M'], label: '折角存疑' },
    { keys: ['S'], label: '演草纸' },
    { keys: ['F', 'Space'], label: '专注' },
    ...(practiceMode === 'instant' ? [{ keys: ['P'], label: '暂停' }] : []),
    { keys: ['Esc'], label: '退出输入' },
  ];

  return (
    <div
      aria-label="键盘快捷键提示"
      className={`hidden md:flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-md border border-dashed border-surface-border dark:border-dark-surface-border bg-surface-muted/50 dark:bg-dark-surface-muted/50 px-3 py-2 no-print ${className}`}
    >
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-on-surface-variant dark:text-dark-on-surface-variant">
        <Keyboard className="h-3.5 w-3.5" strokeWidth={1.5} />
        快捷键
      </span>
      {items.map((item) => (
        <span
          key={item.label}
          className="inline-flex items-center gap-1.5 text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant"
        >
          <span className="inline-flex items-center gap-1">
            {item.keys.map((k) => (
              <kbd key={k} className={KEYCAP}>
                {k}
              </kbd>
            ))}
          </span>
          {item.label}
        </span>
      ))}
    </div>
  );
};

export default ShortcutHintBar;
