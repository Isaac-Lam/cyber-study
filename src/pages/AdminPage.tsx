import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookMarked,
  BookOpen,
  Lock,
  LogOut,
  RefreshCw,
  ServerOff,
  ShieldCheck,
  Target,
  Users,
} from 'lucide-react';
import { fetchAdminOverviewApi } from '../api/client';
import { AdminLoginGate } from '../components/admin/AdminLoginGate';
import { AdminOverviewStrip } from '../components/admin/AdminOverviewStrip';
import { AdminParentSettingsPanel } from '../components/admin/AdminParentSettingsPanel';
import { AdminQuestionsPanel } from '../components/admin/AdminQuestionsPanel';
import { AdminUsersPanel } from '../components/admin/AdminUsersPanel';
import { useStudy } from '../context/StudyContext';
import type { AdminOverview, QuestionItem } from '../types/study';

export interface AdminPageProps {
  readonly className?: string;
}

type AdminTab = 'questions' | 'settings' | 'users';

export const AdminPage: React.FC<AdminPageProps> = ({ className = '' }) => {
  const {
    currentAccount,
    customQuestions,
    authToken,
    backendOnline,
    isSyncing,
    showToast,
    loginWithPassword,
    registerWithPassword,
    logoutAccount,
    refreshCustomQuestions,
    createBackendCustomQuestion,
    updateBackendCustomQuestion,
    importCustomQuestions,
    deleteCustomQuestion,
    updateParentSettings,
    openImportModal,
  } = useStudy();

  const [activeTab, setActiveTab] = useState<AdminTab>('questions');
  const [offlineParentUnlocked, setOfflineParentUnlocked] =
    useState<boolean>(false);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [isLoadingOverview, setIsLoadingOverview] = useState<boolean>(false);
  const [isRefreshingQuestions, setIsRefreshingQuestions] =
    useState<boolean>(false);

  const isAuthenticated = Boolean(authToken && currentAccount.isAuthenticated);
  const hasCloudAdminRole =
    isAuthenticated &&
    (currentAccount.role === 'parent' || currentAccount.role === 'admin');
  const isOfflineLocalSession = !backendOnline && offlineParentUnlocked;
  const canAccessConsole = hasCloudAdminRole || isOfflineLocalSession;

  useEffect(() => {
    if (backendOnline && offlineParentUnlocked) {
      setOfflineParentUnlocked(false);
    }
  }, [backendOnline, offlineParentUnlocked]);

  const loadOverview = useCallback(async () => {
    if (!hasCloudAdminRole || !backendOnline || !authToken) {
      setOverview(null);
      return;
    }
    setIsLoadingOverview(true);
    const res = await fetchAdminOverviewApi(authToken);
    setIsLoadingOverview(false);
    if (res.ok) {
      setOverview(res.data);
    }
  }, [hasCloudAdminRole, backendOnline, authToken]);

  useEffect(() => {
    if (hasCloudAdminRole && backendOnline && authToken) {
      void loadOverview();
    } else {
      setOverview(null);
    }
  }, [hasCloudAdminRole, backendOnline, authToken, loadOverview]);

  const handleRefreshAll = async () => {
    setIsRefreshingQuestions(true);
    await Promise.all([refreshCustomQuestions(), loadOverview()]);
    setIsRefreshingQuestions(false);
    showToast('已同步最新云端题库与统计概览');
  };

  const handleRetryConnection = async () => {
    const res = await refreshCustomQuestions();
    if (res.ok) {
      showToast('已重新连接后端 API 与 SQLite 数据库');
    } else {
      showToast('仍未检测到后端 API，请确认已运行 npm run server');
    }
  };

  const handleCreateQuestion = async (
    item: QuestionItem,
    isPublic: boolean
  ): Promise<boolean> => {
    if (hasCloudAdminRole && backendOnline && authToken) {
      const res = await createBackendCustomQuestion(item, isPublic);
      if (res.ok) {
        void loadOverview();
        return true;
      }
      return false;
    }

    await importCustomQuestions([{ ...item, isPublic }], isPublic);
    return true;
  };

  const handleUpdateQuestion = async (
    id: string,
    item: QuestionItem,
    isPublic: boolean
  ): Promise<boolean> => {
    const res = await updateBackendCustomQuestion(id, item, isPublic);
    if (res.ok) {
      void loadOverview();
      return true;
    }
    return false;
  };

  const handleDeleteQuestion = async (id: string): Promise<void> => {
    await deleteCustomQuestion(id);
    if (hasCloudAdminRole && backendOnline && authToken) {
      void loadOverview();
    }
  };

  const handleLogoutOrExit = async () => {
    if (isOfflineLocalSession) {
      setOfflineParentUnlocked(false);
      showToast('已退出离线本地管理模式');
      return;
    }
    await logoutAccount();
  };

  if (!canAccessConsole) {
    return (
      <div className={`py-2 ${className}`}>
        <AdminLoginGate
          backendOnline={backendOnline}
          currentAccount={currentAccount}
          isAuthenticated={isAuthenticated}
          onLoginWithPassword={loginWithPassword}
          onRegisterParent={registerWithPassword}
          onLogout={logoutAccount}
          onRetryConnection={handleRetryConnection}
          onEnterOfflineParentMode={() => {
            setOfflineParentUnlocked(true);
            setActiveTab('questions');
            showToast('已进入离线本地题库与家长设置管理模式');
          }}
        />
      </div>
    );
  }

  const stampChar =
    currentAccount.avatarEmoji.length === 1 &&
    !/[\uD800-\uDFFF]/.test(currentAccount.avatarEmoji)
      ? currentAccount.avatarEmoji
      : currentAccount.name.slice(0, 1) || '管';

  const isAdminUser =
    currentAccount.role === 'admin' && !isOfflineLocalSession;

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Editorial Console Header */}
      <section className="stationery-sheet p-5 md:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border-[1.5px] border-warning bg-surface dark:bg-dark-surface font-serif text-lg font-bold text-warning dark:text-dark-warning">
              {stampChar}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-serif text-xl font-bold text-on-surface dark:text-dark-on-surface">
                  后端管理控制台
                </h1>
                <span
                  className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-[11px] font-semibold ${
                    isAdminUser
                      ? 'border-warning/45 bg-warning-container dark:bg-dark-warning-container text-warning dark:text-dark-warning'
                      : 'border-primary/40 bg-primary-container dark:bg-dark-primary-container text-primary dark:text-dark-success'
                  }`}
                >
                  <ShieldCheck className="h-3 w-3" strokeWidth={1.5} />
                  <span>
                    {isOfflineLocalSession
                      ? '离线本地家长模式'
                      : isAdminUser
                        ? '教研管理员 (admin)'
                        : '伴学家长 (parent)'}
                  </span>
                </span>
                {currentAccount.username && !isOfflineLocalSession && (
                  <span className="font-mono text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
                    @{currentAccount.username}
                  </span>
                )}
              </div>
              <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
                统一管理云端自定义题库、孩子年级与每日目标设定
                {isAdminUser ? '，以及全站账号权限与密码重置' : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/custom"
              className="stationery-btn-outline inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
            >
              <BookOpen className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>自定义刷题室</span>
            </Link>

            {backendOnline && !isOfflineLocalSession && (
              <button
                type="button"
                disabled={isRefreshingQuestions || isLoadingOverview}
                onClick={() => void handleRefreshAll()}
                className="stationery-btn-outline inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${
                    isRefreshingQuestions || isLoadingOverview
                      ? 'animate-spin'
                      : ''
                  }`}
                  strokeWidth={1.5}
                />
                <span>同步数据</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleLogoutOrExit()}
              className="stationery-btn-outline inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-warning dark:text-dark-warning"
            >
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>
                {isOfflineLocalSession ? '退出离线模式' : '退出登录'}
              </span>
            </button>
          </div>
        </div>

        {/* Offline Warning Strip if backend went offline */}
        {!backendOnline && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-warning/45 bg-warning-container/60 dark:bg-dark-warning-container/50 px-4 py-2.5 text-xs text-warning dark:text-dark-warning">
            <div className="flex items-center gap-2">
              <ServerOff className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>
                当前未连接后端 API（本地预览模式），新录入题目将暂存在浏览器本地。运行{' '}
                <code className="font-mono font-bold">npm run server</code>{' '}
                可恢复 SQLite 云端同步。
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleRetryConnection()}
              className="rounded-md border border-warning/50 bg-surface dark:bg-dark-surface px-2.5 py-1 text-[11px] font-semibold text-warning dark:text-dark-warning hover:border-warning"
            >
              重新检测后端
            </button>
          </div>
        )}
      </section>

      {/* 4-Cell Ruled Overview Ledger */}
      <AdminOverviewStrip
        overview={overview}
        customQuestionsCount={customQuestions.length}
        currentAccount={currentAccount}
        backendOnline={backendOnline}
        isOfflineMode={isOfflineLocalSession}
        isSyncing={isSyncing}
        isLoadingOverview={isLoadingOverview}
      />

      {/* Loose-Leaf Binder Navigation Tabs */}
      <div className="space-y-5">
        <div
          role="tablist"
          aria-label="后台管理功能分页"
          className="flex items-end gap-2 border-b border-rule-divider dark:border-dark-rule-divider overflow-x-auto no-scrollbar px-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'questions'}
            onClick={() => setActiveTab('questions')}
            className={`relative flex shrink-0 items-center gap-2 rounded-t-md px-5 py-2.5 text-xs md:text-sm transition-colors ${
              activeTab === 'questions'
                ? '-mb-px border-x border-t border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface font-bold text-primary dark:text-dark-success'
                : 'border-x border-t border-transparent font-medium text-on-surface-variant dark:text-dark-on-surface-variant hover:text-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            {activeTab === 'questions' && (
              <span className="absolute inset-x-0 top-0 h-[2px] bg-primary" />
            )}
            <BookMarked className="h-4 w-4" strokeWidth={1.5} />
            <span>题库录入与管理</span>
            <span className="rounded-sm bg-surface-muted dark:bg-dark-surface-muted px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-on-surface-variant dark:text-dark-on-surface-variant">
              {customQuestions.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'settings'}
            onClick={() => setActiveTab('settings')}
            className={`relative flex shrink-0 items-center gap-2 rounded-t-md px-5 py-2.5 text-xs md:text-sm transition-colors ${
              activeTab === 'settings'
                ? '-mb-px border-x border-t border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface font-bold text-primary dark:text-dark-success'
                : 'border-x border-t border-transparent font-medium text-on-surface-variant dark:text-dark-on-surface-variant hover:text-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            {activeTab === 'settings' && (
              <span className="absolute inset-x-0 top-0 h-[2px] bg-primary" />
            )}
            <Target className="h-4 w-4" strokeWidth={1.5} />
            <span>孩子与每日目标设置</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'users'}
            onClick={() => setActiveTab('users')}
            className={`relative flex shrink-0 items-center gap-2 rounded-t-md px-5 py-2.5 text-xs md:text-sm transition-colors ${
              activeTab === 'users'
                ? '-mb-px border-x border-t border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface font-bold text-primary dark:text-dark-success'
                : 'border-x border-t border-transparent font-medium text-on-surface-variant dark:text-dark-on-surface-variant hover:text-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            {activeTab === 'users' && (
              <span className="absolute inset-x-0 top-0 h-[2px] bg-primary" />
            )}
            <Users className="h-4 w-4" strokeWidth={1.5} />
            <span>用户与权限管理</span>
            {!isAdminUser && (
              <span className="inline-flex items-center gap-0.5 rounded-sm border border-surface-border dark:border-dark-surface-border px-1.5 py-0.5 text-[10px] text-on-surface-variant dark:text-dark-on-surface-variant">
                <Lock className="h-2.5 w-2.5" strokeWidth={1.5} />
                <span>仅管理员</span>
              </span>
            )}
          </button>
        </div>

        {/* Tab Panels */}
        {activeTab === 'questions' && (
          <AdminQuestionsPanel
            questions={customQuestions}
            currentAccount={currentAccount}
            authToken={authToken}
            backendOnline={backendOnline}
            isOfflineMode={isOfflineLocalSession}
            isRefreshing={isRefreshingQuestions}
            onCreateQuestion={handleCreateQuestion}
            onUpdateQuestion={handleUpdateQuestion}
            onDeleteQuestion={handleDeleteQuestion}
            onRefreshQuestions={async () => {
              setIsRefreshingQuestions(true);
              await Promise.all([refreshCustomQuestions(), loadOverview()]);
              setIsRefreshingQuestions(false);
            }}
            onOpenImportModal={openImportModal}
          />
        )}

        {activeTab === 'settings' && (
          <AdminParentSettingsPanel
            settings={currentAccount.parentSettings}
            studentName={currentAccount.name}
            backendOnline={backendOnline}
            isAuthenticated={isAuthenticated}
            isOfflineMode={isOfflineLocalSession}
            onSaveSettings={updateParentSettings}
          />
        )}

        {activeTab === 'users' && (
          <AdminUsersPanel
            currentAccount={currentAccount}
            authToken={authToken}
            backendOnline={backendOnline}
            isOfflineMode={isOfflineLocalSession}
            onShowToast={showToast}
          />
        )}
      </div>
    </div>
  );
};

export default AdminPage;
