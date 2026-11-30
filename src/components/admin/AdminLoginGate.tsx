import React, { useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  LogOut,
  RefreshCw,
  ServerOff,
  ShieldCheck,
  UserPlus,
  Wrench,
} from 'lucide-react';
import { GRADES } from '../../data/curriculumData';
import type { GradeNumber, UserAccount } from '../../types/study';

export interface AdminLoginGateProps {
  readonly backendOnline: boolean;
  readonly currentAccount: UserAccount;
  readonly isAuthenticated: boolean;
  readonly onLoginWithPassword: (
    username: string,
    password: string
  ) => Promise<
    | { readonly ok: true; readonly user: UserAccount }
    | { readonly ok: false; readonly error: string }
  >;
  readonly onRegisterParent: (input: {
    readonly username: string;
    readonly password: string;
    readonly name: string;
    readonly grade: GradeNumber;
    readonly role: 'student' | 'parent';
    readonly avatarEmoji: string;
  }) => Promise<
    | { readonly ok: true; readonly user: UserAccount }
    | { readonly ok: false; readonly error: string }
  >;
  readonly onLogout: () => Promise<void>;
  readonly onRetryConnection: () => Promise<void>;
  readonly onEnterOfflineParentMode: () => void;
  readonly className?: string;
}

const PARENT_HANKO_STAMPS = ['家', '林', '陈', '黄', '梁', '勤'] as const;
const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,24}$/;

