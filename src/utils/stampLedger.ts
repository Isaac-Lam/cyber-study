import { SUBJECT_EDITIONS } from '../data/curriculumData';
import type { ExamRecord, SubjectId } from '../types/study';

export type StampGrade =
  | 'perfect'
  | 'excellent'
  | 'diligent'
  | 'practiced'
  | 'empty';

export type ActiveStampGrade = Exclude<StampGrade, 'empty'>;

export interface StampVisualMeta {
  readonly grade: StampGrade;
  readonly glyph: '满' | '优' | '勤' | '练' | '';
  readonly label: string;
  readonly shortRule: string;
}

export const STAMP_META_MAP: Readonly<Record<StampGrade, StampVisualMeta>> = {
  perfect: {
    grade: 'perfect',
    glyph: '满',
    label: '满分红章',
    shortRule: '当日存在 100 分答卷',
  },
  excellent: {
    grade: 'excellent',
    glyph: '优',
    label: '达标优章',
    shortRule: '当日达每日目标或今日 5 题 ≥80%',
  },
  diligent: {
    grade: 'diligent',
    glyph: '勤',
    label: '错题勤章',
    shortRule: '当日完成错题订正重练',
  },
  practiced: {
    grade: 'practiced',
    glyph: '练',
    label: '日常练章',
    shortRule: '当日完成同步或自选练习',
  },
  empty: {
    grade: 'empty',
    glyph: '',
    label: '空印槽',
    shortRule: '当日尚未练习',
  },
};

export const STAMP_DEFAULT_DAILY_GOAL = 10;
export const DAILY_CHALLENGE_UNIT_MARKER = '今日 5 题微挑战';

const WEEKDAY_LABELS = [
  '周日',
  '周一',
  '周二',
  '周三',
  '周四',
  '周五',
  '周六',
] as const;

const TILT_STEPS = [-4, -3, -2, -1.5, 1.5, 2, 3, 4] as const;

export interface StampSessionBrief {
  readonly id: string;
  readonly subject: SubjectId;
  readonly mode: ExamRecord['mode'];
  readonly isDailyChallenge?: boolean;
  readonly score: number;
  readonly correctCount: number;
  readonly totalCount: number;
  readonly createdAt: string;
}

export interface DailyStampCell {
  readonly dateKey: string;
  readonly monthDayLabel: string;
  readonly dayOfMonth: number;
  readonly weekdayLabel: string;
  readonly isToday: boolean;
  readonly stamp: StampGrade;
  readonly glyph: '满' | '优' | '勤' | '练' | '';
  readonly stampLabel: string;
  readonly tiltDeg: number;
  readonly totalQuestions: number;
  readonly correctCount: number;
  readonly accuracy: number | null;
  readonly sessionCount: number;
  readonly hasPerfectSession: boolean;
  readonly hasMistakeRetry: boolean;
  readonly hasQualifiedDailyChallenge: boolean;
  readonly sessions: readonly StampSessionBrief[];
  readonly ariaLabel: string;
}

export interface StampLedgerOptions {
  readonly days?: number;
  readonly dailyGoal?: number;
  readonly todayKey?: string;
}

export interface StampLedgerSummary {
  readonly days: number;
  readonly todayKey: string;
  readonly cells: readonly DailyStampCell[];
  readonly stampedDays: number;
  readonly counts: Readonly<Record<ActiveStampGrade, number>>;
}

export function formatLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDateKeyUtcMs(key: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key.trim());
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

