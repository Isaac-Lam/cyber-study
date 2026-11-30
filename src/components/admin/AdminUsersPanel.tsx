import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  KeyRound,
  Lock,
  RefreshCw,
  Search,
  ShieldAlert,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import { fetchAdminUsersApi, updateAdminUserApi } from '../../api/client';
import { GRADES } from '../../data/curriculumData';
import type {
  AdminUserSummary,
  GradeNumber,
  UserAccount,
  UserRole,
} from '../../types/study';

export interface AdminUsersPanelProps {
  readonly currentAccount: UserAccount;
  readonly authToken: string | null;
  readonly backendOnline: boolean;
  readonly isOfflineMode: boolean;
  readonly onShowToast: (msg: string) => void;
  readonly className?: string;
}

const ROLE_LABELS: Readonly<Record<UserRole, string>> = {
  student: '学生 (student)',
  parent: '家长 (parent)',
  admin: '管理员 (admin)',
};

function formatIsoDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso || '—';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day} ${hh}:${mm}`;
}

export const AdminUsersPanel: React.FC<AdminUsersPanelProps> = ({
  currentAccount,
  authToken,
  backendOnline,
  isOfflineMode,
  onShowToast,
  className = '',
}) => {
  const isAdminAccessAllowed =
    currentAccount.role === 'admin' &&
    backendOnline &&
    Boolean(authToken) &&
    !isOfflineMode;

  const [users, setUsers] = useState<readonly AdminUserSummary[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string>('');
  const [actionError, setActionError] = useState<string>('');
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');

  // Inline password reset state
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [newPasswordInput, setNewPasswordInput] = useState<string>('');

  const loadUsers = useCallback(async () => {
    if (!isAdminAccessAllowed || !authToken) return;
    setIsLoading(true);
    setLoadError('');
    const res = await fetchAdminUsersApi(authToken);
    setIsLoading(false);

    if (!res.ok) {
      setLoadError(res.error);
      return;
    }
    setUsers(res.data.users);
  }, [isAdminAccessAllowed, authToken]);

  useEffect(() => {
    if (isAdminAccessAllowed) {
      void loadUsers();
    }
  }, [isAdminAccessAllowed, loadUsers]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (q) {
        const hay = `${u.username} ${u.name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, searchQuery, roleFilter]);

  const handlePatchUser = async (
    user: AdminUserSummary,
    patch: {
      readonly role?: UserRole;
      readonly disabled?: boolean;
      readonly grade?: GradeNumber;
      readonly newPassword?: string;
    },
    successMsg: string
  ): Promise<boolean> => {
    if (!authToken) return false;
    setActionError('');
    setUpdatingUserId(user.id);
    const res = await updateAdminUserApi(user.id, patch, authToken);
    setUpdatingUserId(null);

    if (!res.ok) {
      setActionError(res.error);
      onShowToast(res.error);
      return false;
    }

    setUsers((prev) =>
      prev.map((item) => (item.id === user.id ? res.data.user : item))
    );
    onShowToast(successMsg);
    return true;
  };

  const handleSubmitResetPassword = async (user: AdminUserSummary) => {
    if (newPasswordInput.length < 6 || newPasswordInput.length > 128) {
      setActionError('新密码长度需在 6 至 128 位之间');
      return;
    }
    const ok = await handlePatchUser(
      user,
      { newPassword: newPasswordInput },
      `已重置「${user.name}」(@${user.username}) 的登录密码`
    );
    if (ok) {
      setResetTargetId(null);
      setNewPasswordInput('');
    }
  };

  if (!isAdminAccessAllowed) {
    return (
      <section
        className={`stationery-sheet p-8 md:p-10 text-center space-y-3 ${className}`}
      >
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-md border border-warning/45 bg-warning-container dark:bg-dark-warning-container text-warning dark:text-dark-warning">
          <Lock className="h-5 w-5" strokeWidth={1.5} />
        </div>
        <h2 className="font-serif text-lg font-bold text-on-surface dark:text-dark-on-surface">
          仅管理员可用
        </h2>
        <p className="mx-auto max-w-md text-xs leading-relaxed text-on-surface-variant dark:text-dark-on-surface-variant">
          全站用户账号列表、角色权限调整、账号启停与密码重置功能仅对在线的「教研管理员（admin）」开放。伴学家长账号可正常使用「题库录入与管理」及「孩子与每日目标设置」。
        </p>
      </section>
    );
  }

  return (
    <section className={`stationery-sheet p-5 md:p-6 space-y-5 ${className}`}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule-divider dark:border-dark-rule-divider pb-4">
        <div className="flex items-center gap-2.5">
          <Users
            className="h-5 w-5 text-primary dark:text-dark-success"
            strokeWidth={1.5}
          />
          <div>
            <h2 className="font-serif text-base font-bold text-on-surface dark:text-dark-on-surface">
              全站用户与权限管理
            </h2>
            <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
              管理学生、伴学家长与教研管理员账号：调整角色权限、年级归属、启停状态或重置密码
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={isLoading}
          onClick={() => void loadUsers()}
          className="stationery-btn-outline inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
            strokeWidth={1.5}
          />
          <span>{isLoading ? '刷新中...' : '刷新用户名册'}</span>
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-on-surface-variant dark:text-dark-on-surface-variant"
            strokeWidth={1.5}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="按用户名或显示名称搜索..."
            className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted pl-8 pr-3 py-2 text-xs text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-4 gap-1 rounded-md border border-surface-border dark:border-dark-surface-border bg-surface-muted/50 dark:bg-dark-surface-muted p-0.5">
          {(
            [
              { id: 'all', label: '全部' },
              { id: 'student', label: '学生' },
              { id: 'parent', label: '家长' },
              { id: 'admin', label: '管理员' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRoleFilter(tab.id)}
              className={`rounded-sm py-1.5 text-xs font-semibold transition-colors ${
                roleFilter === tab.id
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Errors */}
      {loadError && (
        <div className="flex items-start gap-2 rounded-md border border-warning/45 bg-warning-container dark:bg-dark-warning-container px-3.5 py-2.5 text-xs font-semibold text-warning dark:text-dark-warning">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
          <span>加载用户列表失败：{loadError}</span>
        </div>
      )}

      {actionError && (
        <div className="flex items-start gap-2 rounded-md border border-warning/45 bg-warning-container dark:bg-dark-warning-container px-3.5 py-2.5 text-xs font-semibold text-warning dark:text-dark-warning">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
          <span>{actionError}</span>
        </div>
      )}

      {/* Users List */}
      {isLoading && users.length === 0 ? (
        <div className="py-10 text-center font-mono text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
          正在从 SQLite 读取全站用户名册...
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="rounded-md border border-rule-divider dark:border-dark-rule-divider bg-background/60 dark:bg-dark-surface-muted/40 p-8 text-center text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
          当前筛选条件下未找到匹配的用户账号
        </div>
      ) : (
        <div className="divide-y divide-rule-divider dark:divide-dark-rule-divider border-y border-rule-divider dark:border-dark-rule-divider">
          {filteredUsers.map((u) => {
            const isBusy = updatingUserId === u.id;
            const isSelf = u.id === currentAccount.id;
            const stampChar =
              u.avatarEmoji.length === 1 &&
              !/[\uD800-\uDFFF]/.test(u.avatarEmoji)
                ? u.avatarEmoji
                : u.name.slice(0, 1) || '学';

            return (
              <div
                key={u.id}
                className={`py-4 px-2 space-y-3 ${
                  u.disabled
                    ? 'bg-surface-muted/40 dark:bg-dark-surface-muted/35 opacity-85'
                    : ''
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                  {/* Left: User Identity & Metrics */}
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border-[1.5px] font-serif text-base font-bold ${
                        u.role === 'admin'
                          ? 'border-warning text-warning dark:text-dark-warning'
                          : 'border-primary text-primary dark:text-dark-success'
                      }`}
                    >
                      {stampChar}
                    </span>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-serif text-sm font-bold text-on-surface dark:text-dark-on-surface">
                          {u.name}
                        </span>
                        <span className="font-mono text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
                          @{u.username}
                        </span>
                        {isSelf && (
                          <span className="rounded-sm border border-primary/40 bg-primary-container dark:bg-dark-primary-container px-1.5 py-0.5 text-[10px] font-semibold text-primary dark:text-dark-success">
                            当前登录
                          </span>
                        )}
                        <span
                          className={`rounded-sm border px-1.5 py-0.5 text-[10px] font-semibold ${
                            u.disabled
                              ? 'border-warning/45 bg-warning-container dark:bg-dark-warning-container text-warning dark:text-dark-warning'
                              : 'border-success/45 bg-success-container dark:bg-dark-success-container text-success dark:text-dark-success'
                          }`}
                        >
                          {u.disabled ? '已停用' : '正常启用'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        <span>答卷 {u.recordCount} 场</span>
                        <span>错题 {u.mistakeCount} 道</span>
                        <span>注册于 {formatIsoDate(u.createdAt)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Admin Controls */}
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 text-xs">
                      <span className="text-on-surface-variant dark:text-dark-on-surface-variant">
                        身份
                      </span>
                      <select
                        aria-label={`修改 ${u.username} 的角色`}
                        disabled={isBusy}
                        value={u.role}
                        onChange={(e) => {
                          const nextRole = e.target.value as UserRole;
                          void handlePatchUser(
                            u,
                            { role: nextRole },
                            `已将「${u.name}」的角色更新为 ${ROLE_LABELS[nextRole]}`
                          );
                        }}
                        className="rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-2.5 py-1.5 text-xs font-semibold text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
                      >
                        <option value="student">学生 (student)</option>
                        <option value="parent">家长 (parent)</option>
                        <option value="admin">管理员 (admin)</option>
                      </select>
                    </label>

                    <label className="inline-flex items-center gap-1.5 text-xs">
                      <span className="text-on-surface-variant dark:text-dark-on-surface-variant">
                        年级
                      </span>
                      <select
                        aria-label={`修改 ${u.username} 的年级`}
                        disabled={isBusy}
                        value={u.grade}
                        onChange={(e) => {
                          const nextGrade = Number(e.target.value) as GradeNumber;
                          void handlePatchUser(
                            u,
                            { grade: nextGrade },
                            `已调整「${u.name}」的年级为 ${nextGrade} 年级`
                          );
                        }}
                        className="rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-2.5 py-1.5 text-xs font-semibold text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
                      >
                        {GRADES.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void handlePatchUser(
                          u,
                          { disabled: !u.disabled },
                          u.disabled
                            ? `已恢复启用账号「${u.name}」`
                            : `已停用账号「${u.name}」`
                        )
                      }
                      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                        u.disabled
                          ? 'border-success bg-success-container dark:bg-dark-success-container text-success dark:text-dark-success'
                          : 'border-warning/50 bg-surface dark:bg-dark-surface text-warning dark:text-dark-warning hover:bg-warning-container dark:hover:bg-dark-warning-container'
                      }`}
                    >
                      {u.disabled ? (
                        <UserCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
                      ) : (
                        <UserX className="h-3.5 w-3.5" strokeWidth={1.5} />
                      )}
                      <span>{u.disabled ? '恢复启用' : '停用账号'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        if (resetTargetId === u.id) {
                          setResetTargetId(null);
                          setNewPasswordInput('');
                        } else {
                          setResetTargetId(u.id);
                          setNewPasswordInput('');
                          setActionError('');
                        }
                      }}
                      className="stationery-btn-outline inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50"
                    >
                      <KeyRound className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>重置密码</span>
                    </button>
                  </div>
                </div>

                {/* Inline Reset Password Bar */}
                {resetTargetId === u.id && (
                  <div className="flex flex-wrap items-center gap-2 rounded-md border border-rule-divider dark:border-dark-rule-divider bg-background/80 dark:bg-dark-surface-muted p-3">
                    <span className="text-xs font-semibold text-on-surface dark:text-dark-on-surface">
                      为 @{u.username} 设置新密码：
                    </span>
                    <input
                      type="password"
                      value={newPasswordInput}
                      onChange={(e) => setNewPasswordInput(e.target.value)}
                      placeholder="输入至少 6 位新密码"
                      className="w-52 rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-3 py-1.5 text-xs text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleSubmitResetPassword(u)}
                      className="stationery-btn-primary px-3 py-1.5 text-xs font-bold disabled:opacity-50"
                    >
                      {isBusy ? '提交中...' : '确认重置'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setResetTargetId(null);
                        setNewPasswordInput('');
                      }}
                      className="rounded-md border border-surface-border dark:border-dark-surface-border px-2.5 py-1.5 text-xs font-medium text-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      取消
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default AdminUsersPanel;
