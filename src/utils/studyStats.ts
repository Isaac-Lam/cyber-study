import type { DailyAccuracyPoint, UserAccount } from '../types/study';

export const WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const;

const MS_PER_DAY = 86_400_000;
const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MMDD_LABEL_RE = /^(\d{2})-(\d{2})$/;

export function formatLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseDateKeyUtcMs(key: string): number | null {
  const m = DATE_KEY_RE.exec(key.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const utcMs = Date.UTC(year, month - 1, day);
  const check = new Date(utcMs);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return utcMs;
}

export function diffDateKeys(fromKey: string, toKey: string): number | null {
  const fromMs = parseDateKeyUtcMs(fromKey);
  const toMs = parseDateKeyUtcMs(toKey);
  if (fromMs === null || toMs === null) return null;
  return Math.round((toMs - fromMs) / MS_PER_DAY);
}

export function formatDateLabels(utcMs: number): {
  readonly dateLabel: string;
  readonly dayLabel: string;
} {
  const d = new Date(utcMs);
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return {
    dateLabel: `${mm}-${dd}`,
    dayLabel: WEEKDAY_LABELS[d.getUTCDay()],
  };
}

function buildEmptySlot(utcMs: number): DailyAccuracyPoint {
  const labels = formatDateLabels(utcMs);
  return {
    dateLabel: labels.dateLabel,
    dayLabel: labels.dayLabel,
    overall: 0,
    count: 0,
  };
}

function hasPointActivity(point: DailyAccuracyPoint): boolean {
  return point.count > 0 || point.overall > 0;
}

/**
 * Build 7 consecutive local calendar days ending at `todayKey` (oldest -> today).
 */
export function createEmptyWeeklyTrend(
  todayKey: string = formatLocalDateKey()
): readonly DailyAccuracyPoint[] {
  const todayMs = parseDateKeyUtcMs(todayKey) ?? parseDateKeyUtcMs(formatLocalDateKey())!;
  const slots: DailyAccuracyPoint[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    slots.push(buildEmptySlot(todayMs - offset * MS_PER_DAY));
  }
  return slots;
}

/**
 * Normalize any stored weeklyTrend (including legacy `Day 1..Day 7`, stale dates,
 * or corrupted skipped-weekday arrays) onto the exact 7 consecutive local calendar
 * days ending at `todayKey`, preserving valid metrics for matching calendar dates.
 */
export function normalizeWeeklyTrend(
  trend: readonly DailyAccuracyPoint[] | undefined,
  lastPracticeDate: string | undefined,
  todayKey: string = formatLocalDateKey()
): readonly DailyAccuracyPoint[] {
  const todayMs = parseDateKeyUtcMs(todayKey) ?? parseDateKeyUtcMs(formatLocalDateKey())!;
  const canonical = Array.from({ length: 7 }, (_, idx) => {
    const slotMs = todayMs - (6 - idx) * MS_PER_DAY;
    return {
      slotMs,
      point: buildEmptySlot(slotMs),
    };
  });

  if (!trend || trend.length === 0) {
    return canonical.map((entry) => entry.point);
  }

  const slotIndexByDateLabel = new Map<string, number>(
    canonical.map((entry, idx) => [entry.point.dateLabel, idx] as const)
  );
  const matchedIndices = new Set<number>();

  // First pass: map points with real `MM-DD` date labels directly to canonical slots.
  for (const point of trend) {
    if (!point || typeof point.dateLabel !== 'string') continue;
    const trimmedLabel = point.dateLabel.trim();
    if (!MMDD_LABEL_RE.test(trimmedLabel)) continue;
    const slotIdx = slotIndexByDateLabel.get(trimmedLabel);
    if (slotIdx === undefined) continue;
    const target = canonical[slotIdx];
    canonical[slotIdx] = {
      slotMs: target.slotMs,
      point: {
        ...point,
        dateLabel: target.point.dateLabel,
        dayLabel: target.point.dayLabel,
      },
    };
    matchedIndices.add(slotIdx);
  }

  // Second pass: map legacy non-MM-DD slots (e.g. `Day 1..Day 7`) that carry actual data,
  // anchoring the end of the legacy array to `min(lastPracticeDate, todayKey)`.
  const legacyAnchorRaw =
    typeof lastPracticeDate === 'string' ? parseDateKeyUtcMs(lastPracticeDate) : null;
  const anchorMs =
    legacyAnchorRaw !== null ? Math.min(legacyAnchorRaw, todayMs) : todayMs;

  const lastIdx = trend.length - 1;
  for (let i = 0; i < trend.length; i += 1) {
    const point = trend[i];
    if (!point || !hasPointActivity(point)) continue;
    const label = typeof point.dateLabel === 'string' ? point.dateLabel.trim() : '';
    if (MMDD_LABEL_RE.test(label)) continue;

    const pointMs = anchorMs - (lastIdx - i) * MS_PER_DAY;
    const offsetFromToday = Math.round((todayMs - pointMs) / MS_PER_DAY);
    if (offsetFromToday < 0 || offsetFromToday > 6) continue;
    const slotIdx = 6 - offsetFromToday;
    if (matchedIndices.has(slotIdx)) continue;

    const target = canonical[slotIdx];
    canonical[slotIdx] = {
      slotMs: target.slotMs,
      point: {
        ...point,
        dateLabel: target.point.dateLabel,
        dayLabel: target.point.dayLabel,
      },
    };
    matchedIndices.add(slotIdx);
  }

  return canonical.map((entry) => entry.point);
}

export function hasPriorPractice(
  account: Pick<UserAccount, 'records' | 'todayAnsweredCount' | 'weeklyTrend'>
): boolean {
  if (account.records.length > 0) return true;
  if (account.todayAnsweredCount > 0) return true;
  return account.weeklyTrend.some(hasPointActivity);
}

export function getDisplayTodayAnsweredCount(
  account: Pick<UserAccount, 'todayAnsweredCount' | 'lastPracticeDate'>,
  todayKey: string = formatLocalDateKey()
): number {
  if (account.lastPracticeDate !== todayKey) return 0;
  return Math.max(0, account.todayAnsweredCount);
}

/**
 * Consecutive streak days suitable for display before a new quiz is submitted.
 * - Accounts with no prior practice display `0` (even if legacy DB seeded `1`).
 * - Active streaks remain visible on the same day (`diff === 0`) or next day (`diff === 1`).
 * - Gaps of 2+ days (`diff > 1`) break the streak -> `0`.
 */
export function getDisplayStreakDays(
  account: Pick<UserAccount, 'streakDays' | 'lastPracticeDate' | 'records' | 'todayAnsweredCount' | 'weeklyTrend'>,
  todayKey: string = formatLocalDateKey()
): number {
  if (!hasPriorPractice(account)) return 0;
  const current = Math.max(1, account.streakDays);
  const diff = diffDateKeys(account.lastPracticeDate, todayKey);
  if (diff === null) return current;
  if (diff > 1) return 0;
  return current;
}

/**
 * Next streak value when a quiz is completed on `todayKey`.
 * - First-ever practice (`!hasPriorPractice`) always yields `1` (never `1 + 1 = 2`).
 * - Same day (`diff === 0`) or future/clock-skew (`diff < 0`) keeps `max(1, streakDays)`.
 * - Exact next calendar day (`diff === 1`) increments by 1.
 * - Gap of 2+ days (`diff > 1`) resets consecutive streak to `1`.
 */
export function computeNextStreakDays(
  account: Pick<UserAccount, 'streakDays' | 'lastPracticeDate' | 'records' | 'todayAnsweredCount' | 'weeklyTrend'>,
  todayKey: string = formatLocalDateKey()
): number {
  if (!hasPriorPractice(account)) return 1;
  const current = Math.max(1, account.streakDays);
  const diff = diffDateKeys(account.lastPracticeDate, todayKey);
  if (diff === null || diff <= 0) return current;
  if (diff === 1) return current + 1;
  return 1;
}

export function computeNextTodayAnsweredCount(
  account: Pick<UserAccount, 'todayAnsweredCount' | 'lastPracticeDate'>,
  addedCount: number,
  todayKey: string = formatLocalDateKey()
): number {
  const safeAdded = Math.max(0, addedCount);
  if (account.lastPracticeDate !== todayKey) return safeAdded;
  return Math.max(0, account.todayAnsweredCount) + safeAdded;
}

export interface AccountSummaryStats {
  readonly totalQuestions: number;
  readonly totalCorrect: number;
  readonly avgAccuracy: string;
  readonly recordCount: number;
  readonly todayAnsweredCount: number;
  readonly streakDays: number;
  readonly weeklyTrend: readonly DailyAccuracyPoint[];
}

/**
 * Single source of truth for dashboard (`/`) and records (`/records`) summary stats
 * and 7-day accuracy trend.
 */
export function computeAccountSummaryStats(
  account: Pick<
    UserAccount,
    'records' | 'todayAnsweredCount' | 'streakDays' | 'lastPracticeDate' | 'weeklyTrend'
  >,
  todayKey: string = formatLocalDateKey()
): AccountSummaryStats {
  const totalQuestions = account.records.reduce((sum, rec) => sum + rec.totalCount, 0);
  const totalCorrect = account.records.reduce((sum, rec) => sum + rec.correctCount, 0);
  const avgAccuracy =
    totalQuestions > 0 ? ((totalCorrect / totalQuestions) * 100).toFixed(1) : '0.0';

  return {
    totalQuestions,
    totalCorrect,
    avgAccuracy,
    recordCount: account.records.length,
    todayAnsweredCount: getDisplayTodayAnsweredCount(account, todayKey),
    streakDays: getDisplayStreakDays(account, todayKey),
    weeklyTrend: normalizeWeeklyTrend(
      account.weeklyTrend,
      account.lastPracticeDate,
      todayKey
    ),
  };
}
