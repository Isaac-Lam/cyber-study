import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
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
  setStoredAuthToken,
  syncUserApi,
  updateCustomQuestionApi,
  updateProfileApi,
  verifyParentPinApi,
} from '../api/client';
import {
  ALL_SUBJECT_IDS,
  getSubjectEditionForGrade,
  getUnitById,
  getVolumeLabel,
} from '../data/curriculumData';
import { getTodayKey, INITIAL_DEMO_ACCOUNTS } from '../data/mockData';
import {
  checkQuestionAnswer,
  ensureGradePacksLoaded,
  generateQuizQuestionsAsync,
} from '../data/questionBank';
import type {
  DailyAccuracyPoint,
  ExamRecord,
  GradeNumber,
  MistakeEntry,
  ParentSettings,
  PracticeMode,
  QuestionItem,
  QuizConfig,
  QuizSession,
  UserAccount,
  UserRole,
} from '../types/study';

const ACCOUNTS_KEY = 'gz_study_accounts_v3';
const ACTIVE_ACCOUNT_KEY = 'gz_study_active_account_v3';
const CUSTOM_QUESTIONS_KEY = 'gz_study_custom_questions_v2';
const ACTIVE_QUIZ_KEY = 'gz_study_active_quiz_v1';

interface StoredAccountsState {
  readonly accounts: readonly UserAccount[];
  readonly activeAccountId: string;
}

interface StoredQuizDraft {
  readonly accountId: string;
  readonly session: QuizSession;
}