export const AdminLoginGate: React.FC<AdminLoginGateProps> = ({
  backendOnline,
  currentAccount,
  isAuthenticated,
  onLoginWithPassword,
  onRegisterParent,
  onLogout,
  onRetryConnection,
  onEnterOfflineParentMode,
  className = '',
}) => {
  const [gateTab, setGateTab] = useState<'login' | 'register'>('login');

  // Login form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginHint, setLoginHint] = useState('');
  const [isSubmittingLogin, setIsSubmittingLogin] = useState(false);
  const [isCheckingHealth, setIsCheckingHealth] = useState(false);

  // Register parent form state
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regGrade, setRegGrade] = useState<GradeNumber>(3);
  const [regStamp, setRegStamp] = useState<string>('家');
  const [regError, setRegError] = useState('');
  const [isSubmittingRegister, setIsSubmittingRegister] = useState(false);

  // Offline PIN unlock state when student tries offline local admin
  const [showOfflinePinBox, setShowOfflinePinBox] = useState(false);
  const [offlinePinInput, setOfflinePinInput] = useState('');
  const [offlinePinError, setOfflinePinError] = useState('');

  const handleFillDemo = (
    demoUser: string,
    demoPass: string,
    label: string
  ) => {
    setGateTab('login');
    setUsername(demoUser);
    setPassword(demoPass);
    setLoginError('');
    setLoginHint(`已填入${label}凭据，点击下方按钮即可验证登录`);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginHint('');
    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setLoginError('请输入用户名和密码');
      return;
    }

    setIsSubmittingLogin(true);
    const res = await onLoginWithPassword(trimmedUser, password);
    setIsSubmittingLogin(false);

    if (!res.ok) {
      setLoginError(res.error);
      return;
    }

    if (res.user.role === 'student') {
      setLoginError(
        `账号「${res.user.name}」为学生身份（student），仅家长或教研管理员可进入后台管理台。`
      );
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');
    const trimmedUser = regUsername.trim();
    const trimmedName = regName.trim();

    if (!USERNAME_REGEX.test(trimmedUser)) {
      setRegError('用户名需为 3–24 位字母、数字或下划线');
      return;
    }
    if (regPassword.length < 6) {
      setRegError('登录密码至少需要 6 位字符');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setRegError('两次输入的密码不一致');
      return;
    }
    if (!trimmedName) {
      setRegError('请填写家长称呼（例如：陈爸爸 / 林妈妈）');
      return;
    }

    setIsSubmittingRegister(true);
    const res = await onRegisterParent({
      username: trimmedUser,
      password: regPassword,
      name: trimmedName,
      grade: regGrade,
      role: 'parent',
      avatarEmoji: regStamp,
    });
    setIsSubmittingRegister(false);

    if (!res.ok) {
      setRegError(res.error);
    }
  };

  const handleRetryCheck = async () => {
    setIsCheckingHealth(true);
    await onRetryConnection();
    setIsCheckingHealth(false);
  };

  const handleUnlockOfflineMode = () => {
    if (currentAccount.role !== 'student') {
      onEnterOfflineParentMode();
      return;
    }
    setShowOfflinePinBox((prev) => !prev);
    setOfflinePinError('');
  };

  const handleOfflinePinVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (offlinePinInput === currentAccount.parentSettings.pin) {
      setOfflinePinError('');
      onEnterOfflineParentMode();
    } else {
      setOfflinePinError(
        `PIN 码不正确（当前账号默认 PIN：${currentAccount.parentSettings.pin}）`
      );
    }
  };

  return (
    <div className={`mx-auto max-w-2xl space-y-5 ${className}`}>
      {/* Offline API Notice Banner */}
      {!backendOnline && (
        <section className="stationery-sheet border-warning/50 p-5 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div className="flex items-start gap-3">
              <ServerOff
                className="mt-0.5 h-5 w-5 shrink-0 text-warning dark:text-dark-warning"
                strokeWidth={1.5}
              />
              <div className="space-y-1">
                <h2 className="font-serif text-base font-bold text-on-surface dark:text-dark-on-surface">
                  后端 API 当前未在线（纯静态离线预览模式）
                </h2>
                <p className="text-xs leading-relaxed text-on-surface-variant dark:text-dark-on-surface-variant">
                  云端账号鉴权、SQLite 题库持久化与全站用户管理需要启动 Node 后端服务。可在项目根目录运行{' '}
                  <code className="rounded-sm border border-surface-border dark:border-dark-surface-border bg-surface-muted dark:bg-dark-surface-muted px-1.5 py-0.5 font-mono text-[11px] text-on-surface dark:text-dark-on-surface">
                    npm run server
                  </code>{' '}
                  或{' '}
                  <code className="rounded-sm border border-surface-border dark:border-dark-surface-border bg-surface-muted dark:bg-dark-surface-muted px-1.5 py-0.5 font-mono text-[11px] text-on-surface dark:text-dark-on-surface">
                    npm run dev:full
                  </code>
                  ，或使用 Docker 一键启动。
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={isCheckingHealth}
              onClick={handleRetryCheck}
              className="stationery-btn-outline shrink-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isCheckingHealth ? 'animate-spin' : ''}`}
                strokeWidth={1.5}
              />
              <span>{isCheckingHealth ? '检测中...' : '重新检测连接'}</span>
            </button>
          </div>

          <div className="border-t border-rule-divider dark:border-dark-rule-divider pt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
              离线状态下仍可使用浏览器本地自定义题库录入、导出备份及家长端设定。
            </p>
            <button
              type="button"
              onClick={handleUnlockOfflineMode}
              className="stationery-btn-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-primary dark:text-dark-success"
            >
              <Wrench className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>管理本地自定义题库与设置</span>
            </button>
          </div>

          {showOfflinePinBox && currentAccount.role === 'student' && (
            <form
              onSubmit={handleOfflinePinVerify}
              className="rounded-md border border-rule-divider dark:border-dark-rule-divider bg-background/80 dark:bg-dark-surface-muted p-3.5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-on-surface dark:text-dark-on-surface">
                  验证本地 4 位家长守护 PIN 码以进入离线管理台
                </span>
                <span className="font-mono text-[11px] text-primary dark:text-dark-success tabular-nums">
                  演示默认 PIN：{currentAccount.parentSettings.pin}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={offlinePinInput}
                  onChange={(e) => {
                    setOfflinePinInput(
                      e.target.value.replace(/\D/g, '').slice(0, 4)
                    );
                    setOfflinePinError('');
                  }}
                  placeholder="输入 4 位 PIN"
                  className="w-36 rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-3 py-2 text-center font-mono text-sm font-bold tracking-widest text-on-surface dark:text-dark-on-surface tabular-nums focus:border-primary focus:outline-none"
                />
                <button
                  type="submit"
                  className="stationery-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold"
                >
                  <KeyRound className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>解锁离线管理</span>
                </button>
              </div>
              {offlinePinError && (
                <p className="text-xs font-semibold text-warning dark:text-dark-warning">
                  {offlinePinError}
                </p>
              )}
            </form>
          )}
        </section>
      )}

      {/* Main Stationery Gate Card */}
      <section className="stationery-sheet overflow-hidden">
        {/* Sheet Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule-divider dark:border-dark-rule-divider px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md border border-primary/40 bg-primary-container dark:bg-dark-primary-container text-primary dark:text-dark-success">
              <ShieldCheck className="h-5 w-5" strokeWidth={1.5} />
            </div>
            <div>
              <h1 className="font-serif text-xl font-bold text-on-surface dark:text-dark-on-surface">
                后端管理登录验证
              </h1>
              <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
                面向伴学家长与教研管理员：云端录入校本自定义题目、设定每日目标与管理账号权限
              </p>
            </div>
          </div>

          {isAuthenticated && currentAccount.role === 'student' && (
            <button
              type="button"
              onClick={() => void onLogout()}
              className="stationery-btn-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
            >
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>退出学生账号</span>
            </button>
          )}
        </div>

        {/* Notice if currently signed in as student */}
        {isAuthenticated && currentAccount.role === 'student' && (
          <div className="border-b border-rule-divider dark:border-dark-rule-divider bg-warning-container/60 dark:bg-dark-warning-container/50 px-6 py-3 flex items-start gap-2.5 text-xs text-warning dark:text-dark-warning">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
            <p className="leading-relaxed">
              当前已登录学生账号「{currentAccount.name}」（@{currentAccount.username ?? 'student'}），学生端仅支持同步做题与错题复盘。请在下方登录家长或教研管理员账号。
            </p>
          </div>
        )}

        {/* Loose-Leaf Binder Tabs */}
        <div className="flex border-b border-rule-divider dark:border-dark-rule-divider bg-surface-muted/40 dark:bg-dark-surface-muted/50 px-6 pt-3 gap-2">
          <button
            type="button"
            onClick={() => {
              setGateTab('login');
              setRegError('');
            }}
            className={`flex items-center gap-1.5 rounded-t-md px-4 py-2 text-xs font-semibold transition-colors ${
              gateTab === 'login'
                ? '-mb-px border-x border-t border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-primary dark:text-dark-success'
                : 'text-on-surface-variant dark:text-dark-on-surface-variant hover:text-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            <LogIn className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>管理员 / 家长登录</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setGateTab('register');
              setLoginError('');
            }}
            className={`flex items-center gap-1.5 rounded-t-md px-4 py-2 text-xs font-semibold transition-colors ${
              gateTab === 'register'
                ? '-mb-px border-x border-t border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-primary dark:text-dark-success'
                : 'text-on-surface-variant dark:text-dark-on-surface-variant hover:text-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>注册新家长账号</span>
          </button>
        </div>

        {gateTab === 'login' ? (
          <form onSubmit={handleLoginSubmit} className="p-6 space-y-5">
            {/* Demo Credentials Hint Chips */}
            <div className="rounded-md border border-rule-divider dark:border-dark-rule-divider bg-background/70 dark:bg-dark-surface-muted/60 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-on-surface dark:text-dark-on-surface">
                  快速演示凭据（点击一键填入）
                </span>
                <span className="font-mono text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
                  SQLite 预置账号
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleFillDemo('admin', 'GzStudy@2026', '默认教研管理员')
                  }
                  className="inline-flex items-center gap-2 rounded-md border border-warning/45 bg-warning-container/60 dark:bg-dark-warning-container/60 px-3 py-1.5 text-xs font-semibold text-warning dark:text-dark-warning hover:border-warning transition-colors"
                >
                  <span>默认管理员</span>
                  <span className="font-mono text-[11px] tabular-nums">
                    admin / GzStudy@2026
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleFillDemo('parent_lin', '123456', '示范家长')
                  }
                  className="inline-flex items-center gap-2 rounded-md border border-primary/40 bg-primary-container dark:bg-dark-primary-container px-3 py-1.5 text-xs font-semibold text-primary dark:text-dark-success hover:border-primary transition-colors"
                >
                  <span>示范家长</span>
                  <span className="font-mono text-[11px] tabular-nums">
                    parent_lin / 123456
                  </span>
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-login-username"
                  className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface"
                >
                  登录用户名
                </label>
                <input
                  id="admin-login-username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setLoginError('');
                  }}
                  placeholder="请输入 admin 或家长用户名"
                  className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3.5 py-2.5 text-sm font-medium text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="admin-login-password"
                  className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface"
                >
                  登录密码
                </label>
                <div className="relative">
                  <input
                    id="admin-login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setLoginError('');
                    }}
                    placeholder="请输入登录密码"
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3.5 py-2.5 pr-10 text-sm font-medium text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? '隐藏密码' : '显示密码'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-sm p-1 text-on-surface-variant dark:text-dark-on-surface-variant hover:text-on-surface dark:hover:text-dark-on-surface"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                    ) : (
                      <Eye className="h-4 w-4" strokeWidth={1.5} />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {loginHint && !loginError && (
              <p className="rounded-md border border-success/40 bg-success-container dark:bg-dark-success-container px-3 py-2 text-xs font-medium text-success dark:text-dark-success">
                {loginHint}
              </p>
            )}

            {loginError && (
              <div className="rounded-md border border-warning/45 bg-warning-container dark:bg-dark-warning-container px-3.5 py-2.5 text-xs font-semibold text-warning dark:text-dark-warning">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmittingLogin}
              className="stationery-btn-primary w-full flex items-center justify-center gap-2 py-3 text-sm font-bold disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" strokeWidth={1.5} />
              <span>
                {isSubmittingLogin ? '正在验证身份...' : '验证并进入管理后台'}
              </span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegisterSubmit} className="p-6 space-y-4">
            <div className="rounded-md border border-rule-divider dark:border-dark-rule-divider bg-background/70 dark:bg-dark-surface-muted/60 px-3.5 py-2.5 text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
              注册后的家长账号可独立录题、修改本人发布的云端自定义题目，并同步孩子的年级锁定与每日刷题目标。
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label
                  htmlFor="reg-parent-username"
                  className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface"
                >
                  用户名（3–24 位字母/数字/下划线）
                </label>
                <input
                  id="reg-parent-username"
                  type="text"
                  required
                  value={regUsername}
                  onChange={(e) => {
                    setRegUsername(e.target.value);
                    setRegError('');
                  }}
                  placeholder="例如：parent_chen"
                  className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 text-sm text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reg-parent-name"
                  className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface"
                >
                  家长称呼 / 显示姓名
                </label>
                <input
                  id="reg-parent-name"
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
                  placeholder="例如：陈家长"
                  className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 text-sm text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label
                  htmlFor="reg-parent-password"
                  className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface"
                >
                  登录密码（至少 6 位）
                </label>
                <input
                  id="reg-parent-password"
                  type="password"
                  required
                  value={regPassword}
                  onChange={(e) => {
                    setRegPassword(e.target.value);
                    setRegError('');
                  }}
                  placeholder="至少 6 位字符"
                  className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 text-sm text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reg-parent-confirm"
                  className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface"
                >
                  确认密码
                </label>
                <input
                  id="reg-parent-confirm"
                  type="password"
                  required
                  value={regConfirmPassword}
                  onChange={(e) => {
                    setRegConfirmPassword(e.target.value);
                    setRegError('');
                  }}
                  placeholder="再次输入密码"
                  className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 text-sm text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface">
                孩子当前所在年级
              </span>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {GRADES.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setRegGrade(g.id)}
                    className={`rounded-md border py-2 text-xs font-semibold transition-colors ${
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

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface">
                名章印记
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {PARENT_HANKO_STAMPS.map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setRegStamp(ch)}
                    className={`flex h-8 w-8 items-center justify-center rounded-sm border font-serif text-sm font-bold transition-colors ${
                      regStamp === ch
                        ? 'border-[1.5px] border-warning bg-warning-container dark:bg-dark-warning-container text-warning dark:text-dark-warning'
                        : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
            </div>

            {regError && (
              <div className="rounded-md border border-warning/45 bg-warning-container dark:bg-dark-warning-container px-3.5 py-2.5 text-xs font-semibold text-warning dark:text-dark-warning">
                {regError}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmittingRegister}
              className="stationery-btn-primary w-full flex items-center justify-center gap-2 py-3 text-sm font-bold disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" strokeWidth={1.5} />
              <span>
                {isSubmittingRegister ? '正在创建家长账号...' : '注册家长账号并登录'}
              </span>
            </button>
          </form>
        )}
      </section>
    </div>
  );
};

export default AdminLoginGate;