function formatUtcMsToDateKey(utcMs: number): string {
  const d = new Date(utcMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Extracts a YYYY-MM-DD calendar date key from an ExamRecord timestamp.
 * Preserves explicit timezone offset calendar dates (e.g. +08:00) and plain YYYY-MM-DD strings.
 */
export function extractRecordDateKey(createdAt: string): string | null {
  if (typeof createdAt !== 'string') return null;
  const trimmed = createdAt.trim();
  if (!trimmed) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return parseDateKeyUtcMs(trimmed) !== null ? trimmed : null;
  }

  // Explicit numeric offset (e.g. 2026-11-29T19:20:00+08:00): keep wall date prefix
  const offsetMatch = /^(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?[+-]\d{2}:\d{2}$/.exec(
    trimmed
  );
  if (offsetMatch) {
    return parseDateKeyUtcMs(offsetMatch[1]) !== null ? offsetMatch[1] : null;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return formatLocalDateKey(parsed);
}

/**
 * Deterministic stamp tilt angle strictly within [-4, +4] degrees based on dateKey hash.
 */
export function computeStampTiltDeg(dateKey: string): number {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const index = (hash >>> 0) % TILT_STEPS.length;
  return TILT_STEPS[index];
}

export function isDailyChallengeRecord(record: ExamRecord): boolean {
  if (record.isDailyChallenge === true) return true;
  return (
    Array.isArray(record.unitTitles) &&
    record.unitTitles.includes(DAILY_CHALLENGE_UNIT_MARKER)
  );
}

export function getRecordSubjects(record: ExamRecord): SubjectId[] {
  if (isDailyChallengeRecord(record) && record.items.length > 0) {
    return [...new Set(record.items.map((item) => item.question.subject))];
  }
  return [record.subject];
}

export function getRecordSubjectLabel(record: ExamRecord): string {
  if (isDailyChallengeRecord(record)) {
    const names = getRecordSubjects(record).map((subject) => SUBJECT_EDITIONS[subject].name);
    return `今日微挑战 · ${names.join('、')}`;
  }
  return `${SUBJECT_EDITIONS[record.subject].name}（${record.editionName}）`;
}

function getRecordAccuracy(record: ExamRecord): number {
  if (record.totalCount > 0) {
    return (record.correctCount / record.totalCount) * 100;
  }
  return record.score;
}

export function resolveStampGradeForDay(
  dayRecords: readonly ExamRecord[],
  dailyGoal: number = STAMP_DEFAULT_DAILY_GOAL
): StampGrade {
  if (dayRecords.length === 0) return 'empty';

  const normalizedGoal =
    Number.isFinite(dailyGoal) && dailyGoal > 0
      ? Math.floor(dailyGoal)
      : STAMP_DEFAULT_DAILY_GOAL;

  const hasPerfect = dayRecords.some(
    (r) =>
      r.score >= 100 ||
      (r.totalCount > 0 && r.correctCount >= r.totalCount)
  );
  if (hasPerfect) return 'perfect';

  const totalQuestions = dayRecords.reduce(
    (sum, r) => sum + Math.max(0, r.totalCount),
    0
  );
  const hasQualifiedDailyChallenge = dayRecords.some(
    (r) => isDailyChallengeRecord(r) && (r.score >= 80 || getRecordAccuracy(r) >= 80)
  );
  if (totalQuestions >= normalizedGoal || hasQualifiedDailyChallenge) {
    return 'excellent';
  }

  const hasMistakeRetry = dayRecords.some((r) => r.mode === 'mistake-retry');
  if (hasMistakeRetry) return 'diligent';

  return 'practiced';
}

export function buildStampLedger(
  records: readonly ExamRecord[],
  options: StampLedgerOptions = {}
): StampLedgerSummary {
  const days =
    typeof options.days === 'number' && Number.isInteger(options.days) && options.days > 0
      ? options.days
      : 28;
  const dailyGoal =
    typeof options.dailyGoal === 'number' &&
    Number.isFinite(options.dailyGoal) &&
    options.dailyGoal > 0
      ? Math.floor(options.dailyGoal)
      : STAMP_DEFAULT_DAILY_GOAL;

  const fallbackToday = formatLocalDateKey();
  const todayKey =
    options.todayKey && parseDateKeyUtcMs(options.todayKey) !== null
      ? options.todayKey
      : fallbackToday;
  const todayUtcMs = parseDateKeyUtcMs(todayKey) ?? Date.now();

  const grouped = new Map<string, ExamRecord[]>();
  for (const record of records) {
    const key = extractRecordDateKey(record.createdAt);
    if (!key) continue;
    const bucket = grouped.get(key);
    if (bucket) {
      bucket.push(record);
    } else {
      grouped.set(key, [record]);
    }
  }

  const counts: Record<ActiveStampGrade, number> = {
    perfect: 0,
    excellent: 0,
    diligent: 0,
    practiced: 0,
  };
  let stampedDays = 0;
  const cells: DailyStampCell[] = [];

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const utcMs = todayUtcMs - offset * 86_400_000;
    const dateKey = formatUtcMsToDateKey(utcMs);
    const utcDate = new Date(utcMs);
    const month = String(utcDate.getUTCMonth() + 1).padStart(2, '0');
    const day = String(utcDate.getUTCDate()).padStart(2, '0');
    const dayOfMonth = utcDate.getUTCDate();
    const weekdayLabel = WEEKDAY_LABELS[utcDate.getUTCDay()];
    const dayRecords = grouped.get(dateKey) ?? [];

    const stamp = resolveStampGradeForDay(dayRecords, dailyGoal);
    const meta = STAMP_META_MAP[stamp];
    const totalQuestions = dayRecords.reduce(
      (sum, r) => sum + Math.max(0, r.totalCount),
      0
    );
    const correctCount = dayRecords.reduce(
      (sum, r) => sum + Math.max(0, Math.min(r.correctCount, r.totalCount)),
      0
    );
    const accuracy =
      totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : null;

    if (stamp !== 'empty') {
      stampedDays += 1;
      counts[stamp] += 1;
    }

    const sessions: StampSessionBrief[] = dayRecords.map((r) => ({
      id: r.id,
      subject: r.subject,
      mode: r.mode,
      isDailyChallenge: isDailyChallengeRecord(r) || undefined,
      score: r.score,
      correctCount: r.correctCount,
      totalCount: r.totalCount,
      createdAt: r.createdAt,
    }));

    const hasPerfectSession = dayRecords.some(
      (r) =>
        r.score >= 100 ||
        (r.totalCount > 0 && r.correctCount >= r.totalCount)
    );
    const hasMistakeRetry = dayRecords.some((r) => r.mode === 'mistake-retry');
    const hasQualifiedDailyChallenge = dayRecords.some(
      (r) => isDailyChallengeRecord(r) && (r.score >= 80 || getRecordAccuracy(r) >= 80)
    );

    const ariaLabel =
      stamp === 'empty'
        ? `${dateKey}（${weekdayLabel}），未练习，空印槽`
        : `${dateKey}（${weekdayLabel}），已盖「${meta.glyph}」${meta.label}，共练习 ${totalQuestions} 题，正确率 ${accuracy ?? 0}%，共 ${dayRecords.length} 场`;

    cells.push({
      dateKey,
      monthDayLabel: `${month}/${day}`,
      dayOfMonth,
      weekdayLabel,
      isToday: dateKey === todayKey,
      stamp,
      glyph: meta.glyph,
      stampLabel: meta.label,
      tiltDeg: stamp === 'empty' ? 0 : computeStampTiltDeg(dateKey),
      totalQuestions,
      correctCount,
      accuracy,
      sessionCount: dayRecords.length,
      hasPerfectSession,
      hasMistakeRetry,
      hasQualifiedDailyChallenge,
      sessions,
      ariaLabel,
    });
  }

  return {
    days,
    todayKey,
    cells,
    stampedDays,
    counts,
  };
}
