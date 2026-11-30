import React from 'react';
import { Check } from 'lucide-react';
import { useStudy } from '../context/StudyContext';

export interface ToastNoticeProps {
  readonly className?: string;
}

export const ToastNotice: React.FC<ToastNoticeProps> = ({ className = '' }) => {
  const { toastMessage } = useStudy();
  if (!toastMessage) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-20 md:bottom-6 left-1/2 z-50 -translate-x-1/2 animate-ink-fade ${className}`}
    >
      <div className="flex items-center gap-2 rounded-md border-[1.5px] border-primary bg-surface dark:bg-dark-surface px-4 py-2.5 text-sm font-medium text-on-surface dark:text-dark-on-surface shadow-keycap dark:shadow-keycap-dark">
        <Check className="h-4 w-4 text-primary shrink-0" strokeWidth={1.5} />
        <span>{toastMessage}</span>
      </div>
    </div>
  );
};

export default ToastNotice;
