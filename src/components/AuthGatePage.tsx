import React, { useState } from 'react';
import { BookOpen, LogIn, RefreshCw, ServerOff, UserPlus } from 'lucide-react';
import { GRADES } from '../data/curriculumData';
import { APP_BRAND } from '../data/mockData';
import type { GradeNumber } from '../types/study';

export interface AuthGatePageProps {
  readonly backendOnline: boolean;
  readonly onLogin: (
    username: string,
    password: string
  ) => Promise<{ readonly ok: boolean; readonly error?: string }>;
  readonly onRegisterParent: (input: {
    readonly username: string;
    readonly password: string;
    readonly childName: string;
    readonly grade: GradeNumber;
    readonly privacyAccepted: boolean;
  }) => Promise<{ readonly ok: boolean; readonly error?: string }>;
  readonly onRetryConnection: () => Promise<unknown>;
  readonly className?: string;
}

export const AuthGatePage: React.FC<AuthGatePageProps> = ({
  backendOnline,
  onLogin,
  onRegisterParent,
  onRetryConnection,
  className = '',
}) => {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [childName, setChildName] = useState('');
  const [grade, setGrade] = useState<GradeNumber>(3);
  const [submitting, setSubmitting] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');

    const trimmedUser = username.trim();
    if (!trimmedUser) {
      setErrorMsg('请输入用户名');
      return;
    }
    if (!password) {
      setErrorMsg('请输入密码');
      return;
    }

    if (tab === 'register') {
      if (password.length < 8) {
        setErrorMsg('密码长度至少需要 8 位');
        return;
      }
      if (!childName.trim()) {
        setErrorMsg('请输入孩子姓名');
        return;
      }
      if (!privacyAccepted) {
        setErrorMsg('请先阅读并勾选同意《隐私说明》');
        return;
      }
    }

    setSubmitting(true);
    const res =
      tab === 'login'
        ? await onLogin(trimmedUser, password)
        : await onRegisterParent({
            username: trimmedUser,
            password,
            childName: childName.trim(),
            grade,
            privacyAccepted: true,
          });
    setSubmitting(false);

    if (!res.ok && res.error) {
      setErrorMsg(res.error);
    }
  };

  const handleRetry = async () => {
    if (retrying) return;
    setRetrying(true);
    await onRetryConnection();
    setRetrying(false);
  };

  return (
    <div
      className={`min-h-screen flex flex-col items-center justify-center paper-canvas bg-background dark:bg-dark-background px-4 py-8 text-on-surface dark:text-dark-on-surface ${className}`}
    >
      <div className="w-full max-w-md space-y-5">
        {/* Stationery Masthead */}
        <div className="text-center space-y-1.5">
          <div className="mx-auto inline-flex items-center gap-2 rounded-sm border border-primary/40 bg-primary-container dark:bg-dark-primary-container px-3 py-1 text-xs font-semibold text-primary dark:text-dark-success">
            <BookOpen className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>{APP_BRAND.enCode} · 小学 · 初中人教版同步练习册</span>
          </div>
          <h1 className="font-serif text-2xl font-bold tracking-wide text-on-surface dark:text-dark-on-surface">
            {APP_BRAND.cnName} · 家庭学习账号
          </h1>
          <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
            {APP_BRAND.tagline}
          </p>
        </div>

        {/* Backend Offline Notice */}
        {!backendOnline && (
          <div className="stationery-sheet border-l-[3px] border-l-warning p-4 flex items-start justify-between gap-3 text-xs">
            <div className="flex items-start gap-2.5 text-warning dark:text-dark-warning">
              <ServerOff className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.5} />
              <div className="space-y-1">
                <p className="font-bold">暂未连接到后端服务</p>
                <p className="text-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                  请先启动后端服务（<code className="font-mono font-bold">npm run server</code> 或 Docker），再登录或注册家庭账号。
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={retrying}
              onClick={() => void handleRetry()}
              className="stationery-btn-outline shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold"
            >
              <RefreshCw
                className={`h-3 w-3 ${retrying ? 'animate-spin' : ''}`}
                strokeWidth={1.5}
              />
              <span>重连</span>
            </button>
          </div>
        )}

        {/* Login / Parent Register Card */}
        <section className="stationery-sheet overflow-hidden shadow-keycap dark:shadow-keycap-dark">
          <div className="grid grid-cols-2 border-b border-rule-divider dark:border-dark-rule-divider bg-surface-muted/45 dark:bg-dark-surface-muted/50">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setErrorMsg('');
              }}
              className={`flex items-center justify-center gap-1.5 py-3 text-xs sm:text-sm font-bold transition-colors ${
                tab === 'login'
                  ? 'border-b-2 border-primary bg-surface dark:bg-dark-surface text-primary dark:text-dark-success'
                  : 'text-on-surface-variant dark:text-dark-on-surface-variant hover:text-on-surface'
              }`}
            >
              <LogIn className="h-4 w-4" strokeWidth={1.5} />
              <span>账号登录</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setErrorMsg('');
              }}
              className={`flex items-center justify-center gap-1.5 py-3 text-xs sm:text-sm font-bold transition-colors ${
                tab === 'register'
                  ? 'border-b-2 border-primary bg-surface dark:bg-dark-surface text-primary dark:text-dark-success'
                  : 'text-on-surface-variant dark:text-dark-on-surface-variant hover:text-on-surface'
              }`}
            >
              <UserPlus className="h-4 w-4" strokeWidth={1.5} />
              <span>家长注册</span>
            </button>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="auth-gate-username"
                className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface"
              >
                {tab === 'register' ? '家长用户名' : '用户名'}
              </label>
              <input
                id="auth-gate-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setErrorMsg('');
                }}
                placeholder="请输入账号用户名（字母或数字）"
                className="w-full rounded-md border-[1.5px] border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2.5 text-sm text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="auth-gate-password"
                className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface"
              >
                登录密码
              </label>
              <input
                id="auth-gate-password"
                type="password"
                autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErrorMsg('');
                }}
                placeholder={tab === 'register' ? '请设置至少 8 位密码' : '请输入登录密码'}
                className="w-full rounded-md border-[1.5px] border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2.5 text-sm text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
              />
            </div>

            {tab === 'register' && (
              <>
                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-gate-child-name"
                    className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface"
                  >
                    孩子姓名
                  </label>
                  <input
                    id="auth-gate-child-name"
                    type="text"
                    value={childName}
                    onChange={(e) => {
                      setChildName(e.target.value);
                      setErrorMsg('');
                    }}
                    placeholder="用于练习册署名与成绩归档"
                    className="w-full rounded-md border-[1.5px] border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2.5 text-sm text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface">
                    孩子所在年级
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {GRADES.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setGrade(g.id as GradeNumber)}
                        className={`rounded-md border py-2 text-xs font-semibold transition-colors ${
                          grade === g.id
                            ? 'border-primary bg-highlighter-soft dark:bg-dark-highlighter-soft text-primary dark:text-highlighter font-bold'
                            : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface dark:text-dark-on-surface hover:border-primary/60'
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-start gap-2.5 rounded-md border border-rule-divider dark:border-dark-rule-divider bg-background/70 dark:bg-dark-surface-muted/60 px-3 py-2.5 text-xs leading-relaxed text-on-surface-variant dark:text-dark-on-surface-variant">
                  <input
                    type="checkbox"
                    checked={privacyAccepted}
                    onChange={(e) => {
                      setPrivacyAccepted(e.target.checked);
                      setErrorMsg('');
                    }}
                    className="mt-0.5 h-3.5 w-3.5 accent-[var(--color-primary,#2A5C45)]"
                  />
                  <span>
                    我已阅读并同意
                    <a
                      href="/privacy.html"
                      target="_blank"
                      rel="noreferrer"
                      className="mx-1 font-semibold text-primary dark:text-dark-success underline-offset-2 hover:underline"
                    >
                      《隐私说明》
                    </a>
                    ：本产品由监护人注册，仅收集孩子昵称、年级与练习记录，用于家庭学习同步。
                  </span>
                </label>
              </>
            )}

            {errorMsg && (
              <p className="rounded-md border border-warning/40 bg-warning-container/60 dark:bg-dark-warning-container/50 px-3 py-2 text-xs font-semibold text-warning dark:text-dark-warning">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="stationery-btn-primary w-full py-3 text-sm font-bold disabled:opacity-60"
            >
              {submitting
                ? '正在提交...'
                : tab === 'login'
                  ? '登录进入练习册'
                  : '注册家庭账号并开始学习'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};

export default AuthGatePage;
