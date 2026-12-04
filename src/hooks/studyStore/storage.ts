import { INITIAL_DEMO_ACCOUNTS } from '../../data/mockData';
import type {
  DailyAccuracyPoint,
  PracticeMode,
  QuestionItem,
  QuizSession,
  UserAccount,
} from '../../types/study';
import {
  MAX_RECENT_QUESTION_HISTORY,
  type QuestionHistoryEntry,
} from '../../utils/questionSelection';
import {
  WEEKDAY_LABELS,
  formatDateLabels,
  normalizeWeeklyTrend,
  parseDateKeyUtcMs,
} from '../../utils/studyStats';

export const ACCOUNTS_KEY = 'gz_study_accounts_v3';
export const ACTIVE_ACCOUNT_KEY = 'gz_study_active_account_v3';
export const CUSTOM_QUESTIONS_KEY = 'gz_study_custom_questions_v2';
export const ACTIVE_QUIZ_KEY = 'gz_study_active_quiz_v1';
export const RECENT_QUESTIONS_KEY = 'gz_study_recent_questions_v1';

export type StoredRecentQuestionHistoryMap = Readonly<
  Record<string, readonly QuestionHistoryEntry[]>
>;

export interface StoredAccountsState {
  readonly accounts: readonly UserAccount[];
  readonly activeAccountId: string;
}

export interface StoredQuizDraft {
  readonly accountId: string;
  readonly session: QuizSession;
}

export function loadActiveQuizDraft(accountId: string): QuizSession | null {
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

export function loadInitialAccountsState(): StoredAccountsState {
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

export function loadLocalCustomQuestions(): readonly QuestionItem[] {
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

export function loadRecentQuestionHistoryMap(): StoredRecentQuestionHistoryMap {
  try {
    const raw = window.localStorage.getItem(RECENT_QUESTIONS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const clean: Record<string, QuestionHistoryEntry[]> = {};
    for (const [accountId, list] of Object.entries(parsed)) {
      if (!Array.isArray(list)) continue;
      const entries: QuestionHistoryEntry[] = [];
      for (const item of list) {
        if (
          item &&
          typeof item === 'object' &&
          typeof (item as { id?: unknown }).id === 'string' &&
          (item as { id: string }).id.trim().length > 0
        ) {
          const id = (item as { id: string }).id;
          const dedupeKey =
            typeof (item as { dedupeKey?: unknown }).dedupeKey === 'string'
              ? (item as { dedupeKey: string }).dedupeKey
              : undefined;
          entries.push(dedupeKey ? { id, dedupeKey } : { id });
        }
        if (entries.length >= MAX_RECENT_QUESTION_HISTORY) break;
      }
      if (entries.length > 0) {
        clean[accountId] = entries;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export { WEEKDAY_LABELS, formatDateLabels, parseDateKeyUtcMs };

export function rotateWeeklyTrend(
  trend: readonly DailyAccuracyPoint[],
  lastPracticeDate: string,
  todayKey: string
): readonly DailyAccuracyPoint[] {
  return normalizeWeeklyTrend(trend, lastPracticeDate, todayKey);
}

