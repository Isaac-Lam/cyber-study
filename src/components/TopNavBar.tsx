import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  FolderUp,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { APP_BRAND, NAV_ITEMS } from '../data/mockData';
import { getGradeLabel } from '../data/curriculumData';
import { useStudy } from '../context/StudyContext';

export interface TopNavBarProps {
  readonly className?: string;
}

export const TopNavBar: React.FC<TopNavBarProps> = ({ className = '' }) => {
  const location = useLocation();
  const {
    currentAccount,
    customQuestions,
    activeQuiz,
    isSyncing,
    isDark,
    toggleTheme,
    openParentModal,
    openAccountModal,
    openImportModal,
  } = useStudy();

  const mistakeCount = currentAccount.mistakes.length;
  const unfinishedQuiz =
    activeQuiz && !activeQuiz.submitted ? activeQuiz : null;
  const unfinishedAnswered = unfinishedQuiz
    ? unfinishedQuiz.questions.filter((q) =>
        Boolean(unfinishedQuiz.answers[q.id]?.trim())
      ).length
    : 0;
  const unfinishedTotal = unfinishedQuiz?.questions.length ?? 0;
  const isParentLocked = Boolean(currentAccount.parentSettings.pinEnabled);
  const isAdminOrParent =
    currentAccount.role === 'parent' || currentAccount.role === 'admin';
  const isAdminRoute = location.pathname.startsWith('/admin');

  const stampChar =
    currentAccount.avatarEmoji.length === 1 &&
    !/[\uD800-\uDFFF]/.test(currentAccount.avatarEmoji)
      ? currentAccount.avatarEmoji
      : currentAccount.name.slice(0, 1) || '学';

  return (
    <header
      className={`app-top-nav sticky top-0 z-40 border-b border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface transition-colors ${className}`}
    >
      <div className="mx-auto flex h-14 md:h-[68px] max-w-[1280px] items-center justify-between gap-2 px-3 sm:px-4 md:px-6">
        {/* Serif Brand Title (clickable home link) */}
        <Link
          to="/"
          className="group flex shrink-0 items-center focus:outline-none"
        >
          <div className="leading-tight">
            <div className="flex items-baseline gap-2">
              <span className="font-serif text-base sm:text-lg font-bold tracking-wide text-on-surface dark:text-dark-on-surface">
                {APP_BRAND.cnName}
              </span>
              <span className="hidden xl:inline font-mono text-[10px] font-medium tracking-widest text-on-surface-variant dark:text-dark-on-surface-variant">
                {APP_BRAND.enCode}
              </span>
            </div>
            <p className="hidden xl:block text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
              小学 · 初中人教版同步练习册
            </p>
          </div>
        </Link>

        {/* Desktop Loose-Leaf Binder Index Tabs (flush with bottom rule) */}
        <nav
          aria-label="主导航"
          className="hidden md:flex h-full items-end gap-0.5 lg:gap-1 pt-3"
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              item.path === '/'
                ? location.pathname === '/'
                : location.pathname.startsWith(item.path);
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`relative flex whitespace-nowrap items-center gap-1.5 rounded-t-md px-3 lg:px-4 py-2.5 text-xs lg:text-sm transition-colors ${
                  isActive
                    ? '-mb-px border-x border-t border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-background font-bold text-primary dark:text-dark-success'
                    : 'border-x border-t border-transparent text-on-surface-variant dark:text-dark-on-surface-variant hover:text-on-surface dark:hover:text-dark-on-surface font-medium'
                }`}
              >
                {isActive && (
                  <span className="absolute inset-x-0 top-0 h-[2px] bg-primary" />
                )}
                <span>{item.label}</span>
                {item.id === 'custom' && customQuestions.length > 0 && (
                  <span className="inline-flex min-w-[18px] items-center justify-center rounded-sm border border-primary/35 bg-primary-container dark:bg-dark-primary-container px-1 py-0.5 font-mono text-[10px] font-bold text-primary dark:text-on-primary tabular-nums leading-none">
                    {customQuestions.length}
                  </span>
                )}
                {item.id === 'quiz' && unfinishedQuiz && (
                  <span
                    title={`继续未完答卷：已答 ${unfinishedAnswered} / ${unfinishedTotal} 题`}
                    className="inline-flex items-center rounded-sm border border-primary/45 bg-highlighter-soft dark:bg-dark-highlighter-soft px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary dark:text-highlighter tabular-nums leading-none"
                  >
                    {unfinishedAnswered}/{unfinishedTotal}
                  </span>
                )}
                {item.id === 'mistakes' && mistakeCount > 0 && (
                  <span className="inline-flex min-w-[18px] items-center justify-center rounded-sm bg-warning px-1 py-0.5 font-mono text-[10px] font-bold text-on-primary tabular-nums leading-none">
                    {mistakeCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right Minimalist 1.5px Line Stationery Tools */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {unfinishedQuiz && !location.pathname.startsWith('/quiz') && (
            <Link
              to="/quiz"
              title={`继续未完答卷：已答 ${unfinishedAnswered} / ${unfinishedTotal} 题`}
              className="md:hidden inline-flex h-9 items-center gap-1 rounded-md border border-primary bg-highlighter-soft dark:bg-dark-highlighter-soft px-2 font-mono text-[11px] font-bold text-primary dark:text-highlighter tabular-nums"
            >
              <span>续答</span>
              <span>
                {unfinishedAnswered}/{unfinishedTotal}
              </span>
            </Link>
          )}

          <button
            type="button"
            onClick={openImportModal}
            title="自定义导入题库（JSON / CSV / 手动录题）"
            className="flex h-9 items-center gap-1.5 rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2 sm:px-2.5 text-xs font-medium text-on-surface dark:text-dark-on-surface hover:border-primary transition-colors"
          >
            <FolderUp
              className="h-4 w-4 text-on-surface-variant dark:text-dark-on-surface-variant"
              strokeWidth={1.5}
            />
            <span className="hidden xl:inline">导入题库</span>
            {customQuestions.length > 0 && (
              <span className="hidden sm:inline rounded-sm bg-highlighter dark:bg-dark-highlighter-soft px-1 font-mono text-[10px] font-bold text-on-surface dark:text-highlighter tabular-nums">
                +{customQuestions.length}
              </span>
            )}
          </button>

          <Link
            to="/admin"
            title="后台管理（题库录入、家长设置与权限管理）"
            aria-label="后台管理"
            className={`flex h-9 items-center gap-1.5 rounded-md border px-2 sm:px-2.5 text-xs font-medium transition-colors ${
              isAdminRoute
                ? 'border-primary bg-highlighter-soft dark:bg-dark-highlighter-soft font-bold text-primary dark:text-highlighter'
                : isAdminOrParent
                  ? 'border-primary/45 bg-primary-container dark:bg-dark-primary-container text-primary dark:text-on-primary hover:border-primary'
                  : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface dark:text-dark-on-surface hover:border-primary'
            }`}
          >
            <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span className="hidden lg:inline">后台管理</span>
            {isAdminOrParent && (
              <span className="hidden sm:inline rounded-sm border border-current/30 px-1 py-0.5 text-[10px] font-semibold leading-none">
                {currentAccount.role === 'admin' ? '管' : '家'}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            title={isDark ? '切换米白练习纸模式' : '切换夜间护眼墨纸模式'}
            aria-label={isDark ? '切换米白练习纸模式' : '切换夜间护眼墨纸模式'}
            className="flex h-9 w-9 items-center justify-center rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface-variant dark:text-dark-on-surface-variant hover:border-primary hover:text-on-surface dark:hover:text-dark-on-surface transition-colors"
          >
            {isDark ? (
              <Sun className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <Moon className="h-4 w-4" strokeWidth={1.5} />
            )}
          </button>

          <button
            type="button"
            onClick={openParentModal}
            title={isParentLocked ? '家长设置（已开启 4 位 PIN 锁）' : '家长设置'}
            aria-label="家长设置"
            className={`hidden sm:flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors ${
              isParentLocked
                ? 'border-primary bg-primary-container dark:bg-dark-primary-container text-primary dark:text-on-primary'
                : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface dark:text-dark-on-surface hover:border-primary'
            }`}
          >
            {isParentLocked ? (
              <Lock className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            ) : (
              <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            )}
            <span className="hidden xl:inline">家长设置</span>
          </button>

          {/* Square Vermilion Hanko Stamp Account Button */}
          <button
            type="button"
            onClick={openAccountModal}
            title={
              currentAccount.isAuthenticated
                ? `云端账号：${currentAccount.name}${isSyncing ? '（同步中...）' : ''}`
                : `本地账号：${currentAccount.name}（点击登录云端）`
            }
            className="flex h-9 items-center gap-2 rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface pl-1.5 pr-2 sm:pr-2.5 hover:border-primary transition-colors"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-sm border-[1.5px] border-warning font-serif text-xs font-bold text-warning">
              {stampChar}
            </span>
            <div className="hidden sm:block text-left leading-tight">
              <div className="flex items-center gap-1 text-xs font-semibold text-on-surface dark:text-dark-on-surface">
                <span>{currentAccount.name}</span>
                {currentAccount.role === 'admin' && (
                  <span className="rounded-sm border border-primary/50 dark:border-dark-success/50 px-1 text-[10px] font-medium text-primary dark:text-dark-success">
                    管理
                  </span>
                )}
                {currentAccount.role === 'parent' && (
                  <span className="rounded-sm border border-warning/60 px-1 text-[10px] font-medium text-warning">
                    家长
                  </span>
                )}
              </div>
              <p className="text-[10px] text-on-surface-variant dark:text-dark-on-surface-variant">
                {getGradeLabel(currentAccount.grade)}
                {currentAccount.isAuthenticated
                  ? isSyncing
                    ? ' · 同步中'
                    : ' · 云端'
                  : ' · 本地'}
              </p>
            </div>
          </button>
        </div>
      </div>
    </header>
  );
};

export default TopNavBar;
