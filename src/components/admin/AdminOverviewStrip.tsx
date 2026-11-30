import React from 'react';
import { BookMarked, ClipboardCheck, Database, Users } from 'lucide-react';
import type { AdminOverview, UserAccount } from '../../types/study';

export interface AdminOverviewStripProps {
  readonly overview: AdminOverview | null;
  readonly customQuestionsCount: number;
  readonly currentAccount: UserAccount;
  readonly backendOnline: boolean;
  readonly isOfflineMode: boolean;
  readonly isSyncing: boolean;
  readonly isLoadingOverview: boolean;
  readonly className?: string;
}

export const AdminOverviewStrip: React.FC<AdminOverviewStripProps> = ({
  overview,
  customQuestionsCount,
  currentAccount,
  backendOnline,
  isOfflineMode,
  isSyncing,
  isLoadingOverview,
  className = '',
}) => {
  const isAdmin = currentAccount.role === 'admin' && !isOfflineMode;
  const questionTotal =
    overview !== null ? overview.totalCustomQuestions : customQuestionsCount;
  const recordTotal =
    overview !== null ? overview.totalRecords : currentAccount.records.length;

  return (
    <section
      className={`stationery-sheet grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-rule-divider dark:divide-dark-rule-divider ${className}`}
    >
      {/* Cell 1: Custom Questions Count */}
      <div className="p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
            {isOfflineMode ? '本地自定义题库数' : '云端自定义题库数'}
          </p>
          <BookMarked
            className="h-4 w-4 text-primary dark:text-dark-success"
            strokeWidth={1.5}
          />
        </div>
        <p className="mt-1.5 font-mono text-2xl font-bold text-on-surface dark:text-dark-on-surface tabular-nums">
          {isLoadingOverview && overview === null ? '...' : questionTotal}
          <span className="ml-1 font-body text-xs font-normal text-on-surface-variant dark:text-dark-on-surface-variant">
            题
          </span>
        </p>
        <p className="mt-1 font-mono text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
          {overview !== null
            ? `近 7 日新增 ${overview.recentCustomCount} 题`
            : '自定义刷题室实时同步'}
        </p>
      </div>

      {/* Cell 2: Total Users (Admin) or Current Role (Parent) */}
      <div className="p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
            {isAdmin ? '注册用户数' : '当前身份'}
          </p>
          <Users
            className="h-4 w-4 text-primary dark:text-dark-success"
            strokeWidth={1.5}
          />
        </div>
        {isAdmin ? (
          <>
            <p className="mt-1.5 font-mono text-2xl font-bold text-primary dark:text-dark-success tabular-nums">
              {isLoadingOverview && overview === null
                ? '...'
                : (overview?.totalUsers ?? '—')}
              <span className="ml-1 font-body text-xs font-normal text-on-surface-variant dark:text-dark-on-surface-variant">
                位
              </span>
            </p>
            <p className="mt-1 text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
              含学生、伴学家长与管理员
            </p>
          </>
        ) : (
          <>
            <p className="mt-1.5 font-serif text-xl font-bold text-primary dark:text-dark-success">
              {isOfflineMode ? '本地家长模式' : '伴学家长'}
            </p>
            <p className="mt-1 font-mono text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant truncate">
              {currentAccount.username
                ? `@${currentAccount.username} · 可管理本人录题`
                : `${currentAccount.name} · 本地管理`}
            </p>
          </>
        )}
      </div>

      {/* Cell 3: Total Practice Records */}
      <div className="p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
            {isOfflineMode ? '本地归档答卷场次' : '全站练习总场次'}
          </p>
          <ClipboardCheck
            className="h-4 w-4 text-warning dark:text-dark-warning"
            strokeWidth={1.5}
          />
        </div>
        <p className="mt-1.5 font-mono text-2xl font-bold text-warning dark:text-dark-warning tabular-nums">
          {isLoadingOverview && overview === null ? '...' : recordTotal}
          <span className="ml-1 font-body text-xs font-normal text-on-surface-variant dark:text-dark-on-surface-variant">
            场
          </span>
        </p>
        <p className="mt-1 text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
          {isOfflineMode ? '当前账号本地答卷记录' : '全站已归档练习答卷'}
        </p>
      </div>

      {/* Cell 4: Database Status (SQLite) */}
      <div className="p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
            数据库状态 (SQLite)
          </p>
          <Database
            className={`h-4 w-4 ${
              backendOnline && !isOfflineMode
                ? 'text-success dark:text-dark-success'
                : 'text-warning dark:text-dark-warning'
            }`}
            strokeWidth={1.5}
          />
        </div>
        <div className="mt-1.5 flex items-center gap-2">
          <span
            className={`font-serif text-lg font-bold ${
              backendOnline && !isOfflineMode
                ? 'text-success dark:text-dark-success'
                : 'text-warning dark:text-dark-warning'
            }`}
          >
            {backendOnline && !isOfflineMode ? 'SQLite 在线' : '离线本地'}
          </span>
        </div>
        <p className="mt-1 font-mono text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
          {backendOnline && !isOfflineMode
            ? isSyncing
              ? '正在同步云端数据...'
              : '实时持久化已连接'
            : '数据暂存于浏览器本地'}
        </p>
      </div>
    </section>
  );
};

export default AdminOverviewStrip;
