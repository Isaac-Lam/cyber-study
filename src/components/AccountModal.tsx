import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Cloud,
  CloudOff,
  KeyRound,
  LogIn,
  LogOut,
  Shield,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { getGradeLabel, GRADES } from '../data/curriculumData';
import type { GradeNumber, UserAccount, UserRole } from '../types/study';

export interface AccountModalProps {
  readonly isOpen: boolean;
  readonly accounts: readonly UserAccount[];
  readonly currentAccount: UserAccount;
  readonly backendOnline: boolean;
  readonly onSwitchAccount: (id: string) => void;
  readonly onSetRole: (role: UserRole) => void;
  readonly onOpenParentControl: () => void;
  readonly onLoginWithPassword: (
    username: string,
    password: string
  ) => Promise<{ readonly ok: boolean; readonly error?: string }>;
  readonly onRegisterWithPassword: (input: {
    readonly username: string;
    readonly password: string;
    readonly name: string;
    readonly grade: GradeNumber;
    readonly role: 'student' | 'parent';
    readonly avatarEmoji: string;
  }) => Promise<{ readonly ok: boolean; readonly error?: string }>;
  readonly onLogoutAccount: () => Promise<void> | void;
  readonly onClose: () => void;
}

const HANKO_STAMPS = ['林', '陈', '黄', '梁', '学', '勤'] as const;

const DEMO_LOGIN_CHIPS = [
  { label: '演示学生', username: 'xiaoman', pass: '123456' },
  { label: '示范家长', username: 'parent_lin', pass: '123456' },
  { label: '默认管理员', username: 'admin', pass: 'GzStudy@2026' },
] as const;

function getRoleLabel(role: UserRole): string {
  if (role === 'admin') return '教研管理员';
  if (role === 'parent') return '家长伴学端';
  return '学生刷题端';
}

function getSafeStamp(avatarEmoji: string, name: string): string {
  if (avatarEmoji.length === 1 && !/[\uD800-\uDFFF]/.test(avatarEmoji)) {
    return avatarEmoji;
  }
  return name.slice(0, 1) || '学';
}