function loadActiveQuizDraft(accountId: string): QuizSession | null {
  try {
    const raw = window.localStorage.getItem(ACTIVE_QUIZ_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredQuizDraft;
    if (
      !parsed ||
      parsed.accountId !== accountId ||
      !parsed.session ||
      !Array.isArray(parsed.session.questions) ||
      parsed.session.questions.length === 0 ||
      parsed.session.submitted
    ) {
      return null;
    }
    const mode: PracticeMode =
      parsed.session.practiceMode ??
      parsed.session.config?.practiceMode ??
      'instant';
    return {
      ...parsed.session,
      practiceMode: mode,
      config: {
        ...parsed.session.config,
        practiceMode: mode,
      },
      flaggedIds: Array.isArray(parsed.session.flaggedIds)
        ? parsed.session.flaggedIds
        : [],
      checkedIds: Array.isArray(parsed.session.checkedIds)
        ? parsed.session.checkedIds
        : [],
      currentIndex: Math.max(
        0,
        Math.min(
          parsed.session.questions.length - 1,
          typeof parsed.session.currentIndex === 'number'
            ? parsed.session.currentIndex
            : 0
        )
      ),
    };
  } catch {
    return null;
  }
}

function loadInitialAccountsState(): StoredAccountsState {
  try {
    const rawAccounts = window.localStorage.getItem(ACCOUNTS_KEY);
    const rawActiveId = window.localStorage.getItem(ACTIVE_ACCOUNT_KEY);
    if (rawAccounts) {
      const parsed = JSON.parse(rawAccounts) as UserAccount[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        const activeId =
          rawActiveId && parsed.some((a) => a.id === rawActiveId)
            ? rawActiveId
            : parsed[0].id;
        return { accounts: parsed, activeAccountId: activeId };
      }
    }
  } catch {
    // Fall back to seeded demo accounts
  }
  return {
    accounts: INITIAL_DEMO_ACCOUNTS,
    activeAccountId: INITIAL_DEMO_ACCOUNTS[0].id,
  };
}

function loadLocalCustomQuestions(): readonly QuestionItem[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_QUESTIONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as QuestionItem[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore parse errors
  }
  return [];
}

const WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const;

function parseDateKeyUtcMs(key: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function formatDateLabels(utcMs: number): { readonly dateLabel: string; readonly dayLabel: string } {
  const d = new Date(utcMs);
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return {
    dateLabel: `${mm}-${dd}`,
    dayLabel: WEEKDAY_LABELS[d.getUTCDay()],
  };
}

function rotateWeeklyTrend(
  trend: readonly DailyAccuracyPoint[],
  lastPracticeDate: string,
  todayKey: string
): readonly DailyAccuracyPoint[] {
  if (lastPracticeDate === todayKey || trend.length === 0) return trend;
  const todayMs = parseDateKeyUtcMs(todayKey);
  const lastMs = parseDateKeyUtcMs(lastPracticeDate);
  if (todayMs === null || lastMs === null || todayMs <= lastMs) return trend;

  const diffDays = Math.min(7, Math.max(1, Math.round((todayMs - lastMs) / 86400000)));
  const kept = trend.slice(diffDays);
  const appended: DailyAccuracyPoint[] = [];
  for (let i = diffDays - 1; i >= 0; i--) {
    const slotMs = todayMs - i * 86400000;
    const labels = formatDateLabels(slotMs);
    appended.push({
      dateLabel: labels.dateLabel,
      dayLabel: labels.dayLabel,
      chinese: 0,
      math: 0,
      english: 0,
      overall: 0,
      count: 0,
    });
  }
  return [...kept, ...appended];
}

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

  useEffect(() => {
    activeQuizRef.current = activeQuiz;
  }, [activeQuiz]);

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
      authGenRef.current += 1;
      pendingSyncRef.current = null;
      setStoredAuthToken(token);
      authTokenRef.current = token;
      setAuthToken(token);
      backendOnlineRef.current = true;
      setBackendOnline(true);
      cloudAccountRef.current = account;
      setCloudAccount(account);
      setPinUnlocked(false);
      submittedQuizIdRef.current = null;
      setActiveQuiz(loadActiveQuizDraft(account.id));

      void refreshCustomQuestions(token);
      showToast(`欢迎回来，${account.name}（已连接云端数据同步）`);
      return { ok: true as const, user: account };
    },
    [refreshCustomQuestions, showToast]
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
      authGenRef.current += 1;
      pendingSyncRef.current = null;
      setStoredAuthToken(token);
      authTokenRef.current = token;
      setAuthToken(token);
      backendOnlineRef.current = true;
      setBackendOnline(true);
      cloudAccountRef.current = account;
      setCloudAccount(account);
      setPinUnlocked(false);
      submittedQuizIdRef.current = null;
      setActiveQuiz(null);

      void refreshCustomQuestions(token);
      showToast(`注册成功！欢迎 ${account.name} 加入 Cyber智学`);
      return { ok: true as const, user: account };
    },
    [refreshCustomQuestions, showToast]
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
    authGenRef.current += 1;
    pendingSyncRef.current = null;
    const existingToken = authTokenRef.current;
    if (existingToken) {
      void logoutApi(existingToken);
    }
    clearStoredAuthToken();
    authTokenRef.current = null;
    setAuthToken(null);
    cloudAccountRef.current = null;
    setCloudAccount(null);
    setPinUnlocked(false);
    submittedQuizIdRef.current = null;
    setActiveQuiz(null);
    void refreshCustomQuestions(null);
    showToast('已退出登录');
  }, [refreshCustomQuestions, showToast]);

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
        streakDays: 1,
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
        weeklyTrend: [
          { dateLabel: 'Day 1', dayLabel: '周一', chinese: 0, math: 0, english: 0, overall: 0, count: 0 },
          { dateLabel: 'Day 2', dayLabel: '周二', chinese: 0, math: 0, english: 0, overall: 0, count: 0 },
          { dateLabel: 'Day 3', dayLabel: '周三', chinese: 0, math: 0, english: 0, overall: 0, count: 0 },
          { dateLabel: 'Day 4', dayLabel: '周四', chinese: 0, math: 0, english: 0, overall: 0, count: 0 },
          { dateLabel: 'Day 5', dayLabel: '周五', chinese: 0, math: 0, english: 0, overall: 0, count: 0 },
          { dateLabel: 'Day 6', dayLabel: '周六', chinese: 0, math: 0, english: 0, overall: 0, count: 0 },
          { dateLabel: 'Day 7', dayLabel: '周日', chinese: 0, math: 0, english: 0, overall: 0, count: 0 },
        ],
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
      const questions = await generateQuizQuestionsAsync(normalizedConfig, customQuestions);
      if (questions.length === 0) {
        showToast('当前所选章节暂无可用题目，请重新选择章节或导入自定义题目');
        return null;
      }
      const session: QuizSession = {
        id: `quiz-${Date.now()}`,
        config: normalizedConfig,
        questions,
        answers: {},
        currentIndex: 0,
        startedAt: Date.now(),
        elapsedSeconds: 0,
        submitted: false,
        practiceMode,
        flaggedIds: [],
        checkedIds: [],
      };
      submittedQuizIdRef.current = null;
      activeQuizRef.current = session;
      setActiveQuiz(session);
      return session;
    },
    [customQuestions, showToast]
  );

  const startMistakeRetryQuiz = useCallback(
    (questions: readonly QuestionItem[], practiceMode: PracticeMode = 'instant') => {
      if (questions.length === 0) return null;
      const first = questions[0];
      const session: QuizSession = {
        id: `retry-${Date.now()}`,
        config: {
          grade: first.grade,
          semester: first.semester,
          subject: first.subject,
          unitIds: Array.from(new Set(questions.map((q) => q.unitId))),
          difficulty: first.difficulty,
          count: (questions.length <= 5 ? 5 : questions.length <= 10 ? 10 : 20) as 5 | 10 | 20,
          mode: 'mistake-retry',
          practiceMode,
        },
        questions,
        answers: {},
        currentIndex: 0,
        startedAt: Date.now(),
        elapsedSeconds: 0,
        submitted: false,
        practiceMode,
        flaggedIds: [],
        checkedIds: [],
      };
      submittedQuizIdRef.current = null;
      setActiveQuiz(session);
      return session;
    },
    []
  );

  const startCustomQuiz = useCallback(
    (questions: readonly QuestionItem[], practiceMode: PracticeMode = 'instant') => {
      if (questions.length === 0) return null;
      const first = questions[0];
      const countVal = (
        questions.length <= 5 ? 5 : questions.length <= 10 ? 10 : 20
      ) as 5 | 10 | 20;
      const session: QuizSession = {
        id: `custom-quiz-${Date.now()}`,
        config: {
          grade: first.grade,
          semester: first.semester,
          subject: first.subject,
          unitIds: Array.from(new Set(questions.map((q) => q.unitId))),
          difficulty: first.difficulty,
          count: countVal,
          mode: 'custom',
          practiceMode,
        },
        questions,
        answers: {},
        currentIndex: 0,
        startedAt: Date.now(),
        elapsedSeconds: 0,
        submitted: false,
        practiceMode,
        flaggedIds: [],
        checkedIds: [],
      };
      submittedQuizIdRef.current = null;
      setActiveQuiz(session);
      return session;
    },
    []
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

      const finalElapsedSeconds = Math.max(
        1,
        Math.floor(elapsedSecondsOverride ?? quiz.elapsedSeconds)
      );

      const gradedItems = quiz.questions.map((q) => {
        const userAnswer = quiz.answers[q.id] ?? '';
        const isCorrect = checkQuestionAnswer(q, userAnswer);
        return { question: q, userAnswer, isCorrect };
      });

      const correctCount = gradedItems.filter((item) => item.isCorrect).length;
      const totalCount = gradedItems.length;
      const score = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
      const nowIso = new Date().toISOString();

      const unitTitles = Array.from(
        new Set(
          quiz.config.unitIds
            .map((id) => getUnitById(id)?.title)
            .filter((t): t is string => Boolean(t))
        )
      );

      const newRecord: ExamRecord = {
        id: `rec-${Date.now()}`,
        createdAt: nowIso,
        grade: quiz.config.grade,
        semester: quiz.config.semester,
        subject: quiz.config.subject,
        editionName: getSubjectEditionForGrade(
          quiz.config.subject,
          quiz.config.grade
        ),
        volumeLabel: getVolumeLabel(
          quiz.config.grade,
          quiz.config.semester
        ),
        unitTitles:
          unitTitles.length > 0
            ? unitTitles
            : Array.from(new Set(quiz.questions.map((q) => q.unitTitle))),
        difficulty: quiz.config.difficulty,
        mode: quiz.config.mode,
        practiceMode:
          quiz.practiceMode ?? quiz.config.practiceMode ?? 'instant',
        totalCount,
        correctCount,
        score,
        durationSeconds: finalElapsedSeconds,
        items: gradedItems,
      };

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

      updateCurrentAccount((acc) => {
        const todayKey = getTodayKey();
        const mistakeMap = new Map<string, MistakeEntry>();
        for (const m of acc.mistakes) {
          mistakeMap.set(m.questionId, m);
        }

        for (const item of gradedItems) {
          if (!item.isCorrect) {
            const existing = mistakeMap.get(item.question.id);
            mistakeMap.set(item.question.id, {
              questionId: item.question.id,
              question: item.question,
              wrongCount: (existing?.wrongCount ?? 0) + 1,
              lastWrongAnswer: item.userAnswer || '未作答',
              lastWrongAt: nowIso,
              mastered: false,
            });
          }
        }

        const rotatedTrend = rotateWeeklyTrend(
          acc.weeklyTrend,
          acc.lastPracticeDate,
          todayKey
        );
        const updatedTrend = rotatedTrend.map((point, idx) => {
          if (idx !== rotatedTrend.length - 1) return point;
          const subjectKey = quiz.config.subject;
          const prevVal = point[subjectKey] ?? 0;
          const nextSubjectVal =
            prevVal > 0 ? Math.round((prevVal + score) / 2) : score;
          const nextPoint = {
            ...point,
            [subjectKey]: nextSubjectVal,
            count: point.count + totalCount,
          };
          const activeVals = ALL_SUBJECT_IDS.map((id) => nextPoint[id]).filter(
            (v): v is number => typeof v === 'number' && v > 0
          );
          const overall =
            activeVals.length > 0
              ? Math.round(activeVals.reduce((s, v) => s + v, 0) / activeVals.length)
              : score;
          return { ...nextPoint, overall };
        });

        const isNewDay = acc.lastPracticeDate !== todayKey;

        return {
          ...acc,
          streakDays: isNewDay ? acc.streakDays + 1 : Math.max(1, acc.streakDays),
          todayAnsweredCount: isNewDay
            ? totalCount
            : acc.todayAnsweredCount + totalCount,
          lastPracticeDate: todayKey,
          records: [newRecord, ...acc.records],
          mistakes: Array.from(mistakeMap.values()).sort(
            (a, b) =>
              new Date(b.lastWrongAt).getTime() - new Date(a.lastWrongAt).getTime()
          ),
          weeklyTrend: updatedTrend,
        };
      });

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
