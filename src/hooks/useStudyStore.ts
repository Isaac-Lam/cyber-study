import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildUserAccountFromAuth,
  checkApiHealth,
  clearStoredAuthToken,
  createCustomQuestionsApi,
  deleteAccountApi,
  deleteCustomQuestionApi,
  exportUserDataApi,
  fetchCustomQuestionsApi,
  fetchMeApi,
  getStoredAuthToken,
  loginApi,
  logoutApi,
  registerApi,
  setApiUnauthorizedHandler,
  setParentPinApi,
  syncUserApi,
  updateCustomQuestionApi,
  updateProfileApi,
  verifyParentPinApi,
} from '../api/client';
import { getTodayKey } from '../data/mockData';
import {
  ensureGradePacksLoaded,
  generateQuizQuestionsAsync,
} from '../data/questionBank';
import type {
  GradeNumber,
  ParentSettings,
  PracticeMode,
  QuestionItem,
  QuizConfig,
  QuizSession,
  UserAccount,
  UserRole,
} from '../types/study';
import {
  applyAuthenticatedSession,
  clearAuthenticatedSession,
  type AuthSessionSetters,
} from './studyStore/authSession';
import {
  applyGradedQuizToAccount,
  createQuizSession,
  gradeQuizSession,
  pickQuizCount,
} from './studyStore/quizSession';
import {
  ACCOUNTS_KEY,
  ACTIVE_ACCOUNT_KEY,
  ACTIVE_QUIZ_KEY,
  CUSTOM_QUESTIONS_KEY,
  RECENT_QUESTIONS_KEY,
  loadActiveQuizDraft,
  loadInitialAccountsState,
  loadLocalCustomQuestions,
  loadRecentQuestionHistoryMap,
  type StoredAccountsState,
  type StoredQuizDraft,
  type StoredRecentQuestionHistoryMap,
} from './studyStore/storage';
import {
  dedupeQuestionsById,
  mergeQuestionHistory,
  toQuestionHistoryEntries,
  type QuestionHistoryEntry,
} from '../utils/questionSelection';
import { createEmptyWeeklyTrend } from '../utils/studyStats';

const EMPTY_QUESTION_HISTORY: readonly QuestionHistoryEntry[] = [];

