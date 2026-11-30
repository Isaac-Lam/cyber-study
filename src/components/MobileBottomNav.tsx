import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  BarChart2,
  BookOpen,
  ClipboardList,
  Clock,
  Layers,
} from 'lucide-react';
import { NAV_ITEMS } from '../data/mockData';
import { useStudy } from '../context/StudyContext';

export interface MobileBottomNavProps {
  readonly className?: string;
}

const ICON_MAP = {
  generator: BookOpen,
  custom: Layers,
  quiz: Clock,
  records: BarChart2,
  mistakes: ClipboardList,
} as const;

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  className = '',
}) => {
  const location = useLocation();
  const { currentAccount, customQuestions } = useStudy();
  const mistakeCount = currentAccount.mistakes.length;

  return (
    <nav
      aria-label="移动端底部导航"
      className={`fixed bottom-0 left-0 right-0 z-40 md:hidden border-t border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface pb-safe ${className}`}
    >
      <div className="grid h-[62px] grid-cols-5 items-stretch">
        {NAV_ITEMS.map((item) => {
          const Icon = ICON_MAP[item.id];
          const isActive =
            item.path === '/'
              ? location.pathname === '/'
              : location.pathname.startsWith(item.path);

          return (
            <Link
              key={item.path}
              to={item.path}
              aria-label={item.label}
              className={`relative flex flex-col items-center justify-center gap-1 transition-colors ${
                isActive
                  ? 'text-primary dark:text-dark-success font-bold'
                  : 'text-on-surface-variant dark:text-dark-on-surface-variant font-medium'
              }`}
            >
              {isActive && (
                <span className="absolute inset-x-2.5 top-0 h-[2px] bg-primary" />
              )}
              <div className="relative">
                <Icon className="h-5 w-5" strokeWidth={1.5} />
                {item.id === 'custom' && customQuestions.length > 0 && (
                  <span className="absolute -right-3 -top-1 inline-flex min-w-[16px] items-center justify-center rounded-sm bg-primary px-1 py-0.5 font-mono text-[9px] font-bold text-on-primary tabular-nums leading-none">
                    {customQuestions.length}
                  </span>
                )}
                {item.id === 'mistakes' && mistakeCount > 0 && (
                  <span className="absolute -right-3 -top-1 inline-flex min-w-[16px] items-center justify-center rounded-sm bg-warning px-1 py-0.5 font-mono text-[9px] font-bold text-on-primary tabular-nums leading-none">
                    {mistakeCount}
                  </span>
                )}
              </div>
              <span className="text-[11px]">{item.shortLabel}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default MobileBottomNav;