export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  accounts,
  currentAccount,
  backendOnline,
  onSwitchAccount,
  onSetRole,
  onOpenParentControl,
  onLoginWithPassword,
  onRegisterWithPassword,
  onLogoutAccount,
  onClose,
}) => {
  const [tab, setTab] = useState<'login' | 'register' | 'local'>('login');

  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginPending, setLoginPending] = useState(false);

  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regGrade, setRegGrade] = useState<GradeNumber>(3);
  const [regRole, setRegRole] = useState<'student' | 'parent'>('student');
  const [regStamp, setRegStamp] = useState<string>('林');
  const [regError, setRegError] = useState('');
  const [regPending, setRegPending] = useState(false);

  if (!isOpen) return null;

  const isCloudSignedIn = Boolean(currentAccount.isAuthenticated);
  const activeStamp = getSafeStamp(currentAccount.avatarEmoji, currentAccount.name);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const trimmedUser = loginUsername.trim();
    if (!trimmedUser || !loginPassword) {
      setLoginError('请输入用户名和登录密码');
      return;
    }
    setLoginPending(true);
    const res = await onLoginWithPassword(trimmedUser, loginPassword);
    setLoginPending(false);
    if (!res.ok) {
      setLoginError(res.error ?? '登录失败，请检查账号或密码');
      return;
    }
    setLoginPassword('');
    onClose();
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');
    const cleanUser = regUsername.trim();
    const cleanName = regName.trim();

    if (!/^[a-zA-Z0-9_]{3,24}$/.test(cleanUser)) {
      setRegError('用户名需为 3–24 位英文字母、数字或下划线');
      return;
    }
    if (regPassword.length < 6) {
      setRegError('登录密码至少需要 6 位字符');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setRegError('两次输入的密码不一致，请核对');
      return;
    }
    if (!cleanName) {
      setRegError('请填写学生或家长姓名 / 昵称');
      return;
    }

    setRegPending(true);
    const res = await onRegisterWithPassword({
      username: cleanUser,
      password: regPassword,
      name: cleanName,
      grade: regGrade,
      role: regRole,
      avatarEmoji: regStamp,
    });
    setRegPending(false);

    if (!res.ok) {
      setRegError(res.error ?? '注册失败，请稍后重试');
      return;
    }

    setRegUsername('');
    setRegPassword('');
    setRegConfirmPassword('');
    setRegName('');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="账号登录与名册管理"
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 dark:bg-dark-background/80 p-4"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-lg border-[1.5px] border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface shadow-keycap dark:shadow-keycap-dark animate-ink-fade">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-rule-divider dark:border-dark-rule-divider px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5 text-primary" strokeWidth={1.5} />
            <div>
              <h2 className="font-serif text-lg font-bold text-on-surface dark:text-dark-on-surface">
                账号登录与学生名册
              </h2>
              <div className="flex items-center gap-2 text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
                {backendOnline ? (
                  <span className="inline-flex items-center gap-1 text-success font-medium">
                    <Cloud className="h-3.5 w-3.5" strokeWidth={1.5} />
                    云端 SQLite 同步服务在线
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-on-surface-variant dark:text-dark-on-surface-variant">
                    <CloudOff className="h-3.5 w-3.5" strokeWidth={1.5} />
                    当前为本地离线模式
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭账号弹窗"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-surface-border dark:border-dark-surface-border text-on-surface-variant dark:text-dark-on-surface-variant hover:border-primary"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Binder Tabs */}
        <div className="flex border-b border-rule-divider dark:border-dark-rule-divider bg-surface-muted/40 dark:bg-dark-surface-muted/50 px-6 pt-2.5 gap-1.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setTab('login')}
            className={`flex shrink-0 items-center gap-1.5 rounded-t-md px-3.5 py-2 text-xs font-semibold ${
              tab === 'login'
                ? '-mb-px border-x border-t border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-primary dark:text-dark-success'
                : 'text-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            <LogIn className="h-3.5 w-3.5" strokeWidth={1.5} />
            账号登录
          </button>
          <button
            type="button"
            onClick={() => setTab('register')}
            className={`flex shrink-0 items-center gap-1.5 rounded-t-md px-3.5 py-2 text-xs font-semibold ${
              tab === 'register'
                ? '-mb-px border-x border-t border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-primary dark:text-dark-success'
                : 'text-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" strokeWidth={1.5} />
            新用户注册
          </button>
          <button
            type="button"
            onClick={() => setTab('local')}
            className={`flex shrink-0 items-center gap-1.5 rounded-t-md px-3.5 py-2 text-xs font-semibold ${
              tab === 'local'
                ? '-mb-px border-x border-t border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-primary dark:text-dark-success'
                : 'text-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            <Users className="h-3.5 w-3.5" strokeWidth={1.5} />
            本地快速体验 ({accounts.length})
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {tab === 'login' && (
            <div className="space-y-4">
              {/* Current Signed-in Status Banner */}
              {isCloudSignedIn ? (
                <div className="rounded-md border border-success/50 bg-success-container dark:bg-dark-success-container p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border-[1.5px] border-warning bg-surface dark:bg-dark-surface font-serif text-lg font-bold text-warning">
                        {activeStamp}
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-serif text-sm font-bold text-on-surface dark:text-dark-on-surface">
                            {currentAccount.name}
                          </span>
                          {currentAccount.username && (
                            <span className="font-mono text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
                              @{currentAccount.username}
                            </span>
                          )}
                          <span className="rounded-sm border border-primary/40 bg-surface dark:bg-dark-surface px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                            {getRoleLabel(currentAccount.role)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-success font-medium">
                          已登录云端 SQLite 账号 · {getGradeLabel(currentAccount.grade)} · 练习记录与错题实时同步
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {(currentAccount.role === 'parent' ||
                      currentAccount.role === 'admin') && (
                      <Link
                        to="/admin"
                        onClick={onClose}
                        className="stationery-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
                        进入后台管理
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => void onLogoutAccount()}
                      className="stationery-btn-red inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
                    >
                      <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} />
                      退出云端登录
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-md border border-rule-divider dark:border-dark-rule-divider bg-background/70 dark:bg-dark-surface-muted/50 px-3.5 py-2.5 text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
                  当前处于<span className="font-semibold text-on-surface dark:text-dark-on-surface">离线本地模式</span>（{currentAccount.name}）。登录云端账号即可将做题记录、错题本与家长控制规则持久化保存至 SQLite 数据库。
                </div>
              )}

              {!backendOnline && (
                <div className="rounded-md border border-warning/40 bg-warning-container dark:bg-dark-warning-container px-3.5 py-2.5 text-xs text-on-warning-container dark:text-dark-warning">
                  提示：当前未检测到后端 API 服务（npm run server 或 Docker）。您仍可点击下方登录尝试重连，或切换至「本地快速体验」离线试用。
                </div>
              )}

              {/* One-Click Demo Fill Chips */}
              <div className="space-y-1.5">
                <span className="block text-[11px] font-semibold text-on-surface-variant dark:text-dark-on-surface-variant">
                  快速填入演示凭证（点击填入后登录）：
                </span>
                <div className="flex flex-wrap gap-2">
                  {DEMO_LOGIN_CHIPS.map((chip) => (
                    <button
                      key={chip.username}
                      type="button"
                      onClick={() => {
                        setLoginUsername(chip.username);
                        setLoginPassword(chip.pass);
                        setLoginError('');
                      }}
                      className="rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-2.5 py-1.5 text-xs font-medium text-on-surface dark:text-dark-on-surface hover:border-primary transition-colors"
                    >
                      <span>{chip.label}</span>
                      <span className="ml-1 font-mono text-[11px] text-primary dark:text-dark-success">
                        {chip.username}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleLoginSubmit} className="space-y-3.5">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface">
                    用户名
                  </label>
                  <input
                    type="text"
                    autoComplete="username"
                    value={loginUsername}
                    onChange={(e) => {
                      setLoginUsername(e.target.value);
                      setLoginError('');
                    }}
                    placeholder="例如：xiaoman / parent_lin / admin"
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 font-mono text-sm text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface">
                    登录密码
                  </label>
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => {
                      setLoginPassword(e.target.value);
                      setLoginError('');
                    }}
                    placeholder="请输入至少 6 位密码"
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 font-mono text-sm text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
                  />
                </div>

                {loginError && (
                  <p className="rounded-md border border-warning/40 bg-warning-container dark:bg-dark-warning-container px-3 py-2 text-xs font-semibold text-warning">
                    {loginError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loginPending}
                  className="stationery-btn-primary w-full flex items-center justify-center gap-2 py-2.5 text-sm font-bold disabled:opacity-60"
                >
                  <KeyRound className="h-4 w-4" strokeWidth={1.5} />
                  {loginPending
                    ? '正在验证云端账号...'
                    : isCloudSignedIn
                      ? '切换登录该云端账号'
                      : '登录并同步学习档案'}
                </button>
              </form>
            </div>
          )}

          {tab === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface">
                    登录用户名
                  </label>
                  <input
                    type="text"
                    required
                    value={regUsername}
                    onChange={(e) => {
                      setRegUsername(e.target.value);
                      setRegError('');
                    }}
                    placeholder="3-24位英文/数字/下划线"
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 font-mono text-sm text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface">
                    姓名 / 昵称
                  </label>
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => {
                      setRegName(e.target.value);
                      if (e.target.value.trim().length > 0) {
                        setRegStamp(e.target.value.trim().slice(0, 1));
                      }
                      setRegError('');
                    }}
                    placeholder="例如：黄嘉明"
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 text-sm font-medium text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface">
                    设置密码（至少 6 位）
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={regPassword}
                    onChange={(e) => {
                      setRegPassword(e.target.value);
                      setRegError('');
                    }}
                    placeholder="至少 6 位字符"
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 font-mono text-sm text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface">
                    确认密码
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={regConfirmPassword}
                    onChange={(e) => {
                      setRegConfirmPassword(e.target.value);
                      setRegError('');
                    }}
                    placeholder="再次输入密码"
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 font-mono text-sm text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface">
                  所在年级
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {GRADES.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setRegGrade(g.id)}
                      className={`rounded-md py-2 text-xs font-semibold border ${
                        regGrade === g.id
                          ? 'border-primary bg-highlighter-soft dark:bg-dark-highlighter-soft text-primary dark:text-highlighter'
                          : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface dark:text-dark-on-surface'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface">
                    名章印记
                  </label>
                  <div className="flex items-center gap-1.5">
                    {HANKO_STAMPS.map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => setRegStamp(ch)}
                        className={`flex h-8 w-8 items-center justify-center rounded-sm border font-serif text-sm font-bold transition-colors ${
                          regStamp === ch
                            ? 'border-[1.5px] border-warning bg-warning-container dark:bg-dark-warning-container text-warning'
                            : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface-variant dark:text-dark-on-surface-variant'
                        }`}
                      >
                        {ch}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface">
                    注册身份
                  </label>
                  <div className="flex gap-1.5">
                    {(['student', 'parent'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRegRole(r)}
                        className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
                          regRole === r
                            ? 'border-primary bg-primary text-on-primary'
                            : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface dark:text-dark-on-surface'
                        }`}
                      >
                        {r === 'student' ? '学生' : '家长'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {regError && (
                <p className="rounded-md border border-warning/40 bg-warning-container dark:bg-dark-warning-container px-3 py-2 text-xs font-semibold text-warning">
                  {regError}
                </p>
              )}

              <button
                type="submit"
                disabled={regPending}
                className="stationery-btn-primary w-full py-3 text-sm font-bold disabled:opacity-60"
              >
                {regPending ? '正在注册云端档案...' : '注册账号并登录'}
              </button>
            </form>
          )}

          {tab === 'local' && (
            <div className="space-y-5">
              {isCloudSignedIn && (
                <div className="rounded-md border border-primary/40 bg-highlighter-soft/60 dark:bg-dark-highlighter-soft/50 px-3.5 py-2.5 text-xs text-on-surface dark:text-dark-on-surface">
                  当前已登录云端账号（{currentAccount.name}）。点击下方任意本地演示名册，将自动退出云端登录并切换至离线本地体验。
                </div>
              )}

              {/* Perspective Switcher */}
              <div className="rounded-md border border-rule-divider dark:border-dark-rule-divider bg-background/70 dark:bg-dark-surface-muted/50 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-on-surface dark:text-dark-on-surface">
                    当前使用视角
                  </span>
                  <span className="font-medium text-primary">
                    {getRoleLabel(currentAccount.role)}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isCloudSignedIn}
                    onClick={() => onSetRole('student')}
                    className={`rounded-md py-2 text-xs font-semibold border disabled:opacity-50 ${
                      currentAccount.role === 'student'
                        ? 'border-primary bg-primary text-on-primary'
                        : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface dark:text-dark-on-surface'
                    }`}
                  >
                    学生端视角
                  </button>
                  <button
                    type="button"
                    disabled={isCloudSignedIn}
                    onClick={() => {
                      onSetRole('parent');
                      onClose();
                      onOpenParentControl();
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold border disabled:opacity-50 ${
                      currentAccount.role === 'parent'
                        ? 'border-warning bg-warning text-on-primary'
                        : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface dark:text-dark-on-surface'
                    }`}
                  >
                    <Shield className="h-3.5 w-3.5" strokeWidth={1.5} />
                    家长端视角（去设置）
                  </button>
                </div>
              </div>

              {/* Offline Demo Accounts List */}
              <div className="divide-y divide-rule-divider dark:divide-dark-rule-divider border-y border-rule-divider dark:border-dark-rule-divider max-h-60 overflow-y-auto">
                {accounts.map((acc) => {
                  const isCurrent = !isCloudSignedIn && acc.id === currentAccount.id;
                  const displayStamp = getSafeStamp(acc.avatarEmoji, acc.name);

                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => {
                        onSwitchAccount(acc.id);
                        onClose();
                      }}
                      className={`w-full flex items-center justify-between gap-3 py-3 px-2 text-left transition-colors ${
                        isCurrent
                          ? 'bg-highlighter-soft/60 dark:bg-dark-highlighter-soft/50'
                          : 'hover:bg-surface-muted/40 dark:hover:bg-dark-surface-muted/40'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-sm border-[1.5px] border-warning font-serif text-base font-bold text-warning">
                          {displayStamp}
                        </span>
                        <div>
                          <p className="font-serif font-bold text-sm text-on-surface dark:text-dark-on-surface">
                            {acc.name} · {getGradeLabel(acc.grade)}
                          </p>
                          <p className="font-mono text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            错题 {acc.mistakes.length} 道 · 练习 {acc.records.length} 场 · 打卡 {acc.streakDays} 天
                          </p>
                        </div>
                      </div>
                      {isCurrent && (
                        <Check className="h-4 w-4 text-primary" strokeWidth={2} />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AccountModal;