export function useStudyStore() {
  const [state, setState] = useState<StoredAccountsState>(() =>
    loadInitialAccountsState()
  );
  const [cloudAccount, setCloudAccount] = useState<UserAccount | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(() =>
    getStoredAuthToken()
  );
  const [backendOnline, setBackendOnline] = useState<boolean>(false);
  const [authChecked, setAuthChecked] = useState<boolean>(false);
  const [pinUnlocked, setPinUnlocked] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  const [localCustomQuestions, setLocalCustomQuestions] = useState<
    readonly QuestionItem[]
  >(() => loadLocalCustomQuestions());
  const [backendCustomQuestions, setBackendCustomQuestions] = useState<
    readonly QuestionItem[]
  >([]);

  const [activeQuiz, setActiveQuiz] = useState<QuizSession | null>(() =>
    loadActiveQuizDraft(state.activeAccountId)
  );
  const [recentHistoryByAccount, setRecentHistoryByAccount] =
    useState<StoredRecentQuestionHistoryMap>(() => loadRecentQuestionHistoryMap());
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const submittedQuizIdRef = useRef<string | null>(null);
  const cloudAccountRef = useRef<UserAccount | null>(null);
  const authTokenRef = useRef<string | null>(authToken);
  const backendOnlineRef = useRef<boolean>(false);
  const authGenRef = useRef<number>(0);
  const toastTimerRef = useRef<number | null>(null);
  const pendingSyncRef = useRef<{ readonly account: UserAccount; readonly gen: number } | null>(null);
  const syncLoopActiveRef = useRef<boolean>(false);
  const activeQuizRef = useRef<QuizSession | null>(activeQuiz);
  const recentHistoryRef = useRef<StoredRecentQuestionHistoryMap>(recentHistoryByAccount);

  useEffect(() => {
    activeQuizRef.current = activeQuiz;
  }, [activeQuiz]);

  useEffect(() => {
    recentHistoryRef.current = recentHistoryByAccount;
  }, [recentHistoryByAccount]);

  useEffect(() => {
    authTokenRef.current = authToken;
  }, [authToken]);

  useEffect(() => {
    backendOnlineRef.current = backendOnline;
  }, [backendOnline]);

  useEffect(() => {
    cloudAccountRef.current = cloudAccount;
  }, [cloudAccount]);

  const customQuestions = useMemo(() => {
    const seenIds = new Set<string>();
    const merged: QuestionItem[] = [];
    for (const q of backendCustomQuestions) {
      if (!seenIds.has(q.id)) {
        seenIds.add(q.id);
        merged.push(q);
      }
    }
    for (const q of localCustomQuestions) {
      if (!seenIds.has(q.id)) {
        seenIds.add(q.id);
        merged.push(q);
      }
    }
    return merged;
  }, [backendCustomQuestions, localCustomQuestions]);

  const authSessionSetters = useMemo<AuthSessionSetters>(
    () => ({
      authTokenRef,
      authGenRef,
      pendingSyncRef,
      cloudAccountRef,
      backendOnlineRef,
      submittedQuizIdRef,
      setAuthToken,
      setCloudAccount,
      setBackendOnline,
      setPinUnlocked,
      setActiveQuiz,
    }),
    []
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(state.accounts));
      window.localStorage.setItem(ACTIVE_ACCOUNT_KEY, state.activeAccountId);
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [state]);

  const localCurrentAccount = useMemo(
    () =>
      state.accounts.find((a) => a.id === state.activeAccountId) ??
      state.accounts[0],
    [state]
  );

  const currentAccount = cloudAccount ?? localCurrentAccount;
  const currentAccountRef = useRef<UserAccount>(currentAccount);

  useEffect(() => {
    currentAccountRef.current = currentAccount;
  }, [currentAccount]);

  const recentQuestionHistory = useMemo(
    () => recentHistoryByAccount[currentAccount.id] ?? EMPTY_QUESTION_HISTORY,
    [recentHistoryByAccount, currentAccount.id]
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(
        RECENT_QUESTIONS_KEY,
        JSON.stringify(recentHistoryByAccount)
      );
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [recentHistoryByAccount]);

  const recordDrawnQuestions = useCallback(
    (questions: readonly QuestionItem[]) => {
      if (questions.length === 0) return;
      const accountId = currentAccountRef.current.id;
      const drawnEntries = toQuestionHistoryEntries(questions);
      const nextForAccount = mergeQuestionHistory(
        drawnEntries,
        recentHistoryRef.current[accountId] ?? EMPTY_QUESTION_HISTORY
      );
      const nextMap: StoredRecentQuestionHistoryMap = {
        ...recentHistoryRef.current,
        [accountId]: nextForAccount,
      };
      recentHistoryRef.current = nextMap;
      setRecentHistoryByAccount(nextMap);
    },
    []
  );

  useEffect(() => {
    try {
      if (activeQuiz && !activeQuiz.submitted) {
        const draft: StoredQuizDraft = {
          accountId: currentAccount.id,
          session: activeQuiz,
        };
        window.localStorage.setItem(ACTIVE_QUIZ_KEY, JSON.stringify(draft));
      } else {
        window.localStorage.removeItem(ACTIVE_QUIZ_KEY);
      }
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [activeQuiz, currentAccount.id]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        CUSTOM_QUESTIONS_KEY,
        JSON.stringify(localCustomQuestions)
      );
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [localCustomQuestions]);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastMessage(msg);
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const clearExpiredAuth = useCallback(() => {
    if (!authTokenRef.current && !cloudAccountRef.current) return;
    authGenRef.current += 1;
    pendingSyncRef.current = null;
    clearStoredAuthToken();
    authTokenRef.current = null;
    setAuthToken(null);
    cloudAccountRef.current = null;
    setCloudAccount(null);
    setPinUnlocked(false);
    showToast('云端登录凭证已失效，请重新登录');
  }, [showToast]);

  useEffect(() => {
    setApiUnauthorizedHandler(clearExpiredAuth);
    return () => setApiUnauthorizedHandler(null);
  }, [clearExpiredAuth]);

  useEffect(() => {
    void ensureGradePacksLoaded(currentAccount.grade);
  }, [currentAccount.grade]);

  const refreshCustomQuestions = useCallback(
    async (tokenOverride?: string | null) => {
      const tokenToUse =
        tokenOverride !== undefined ? tokenOverride : authTokenRef.current;
      const res = await fetchCustomQuestionsApi(tokenToUse);
      if (res.ok) {
        backendOnlineRef.current = true;
        setBackendOnline(true);
        setBackendCustomQuestions(res.data.questions);
        return { ok: true as const, count: res.data.questions.length };
      }
      if (res.offline) {
        backendOnlineRef.current = false;
        setBackendOnline(false);
      }
      return { ok: false as const, error: res.error };
    },
    []
  );

  // Probe backend health, custom questions, and current auth session in parallel on mount
  useEffect(() => {
    let cancelled = false;
    const bootstrapBackend = async () => {
      const storedToken = getStoredAuthToken();
      const [healthRes, customRes, meRes] = await Promise.all([
        checkApiHealth(),
        fetchCustomQuestionsApi(storedToken),
        storedToken ? fetchMeApi(storedToken) : Promise.resolve(null),
      ]);
      if (cancelled) return;

      const online = Boolean(
        (healthRes.ok && healthRes.data.ok) || customRes.ok || (meRes && meRes.ok)
      );
      backendOnlineRef.current = online;
      setBackendOnline(online);

      if (customRes.ok) {
        setBackendCustomQuestions(customRes.data.questions);
      }

      if (meRes) {
        if (meRes.ok) {
          cloudAccountRef.current = meRes.data.account;
          setCloudAccount(meRes.data.account);
          setActiveQuiz((curr) => curr ?? loadActiveQuizDraft(meRes.data.account.id));
        } else if (meRes.status === 401 || meRes.status === 403) {
          clearStoredAuthToken();
          authTokenRef.current = null;
          setAuthToken(null);
          cloudAccountRef.current = null;
          setCloudAccount(null);
        } else if (meRes.offline) {
          backendOnlineRef.current = false;
          setBackendOnline(false);
        }
      }
      setAuthChecked(true);
    };

    void bootstrapBackend();
    return () => {
      cancelled = true;
    };
  }, []);

  const syncCloudAccount = useCallback(
    async (accountToSync: UserAccount) => {
      const token = authTokenRef.current;
      if (!token) return;

      pendingSyncRef.current = { account: accountToSync, gen: authGenRef.current };
      if (syncLoopActiveRef.current) return;

      syncLoopActiveRef.current = true;
      setIsSyncing(true);
      try {
        while (pendingSyncRef.current) {
          const next = pendingSyncRef.current;
          pendingSyncRef.current = null;
          const activeToken = authTokenRef.current;
          if (!activeToken || next.gen !== authGenRef.current) {
            continue;
          }

          const res = await syncUserApi(next.account, activeToken);
          if (next.gen !== authGenRef.current) {
            continue;
          }

          if (res.ok) {
            backendOnlineRef.current = true;
            setBackendOnline(true);
            if (res.data?.user && res.data?.state) {
              const synced = buildUserAccountFromAuth(res.data.user, res.data.state);
              cloudAccountRef.current = synced;
              setCloudAccount(synced);
            } else if (typeof res.data?.revision === 'number') {
              const withRev = {
                ...next.account,
                revision: res.data.revision,
              };
              cloudAccountRef.current = withRev;
              setCloudAccount(withRev);
            }
          } else if (res.offline) {
            backendOnlineRef.current = false;
            setBackendOnline(false);
          } else if (res.status === 401 || res.status === 403) {
            pendingSyncRef.current = null;
            break;
          }
        }
      } finally {
        syncLoopActiveRef.current = false;
        setIsSyncing(false);
      }
    },
    []
  );

  const updateCurrentAccount = useCallback(
    (updater: (account: UserAccount) => UserAccount) => {
      const activeCloud = cloudAccountRef.current;
      if (activeCloud) {
        const nextCloud = updater(activeCloud);
        cloudAccountRef.current = nextCloud;
        setCloudAccount(nextCloud);
        void syncCloudAccount(nextCloud);
        return;
      }

      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((acc) =>
          acc.id === prev.activeAccountId ? updater(acc) : acc
        ),
      }));
    },
    [syncCloudAccount]
  );

  const loginWithPassword = useCallback(
    async (username: string, password: string) => {
      const res = await loginApi(username, password);
      if (!res.ok) {
        if (res.offline) {
          backendOnlineRef.current = false;
          setBackendOnline(false);
        }
        showToast(res.error);
        return { ok: false as const, error: res.error };
      }

      const { token, account } = res.data;
      applyAuthenticatedSession(authSessionSetters, {
        token,
        account,
        loadQuizDraft: true,
      });

      void refreshCustomQuestions(token);
      showToast(`欢迎回来，${account.name}（已连接云端数据同步）`);
      return { ok: true as const, user: account };
    },
    [authSessionSetters, refreshCustomQuestions, showToast]
  );

  const registerWithPassword = useCallback(
    async (input: {
      readonly username: string;
      readonly password: string;
      readonly childName: string;
      readonly grade: GradeNumber;
      readonly avatarEmoji?: string;
      readonly privacyAccepted: boolean;
    }) => {
      const res = await registerApi(input);
      if (!res.ok) {
        if (res.offline) {
          backendOnlineRef.current = false;
          setBackendOnline(false);
        }
        showToast(res.error);
        return { ok: false as const, error: res.error };
      }

      const { token, account } = res.data;
      applyAuthenticatedSession(authSessionSetters, {
        token,
        account,
        loadQuizDraft: false,
      });

      void refreshCustomQuestions(token);
      showToast(`注册成功！欢迎 ${account.name} 加入 Cyber智学`);
      return { ok: true as const, user: account };
    },
    [authSessionSetters, refreshCustomQuestions, showToast]
  );

  const updateChildProfile = useCallback(
    async (childName: string, grade: GradeNumber) => {
      const token = authTokenRef.current;
      const trimmed = childName.trim();
      if (!trimmed) {
        const error = '请输入孩子姓名';
        showToast(error);
        return { ok: false as const, error };
      }
      if (!token) {
        const error = '请先登录家庭账号';
        showToast(error);
        return { ok: false as const, error };
      }
      const res = await updateProfileApi({ childName: trimmed, grade }, token);
      if (!res.ok) {
        if (res.offline) {
          backendOnlineRef.current = false;
          setBackendOnline(false);
        }
        showToast(res.error);
        return { ok: false as const, error: res.error };
      }
      updateCurrentAccount((acc) => ({
        ...acc,
        name: trimmed,
        grade,
        avatarEmoji: trimmed.slice(0, 1) || acc.avatarEmoji,
      }));
      showToast(`已更新孩子信息：${trimmed}（${grade}年级）`);
      return { ok: true as const };
    },
    [showToast, updateCurrentAccount]
  );

  const unlockPin = useCallback(() => {
    setPinUnlocked(true);
  }, []);

  const verifyAndUnlockPin = useCallback(
    async (pin: string) => {
      const token = authTokenRef.current;
      if (!token || !backendOnlineRef.current) {
        const error = '验证家长 PIN 需要联网，请确认后端在线后再试';
        showToast(error);
        return { ok: false as const, error };
      }
      const res = await verifyParentPinApi(pin, token);
      if (!res.ok) {
        showToast(res.error);
        return { ok: false as const, error: res.error };
      }
      setPinUnlocked(true);
      return { ok: true as const };
    },
    [showToast]
  );

  const logoutAccount = useCallback(async () => {
    const existingToken = authTokenRef.current;
    if (existingToken) {
      void logoutApi(existingToken);
    }
    clearAuthenticatedSession(authSessionSetters);
    void refreshCustomQuestions(null);
    showToast('已退出登录');
  }, [authSessionSetters, refreshCustomQuestions, showToast]);

  const createBackendCustomQuestion = useCallback(
    async (item: QuestionItem, isPublic = true) => {
      const token = authTokenRef.current;
      if (!token) {
        const error = '请先登录家长或管理员账号后再提交云端题目';
        showToast(error);
        return { ok: false as const, error };
      }
      const res = await createCustomQuestionsApi([item], isPublic, token);
      if (!res.ok) {
        if (res.offline) {
          backendOnlineRef.current = false;
          setBackendOnline(false);
        }
        showToast(res.error);
        return { ok: false as const, error: res.error };
      }

      backendOnlineRef.current = true;
      setBackendOnline(true);
      const created = res.data.items;
      if (created.length > 0) {
        setBackendCustomQuestions((prev) => {
          const createdIds = new Set(created.map((q) => q.id));
          return [...created, ...prev.filter((q) => !createdIds.has(q.id))];
        });
      }
      showToast('已成功保存题目到云端 SQLite 题库！');
      return { ok: true as const, item: created[0] ?? item };
    },
    [showToast]
  );

  const updateBackendCustomQuestion = useCallback(
    async (id: string, item: QuestionItem, isPublic?: boolean) => {
      const token = authTokenRef.current;
      if (!token) {
        const error = '请先登录家长或管理员账号后再修改云端题目';
        showToast(error);
        return { ok: false as const, error };
      }
      const res = await updateCustomQuestionApi(id, item, isPublic, token);
      if (!res.ok) {
        if (res.offline) {
          backendOnlineRef.current = false;
          setBackendOnline(false);
        }
        showToast(res.error);
        return { ok: false as const, error: res.error };
      }

      backendOnlineRef.current = true;
      setBackendOnline(true);
      setBackendCustomQuestions((prev) =>
        prev.map((q) => (q.id === id ? res.data.item : q))
      );
      showToast('云端题目已更新并同步！');
      return { ok: true as const, item: res.data.item };
    },
    [showToast]
  );

  const importCustomQuestions = useCallback(
    async (items: readonly QuestionItem[], isPublic = true) => {
      if (items.length === 0) return;

      const token = authTokenRef.current;
      const activeRole = cloudAccountRef.current?.role;
      const canSyncToCloud =
        backendOnlineRef.current &&
        Boolean(token) &&
        (activeRole === 'parent' || activeRole === 'admin');

      if (canSyncToCloud && token) {
        const res = await createCustomQuestionsApi(items, isPublic, token);
        if (res.ok) {
          backendOnlineRef.current = true;
          setBackendOnline(true);
          const created = res.data.items;
          setBackendCustomQuestions((prev) => {
            const createdIds = new Set(created.map((q) => q.id));
            return [...created, ...prev.filter((q) => !createdIds.has(q.id))];
          });
          showToast(
            `已同步导入 ${created.length || items.length} 道题目到云端题库！`
          );
          return;
        }
        if (!res.offline) {
          showToast(`云端导入失败：${res.error}`);
          return;
        }
        backendOnlineRef.current = false;
        setBackendOnline(false);
      }

      setLocalCustomQuestions((prev) => [...items, ...prev]);
      if (!backendOnlineRef.current) {
        showToast(
          `当前未连接后端服务，已导入 ${items.length} 道题目到本地题库！`
        );
      } else if (!token) {
        showToast(
          `未登录云端账号，已将 ${items.length} 道题目暂存至本地题库！`
        );
      } else {
        showToast(
          `学生账号暂不开放写入全站题库，已保存 ${items.length} 道题目到本地！`
        );
      }
    },
    [showToast]
  );

  const deleteCustomQuestion = useCallback(
    async (questionId: string) => {
      const isBackendQuestion = backendCustomQuestions.some(
        (q) => q.id === questionId
      );
      if (isBackendQuestion) {
        if (!backendOnlineRef.current) {
          showToast('当前处于离线模式，暂无法删除云端题库题目');
          return;
        }
        const token = authTokenRef.current;
        if (!token) {
          showToast('请先登录家长或管理员账号后再删除云端题目');
          return;
        }
        const res = await deleteCustomQuestionApi(questionId, token);
        if (!res.ok) {
          if (res.offline) {
            backendOnlineRef.current = false;
            setBackendOnline(false);
            showToast('当前处于离线模式，暂无法删除云端题库题目');
          } else {
            showToast(res.error);
          }
          return;
        }
        setBackendCustomQuestions((prev) =>
          prev.filter((q) => q.id !== questionId)
        );
        showToast('已从云端题库删除该题目');
        return;
      }

      setLocalCustomQuestions((prev) => prev.filter((q) => q.id !== questionId));
      showToast('已删除该自定义题目');
    },
    [backendCustomQuestions, showToast]
  );

  const clearCustomQuestions = useCallback(() => {
    setLocalCustomQuestions([]);
    if (backendCustomQuestions.length > 0) {
      showToast('已清空本地暂存题目（云端题库需在后台管理逐条删除）');
    } else {
      showToast('已清空全部自定义导入题目');
    }
  }, [backendCustomQuestions.length, showToast]);

  const switchAccount = useCallback(
    (accountId: string) => {
      authGenRef.current += 1;
      pendingSyncRef.current = null;
      if (cloudAccountRef.current) {
        const existingToken = authTokenRef.current;
        if (existingToken) {
          void logoutApi(existingToken);
        }
        clearStoredAuthToken();
        authTokenRef.current = null;
        setAuthToken(null);
        cloudAccountRef.current = null;
        setCloudAccount(null);
        void refreshCustomQuestions(null);
      }

      setState((prev) => {
        if (!prev.accounts.some((a) => a.id === accountId)) return prev;
        return { ...prev, activeAccountId: accountId };
      });
      submittedQuizIdRef.current = null;
      setActiveQuiz(null);
      showToast('已切换本地体验账号，数据已独立加载');
    },
    [refreshCustomQuestions, showToast]
  );

  const registerAccount = useCallback(
    (input: {
      readonly name: string;
      readonly grade: GradeNumber;
      readonly role: UserRole;
      readonly avatarEmoji: string;
    }) => {
      authGenRef.current += 1;
      pendingSyncRef.current = null;
      if (cloudAccountRef.current) {
        clearStoredAuthToken();
        authTokenRef.current = null;
        setAuthToken(null);
        cloudAccountRef.current = null;
        setCloudAccount(null);
      }

      const today = getTodayKey();
      const newAcc: UserAccount = {
        id: `acc-${Date.now()}`,
        name: input.name.trim() || '新同学',
        grade: input.grade,
        avatarEmoji: input.avatarEmoji,
        role: input.role,
        streakDays: 0,
        todayAnsweredCount: 0,
        lastPracticeDate: today,
        parentSettings: {
          pinEnabled: false,
          pinSet: false,
          lockGrade: false,
          defaultGrade: input.grade,
          lockDifficulty: false,
          defaultDifficulty: 'standard',
          dailyGoalCount: 20,
        },
        records: [],
        mistakes: [],
        weeklyTrend: createEmptyWeeklyTrend(today),
      };

      setState((prev) => ({
        accounts: [newAcc, ...prev.accounts],
        activeAccountId: newAcc.id,
      }));
      submittedQuizIdRef.current = null;
      setActiveQuiz(null);
      showToast(`欢迎 ${newAcc.name} 加入 Cyber智学！`);
    },
    [showToast]
  );

  const setUserRole = useCallback(
    (role: UserRole) => {
      if (cloudAccountRef.current) {
        showToast('云端登录账号身份由服务器权限管理，如需切换请重新登录对应账号');
        return;
      }
      updateCurrentAccount((acc) => ({ ...acc, role }));
    },
    [showToast, updateCurrentAccount]
  );

  const updateParentSettings = useCallback(
    async (
      nextSettings: ParentSettings,
      options?: { readonly newPin?: string; readonly currentPin?: string }
    ) => {
      const token = authTokenRef.current;
      let mergedSettings: ParentSettings = {
        ...nextSettings,
        pin: undefined,
      };

      if (token && backendOnlineRef.current) {
        const prev = cloudAccountRef.current?.parentSettings;
        const pinEnabledChanged =
          Boolean(prev?.pinEnabled) !== Boolean(nextSettings.pinEnabled);
        const needsPinCall = Boolean(options?.newPin) || pinEnabledChanged;
        if (needsPinCall) {
          const pinRes = await setParentPinApi(
            {
              newPin: options?.newPin,
              currentPin: options?.currentPin,
              pinEnabled: nextSettings.pinEnabled,
            },
            token
          );
          if (!pinRes.ok) {
            showToast(pinRes.error);
            return { ok: false as const, error: pinRes.error };
          }
          if (pinRes.data.parentSettings) {
            mergedSettings = {
              ...mergedSettings,
              ...pinRes.data.parentSettings,
            };
          } else {
            mergedSettings = {
              ...mergedSettings,
              pinSet: Boolean(options?.newPin) || mergedSettings.pinSet,
            };
          }
        }
      } else if (options?.newPin) {
        showToast('离线模式下无法安全设置云端 PIN，请联网后再试');
        return { ok: false as const, error: 'offline-pin' };
      }

      updateCurrentAccount((acc) => ({
        ...acc,
        grade: mergedSettings.lockGrade ? mergedSettings.defaultGrade : acc.grade,
        parentSettings: mergedSettings,
      }));
      showToast('家长控制规则已保存生效');
      return { ok: true as const };
    },
    [updateCurrentAccount, showToast]
  );

  const exportAccountData = useCallback(async () => {
    const token = authTokenRef.current;
    if (!token) {
      showToast('请先登录后再导出数据');
      return { ok: false as const, error: 'not-logged-in' };
    }
    const res = await exportUserDataApi(token);
    if (!res.ok) {
      showToast(res.error);
      return { ok: false as const, error: res.error };
    }
    try {
      const blob = new Blob([JSON.stringify(res.data.payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `gz-study-export-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('学习数据已导出到本地文件');
      return { ok: true as const };
    } catch {
      showToast('导出文件失败');
      return { ok: false as const, error: 'download-failed' };
    }
  }, [showToast]);

  const deleteOwnAccount = useCallback(
    async (password: string) => {
      const token = authTokenRef.current;
      if (!token) {
        const error = '请先登录';
        showToast(error);
        return { ok: false as const, error };
      }
      const res = await deleteAccountApi(password, token);
      if (!res.ok) {
        showToast(res.error);
        return { ok: false as const, error: res.error };
      }
      await logoutAccount();
      showToast('账号已注销，相关学习数据已删除');
      return { ok: true as const };
    },
    [logoutAccount, showToast]
  );

  const startSyncQuiz = useCallback(
    async (config: QuizConfig): Promise<QuizSession | null> => {
      const practiceMode: PracticeMode = config.practiceMode ?? 'instant';
      const normalizedConfig: QuizConfig = { ...config, practiceMode };
      const account = currentAccountRef.current;
      const recentHistory =
        recentHistoryRef.current[account.id] ?? EMPTY_QUESTION_HISTORY;
      const questions = await generateQuizQuestionsAsync(
        normalizedConfig,
        customQuestions,
        {
          recentHistory,
          records: account.records,
          activeQuestions: activeQuizRef.current?.questions,
        }
      );
      if (questions.length === 0) {
        showToast('当前所选章节暂无可用题目，请重新选择章节或导入自定义题目');
        return null;
      }
      recordDrawnQuestions(questions);
      const session = createQuizSession({
        id: `quiz-${Date.now()}`,
        config: normalizedConfig,
        questions,
        practiceMode,
      });
      submittedQuizIdRef.current = null;
      activeQuizRef.current = session;
      setActiveQuiz(session);
      return session;
    },
    [customQuestions, recordDrawnQuestions, showToast]
  );

  const startMistakeRetryQuiz = useCallback(
    (questions: readonly QuestionItem[], practiceMode: PracticeMode = 'instant') => {
      const deduped = dedupeQuestionsById(questions);
      if (deduped.length === 0) return null;
      const first = deduped[0];
      recordDrawnQuestions(deduped);
      const session = createQuizSession({
        id: `retry-${Date.now()}`,
        config: {
          grade: first.grade,
          semester: first.semester,
          subject: first.subject,
          unitIds: Array.from(new Set(deduped.map((q) => q.unitId))),
          difficulty: first.difficulty,
          count: pickQuizCount(deduped.length),
          mode: 'mistake-retry',
          practiceMode,
        },
        questions: deduped,
        practiceMode,
      });
      submittedQuizIdRef.current = null;
      activeQuizRef.current = session;
      setActiveQuiz(session);
      return session;
    },
    [recordDrawnQuestions]
  );

  const startCustomQuiz = useCallback(
    (questions: readonly QuestionItem[], practiceMode: PracticeMode = 'instant') => {
      const deduped = dedupeQuestionsById(questions);
      if (deduped.length === 0) return null;
      const first = deduped[0];
      recordDrawnQuestions(deduped);
      const session = createQuizSession({
        id: `custom-quiz-${Date.now()}`,
        config: {
          grade: first.grade,
          semester: first.semester,
          subject: first.subject,
          unitIds: Array.from(new Set(deduped.map((q) => q.unitId))),
          difficulty: first.difficulty,
          count: pickQuizCount(deduped.length),
          mode: 'custom',
          practiceMode,
        },
        questions: deduped,
        practiceMode,
      });
      submittedQuizIdRef.current = null;
      activeQuizRef.current = session;
      setActiveQuiz(session);
      return session;
    },
    [recordDrawnQuestions]
  );

  const startDailyChallengeQuiz = useCallback(
    (
      questions: readonly QuestionItem[],
      grade: GradeNumber,
      practiceMode: PracticeMode = 'instant'
    ) => {
      const deduped = dedupeQuestionsById(questions);
      if (deduped.length === 0) return null;
      const first = deduped[0];
      recordDrawnQuestions(deduped);
      const session = createQuizSession({
        id: `daily-quiz-${Date.now()}`,
        config: {
          grade,
          semester: first.semester,
          subject: first.subject,
          unitIds: Array.from(new Set(deduped.map((q) => q.unitId))),
          difficulty: first.difficulty,
          count: pickQuizCount(deduped.length),
          mode: 'custom',
          practiceMode,
          isDailyChallenge: true,
        },
        questions: deduped,
        practiceMode,
      });
      submittedQuizIdRef.current = null;
      activeQuizRef.current = session;
      setActiveQuiz(session);
      return session;
    },
    [recordDrawnQuestions]
  );

  const setQuizAnswer = useCallback((questionId: string, answer: string) => {
    setActiveQuiz((prev) => {
      if (!prev || prev.submitted) return prev;
      const mode: PracticeMode =
        prev.practiceMode ?? prev.config.practiceMode ?? 'instant';
      if (mode === 'instant' && prev.checkedIds?.includes(questionId)) {
        return prev;
      }
      return {
        ...prev,
        answers: { ...prev.answers, [questionId]: answer },
      };
    });
  }, []);

  const setQuizIndex = useCallback((index: number) => {
    setActiveQuiz((prev) => {
      if (!prev) return prev;
      const bounded = Math.max(0, Math.min(prev.questions.length - 1, index));
      return { ...prev, currentIndex: bounded };
    });
  }, []);

  const setQuizPracticeMode = useCallback((mode: PracticeMode) => {
    setActiveQuiz((prev) => {
      if (!prev || prev.submitted) return prev;
      return {
        ...prev,
        practiceMode: mode,
        config: { ...prev.config, practiceMode: mode },
      };
    });
  }, []);

  const toggleQuizFlag = useCallback((questionId: string) => {
    setActiveQuiz((prev) => {
      if (!prev) return prev;
      const current = prev.flaggedIds ?? [];
      const exists = current.includes(questionId);
      const next = exists
        ? current.filter((id) => id !== questionId)
        : [...current, questionId];
      return { ...prev, flaggedIds: next };
    });
  }, []);

  const markQuizQuestionChecked = useCallback((questionId: string) => {
    setActiveQuiz((prev) => {
      if (!prev || prev.submitted) return prev;
      const current = prev.checkedIds ?? [];
      if (current.includes(questionId)) return prev;
      return { ...prev, checkedIds: [...current, questionId] };
    });
  }, []);

  const discardActiveQuiz = useCallback(() => {
    submittedQuizIdRef.current = null;
    setActiveQuiz(null);
    try {
      window.localStorage.removeItem(ACTIVE_QUIZ_KEY);
    } catch {
      // Ignore storage errors
    }
    showToast('已放弃未完成的答卷草稿');
  }, [showToast]);

  const setQuizElapsedSeconds = useCallback((elapsedSeconds: number) => {
    const safeSeconds = Math.max(0, Math.floor(elapsedSeconds));
    setActiveQuiz((prev) => {
      if (!prev || prev.submitted || prev.elapsedSeconds === safeSeconds) return prev;
      return { ...prev, elapsedSeconds: safeSeconds };
    });
  }, []);

  const submitActiveQuiz = useCallback(
    (elapsedSecondsOverride?: number) => {
      const quiz = activeQuizRef.current;
      if (!quiz || quiz.submitted) return;
      if (submittedQuizIdRef.current === quiz.id) return;
      submittedQuizIdRef.current = quiz.id;

      const graded = gradeQuizSession(quiz, elapsedSecondsOverride);
      const { correctCount, totalCount, score, finalElapsedSeconds } = graded;

      setActiveQuiz((prev) =>
        prev
          ? {
              ...prev,
              elapsedSeconds: finalElapsedSeconds,
              submitted: true,
              submittedAt: Date.now(),
              score,
              correctCount,
            }
          : null
      );

      updateCurrentAccount((acc) => applyGradedQuizToAccount(acc, quiz, graded));

      const wrongCount = totalCount - correctCount;
      if (wrongCount > 0) {
        showToast(`批改完成！本次 ${score} 分，${wrongCount} 道错题已自动收进错题本`);
      } else {
        showToast(`太棒啦！全对满分 ${score} 分！`);
      }
    },
    [updateCurrentAccount, showToast]
  );

  const markMistakeMastered = useCallback(
    (questionId: string) => {
      updateCurrentAccount((acc) => ({
        ...acc,
        mistakes: acc.mistakes.filter((m) => m.questionId !== questionId),
      }));
      showToast('已标记为“我已掌握”，移出错题本！继续加油');
    },
    [updateCurrentAccount, showToast]
  );

  return {
    accounts: state.accounts,
    currentAccount,
    customQuestions,
    recentQuestionHistory,
    activeQuiz,
    toastMessage,
    authToken,
    authChecked,
    pinUnlocked,
    backendOnline,
    isSyncing,
    showToast,
    loginWithPassword,
    registerWithPassword,
    updateChildProfile,
    unlockPin,
    verifyAndUnlockPin,
    exportAccountData,
    deleteOwnAccount,
    logoutAccount,
    refreshCustomQuestions,
    createBackendCustomQuestion,
    updateBackendCustomQuestion,
    importCustomQuestions,
    deleteCustomQuestion,
    clearCustomQuestions,
    switchAccount,
    registerAccount,
    setUserRole,
    updateParentSettings,
    startSyncQuiz,
    startMistakeRetryQuiz,
    startCustomQuiz,
    startDailyChallengeQuiz,
    setQuizAnswer,
    setQuizIndex,
    setQuizPracticeMode,
    toggleQuizFlag,
    markQuizQuestionChecked,
    discardActiveQuiz,
    setQuizElapsedSeconds,
    submitActiveQuiz,
    markMistakeMastered,
  } as const;
}
