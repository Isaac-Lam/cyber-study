import { ALL_SUBJECT_IDS, buildFreePepReaderUrl, getUnitById } from '../data/curriculumData';
import { getTodayKey } from '../data/mockData';
import { normalizeExplanation } from '../data/questionBank';
import type {
  AdminOverview,
  AdminUserSummary,
  DailyAccuracyPoint,
  DifficultyLevel,
  ExamRecord,
  GradeNumber,
  MistakeEntry,
  ParentSettings,
  QuestionItem,
  QuestionType,
  Semester,
  StructuredExplanation,
  SubjectId,
  UserAccount,
  UserRole,
  UserSyncStatePayload,
} from '../types/study';

export const AUTH_TOKEN_STORAGE_KEY = 'gz_study_token_v1';

export type ApiResponse<T> =
  | { readonly ok: true; readonly data: T; readonly status: number }
  | {
      readonly ok: false;
      readonly error: string;
      readonly status: number;
      readonly offline?: boolean;
    };

export interface RegisterPayload {
  readonly username: string;
  readonly password: string;
  readonly childName: string;
  readonly name?: string;
  readonly grade: GradeNumber;
  readonly avatarEmoji?: string;
  readonly privacyAccepted: boolean;
}

export interface ProfilePatchPayload {
  readonly childName: string;
  readonly grade: GradeNumber;
}

export interface AdminUserPatch {
  readonly role?: UserRole;
  readonly disabled?: boolean;
  readonly grade?: GradeNumber;
  readonly name?: string;
  readonly newPassword?: string;
}

export interface HealthStatus {
  readonly ok: boolean;
  readonly db?: string;
  readonly version?: string;
}

export function getStoredAuthToken(): string | null {
  try {
    const val = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    return val && val.trim().length > 0 ? val.trim() : null;
  } catch {
    return null;
  }
}

export function setStoredAuthToken(token: string): void {
  try {
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function clearStoredAuthToken(): void {
  try {
    window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors in restricted environments
  }
}

const DEFAULT_WEEKLY_TREND: readonly DailyAccuracyPoint[] = [
  { dateLabel: 'Day 1', dayLabel: '周一', chinese: 0, math: 0, english: 0, overall: 0, count: 0 },
  { dateLabel: 'Day 2', dayLabel: '周二', chinese: 0, math: 0, english: 0, overall: 0, count: 0 },
  { dateLabel: 'Day 3', dayLabel: '周三', chinese: 0, math: 0, english: 0, overall: 0, count: 0 },
  { dateLabel: 'Day 4', dayLabel: '周四', chinese: 0, math: 0, english: 0, overall: 0, count: 0 },
  { dateLabel: 'Day 5', dayLabel: '周五', chinese: 0, math: 0, english: 0, overall: 0, count: 0 },
  { dateLabel: 'Day 6', dayLabel: '周六', chinese: 0, math: 0, english: 0, overall: 0, count: 0 },
  { dateLabel: 'Day 7', dayLabel: '周日', chinese: 0, math: 0, english: 0, overall: 0, count: 0 },
];

function clampGrade(val: unknown): GradeNumber {
  const num = Number(val);
  if (num >= 1 && num <= 9) return num as GradeNumber;
  return 3;
}

function normalizeRole(val: unknown): UserRole {
  if (val === 'admin' || val === 'parent' || val === 'student') return val;
  return 'student';
}

function normalizeParentSettings(
  raw: unknown,
  fallbackGrade: GradeNumber
): ParentSettings {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const goal = Number(obj.dailyGoalCount);
  const dailyGoalCount: 10 | 15 | 20 | 30 =
    goal === 10 || goal === 15 || goal === 20 || goal === 30 ? goal : 20;
  const diff = obj.defaultDifficulty;
  const defaultDifficulty: DifficultyLevel =
    diff === 'basic' || diff === 'standard' || diff === 'advanced' ? diff : 'standard';

  return {
    pinEnabled: Boolean(obj.pinEnabled),
    pinSet: Boolean(obj.pinSet),
    lockGrade: Boolean(obj.lockGrade),
    defaultGrade: clampGrade(obj.defaultGrade ?? fallbackGrade),
    lockDifficulty: Boolean(obj.lockDifficulty),
    defaultDifficulty,
    dailyGoalCount,
  };
}

export function buildUserAccountFromAuth(
  userRaw: unknown,
  stateRaw: unknown
): UserAccount {
  const u = (userRaw && typeof userRaw === 'object' ? userRaw : {}) as Record<string, unknown>;
  const s = (stateRaw && typeof stateRaw === 'object' ? stateRaw : {}) as Record<string, unknown>;
  const grade = clampGrade(u.grade);
  const name = String(u.name ?? 'Cyber智学同学').trim() || 'Cyber智学同学';
  const avatarEmoji = String(u.avatarEmoji ?? u.avatar_emoji ?? (name.slice(0, 1) || '学'));

  return {
    id: String(u.id ?? `user-${Date.now()}`),
    username: typeof u.username === 'string' ? u.username : undefined,
    isAuthenticated: true,
    name,
    grade,
    avatarEmoji,
    role: normalizeRole(u.role),
    streakDays: typeof s.streakDays === 'number' ? s.streakDays : 1,
    todayAnsweredCount: typeof s.todayAnsweredCount === 'number' ? s.todayAnsweredCount : 0,
    lastPracticeDate:
      typeof s.lastPracticeDate === 'string' && s.lastPracticeDate
        ? s.lastPracticeDate
        : getTodayKey(),
    parentSettings: normalizeParentSettings(s.parentSettings, grade),
    records: Array.isArray(s.records) ? (s.records as ExamRecord[]) : [],
    mistakes: Array.isArray(s.mistakes) ? (s.mistakes as MistakeEntry[]) : [],
    weeklyTrend:
      Array.isArray(s.weeklyTrend) && s.weeklyTrend.length > 0
        ? (s.weeklyTrend as DailyAccuracyPoint[])
        : DEFAULT_WEEKLY_TREND,
    revision: typeof s.revision === 'number' ? s.revision : 0,
    updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : null,
  };
}

function parseJsonField<T>(val: unknown, fallback: T): T {
  if (typeof val === 'string') {
    try {
      return JSON.parse(val) as T;
    } catch {
      return fallback;
    }
  }
  return (val as T) ?? fallback;
}

export function normalizeBackendQuestion(raw: unknown): QuestionItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = String(r.id ?? '').trim();
  const stem = String(r.stem ?? '').trim();
  const answer = String(r.answer ?? '').trim();
  if (!id || !stem || !answer) return null;

  const unitId = String(r.unitId ?? r.unit_id ?? 'g3-upper-math-u1').trim();
  const unit = getUnitById(unitId);
  const grade = clampGrade(r.grade ?? unit?.grade ?? 3);
  const rawSemester = String(r.semester ?? unit?.semester ?? 'upper');
  const semester: Semester = rawSemester === 'lower' ? 'lower' : 'upper';
  const rawSubject = String(r.subject ?? unit?.subject ?? 'math');
  const subject: SubjectId = (ALL_SUBJECT_IDS as readonly string[]).includes(rawSubject)
    ? (rawSubject as SubjectId)
    : 'math';
  const rawDiff = String(r.difficulty ?? 'standard');
  const difficulty: DifficultyLevel =
    rawDiff === 'basic' || rawDiff === 'advanced' ? rawDiff : 'standard';
  const rawType = String(r.type ?? 'single');
  const type: QuestionType =
    rawType === 'boolean' ||
    rawType === 'fill' ||
    rawType === 'listening' ||
    rawType === 'speaking'
      ? rawType
      : 'single';

  const parsedOptions = parseJsonField<unknown>(r.options ?? r.options_json, undefined);
  const options = Array.isArray(parsedOptions)
    ? parsedOptions.map((item) => String(item).trim()).filter(Boolean)
    : type === 'boolean'
      ? ['正确', '错误']
      : undefined;

  const parsedAccepted = parseJsonField<unknown>(
    r.acceptedAnswers ?? r.accepted_answers_json,
    undefined
  );
  const acceptedAnswers = Array.isArray(parsedAccepted)
    ? parsedAccepted.map((item) => String(item).trim()).filter(Boolean)
    : undefined;

  const knowledgeTag = String(
    r.knowledgeTag ?? r.knowledge_tag ?? (subject === 'chinese' ? 'zh-reading' : subject === 'english' ? 'en-vocab' : 'math-calc')
  );
  const rawExplanation = parseJsonField<StructuredExplanation | string | undefined>(
    r.explanation ?? r.explanation_json,
    undefined
  );

  const optStr = (camel: string, snake: string): string | undefined => {
    const val = r[camel] ?? r[snake];
    if (typeof val !== 'string') return undefined;
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  };

  const textbookPdfPath = String(
    r.textbookPdfPath ?? r.textbook_pdf_path ?? unit?.textbookPdfPath ?? ''
  );
  const freePepBookId = optStr('freePepBookId', 'freepep_book_id') ?? unit?.freePepBookId;
  const freePepBookTitle =
    optStr('freePepBookTitle', 'freepep_book_title') ?? unit?.freePepBookTitle;
  const freePepReaderUrl =
    optStr('freePepReaderUrl', 'freepep_reader_url') ??
    unit?.freePepReaderUrl ??
    buildFreePepReaderUrl(freePepBookId);
  const freePepPdfUrl = optStr('freePepPdfUrl', 'freepep_pdf_url') ?? unit?.freePepPdfUrl;

  const rawIsPublic = r.isPublic ?? r.is_public;
  const isPublic =
    typeof rawIsPublic === 'boolean'
      ? rawIsPublic
      : typeof rawIsPublic === 'number'
        ? rawIsPublic !== 0
        : true;

  return {
    id,
    grade,
    semester,
    subject,
    unitId,
    unitTitle: String(r.unitTitle ?? r.unit_title ?? unit?.title ?? '自定义单元'),
    editionName: String(r.editionName ?? r.edition_name ?? unit?.editionName ?? '人教版'),
    volumeLabel: String(r.volumeLabel ?? r.volume_label ?? unit?.volumeLabel ?? `${grade}年级`),
    pageRange: String(r.pageRange ?? r.page_range ?? unit?.pageRange ?? '自定义'),
    textbookPdfPath,
    freePepBookId,
    freePepBookTitle,
    freePepReaderUrl,
    freePepPdfUrl,
    difficulty,
    type,
    stem,
    options,
    answer,
    acceptedAnswers,
    explanation: normalizeExplanation(rawExplanation, knowledgeTag),
    knowledgeTag,
    imageUrl: optStr('imageUrl', 'image_url'),
    imageCaption: optStr('imageCaption', 'image_caption'),
    svgPreset: optStr('svgPreset', 'svg_preset'),
    audioUrl: optStr('audioUrl', 'audio_url'),
    listeningText: optStr('listeningText', 'listening_text'),
    speakingTarget: optStr('speakingTarget', 'speaking_target'),
    speakingPhonetic: optStr('speakingPhonetic', 'speaking_phonetic'),
    isCustom: true,
    createdBy:
      typeof (r.createdBy ?? r.created_by) === 'string'
        ? String(r.createdBy ?? r.created_by)
        : undefined,
    createdByName:
      typeof (r.createdByName ?? r.created_by_name) === 'string'
        ? String(r.createdByName ?? r.created_by_name)
        : undefined,
    isPublic,
    createdAt:
      typeof (r.createdAt ?? r.created_at) === 'string'
        ? String(r.createdAt ?? r.created_at)
        : undefined,
  };
}

function normalizeAdminUser(raw: unknown): AdminUserSummary | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = String(r.id ?? '').trim();
  const username = String(r.username ?? '').trim();
  if (!id || !username) return null;
  return {
    id,
    username,
    name: String(r.name ?? username),
    grade: clampGrade(r.grade),
    role: normalizeRole(r.role),
    avatarEmoji: String(r.avatarEmoji ?? r.avatar_emoji ?? '学'),
    disabled: Boolean(r.disabled),
    createdAt: String(r.createdAt ?? r.created_at ?? ''),
    recordCount: Number(r.recordCount ?? 0),
    mistakeCount: Number(r.mistakeCount ?? 0),
  };
}

let unauthorizedListener: (() => void) | null = null;

export function setApiUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedListener = handler;
}

async function requestJson<T>(
  path: string,
  options: {
    readonly method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    readonly body?: unknown;
    readonly token?: string | null;
  } = {}
): Promise<ApiResponse<T>> {
  const method = options.method ?? 'GET';
  const token =
    options.token !== undefined ? options.token : getStoredAuthToken();

  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const res = await fetch(path, {
      method,
      headers,
      credentials: 'same-origin',
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        status: res.status || 503,
        offline: true,
        error: '当前为纯静态预览或离线模式，未检测到后端 API 服务',
      };
    }

    const parsed = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      if ((res.status === 401 || res.status === 403) && token && unauthorizedListener) {
        unauthorizedListener();
      }
      const msg =
        (typeof parsed.error === 'string' && parsed.error) ||
        (typeof parsed.message === 'string' && parsed.message) ||
        `请求失败 (HTTP ${res.status})`;
      return {
        ok: false,
        status: res.status,
        error: msg,
      };
    }

    return {
      ok: true,
      status: res.status,
      data: parsed as unknown as T,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      offline: true,
      error: '无法连接后端服务，当前处于离线本地模式',
    };
  }
}

export async function checkApiHealth(): Promise<ApiResponse<HealthStatus>> {
  return requestJson<HealthStatus>('/api/health', { token: null });
}

export async function loginApi(
  username: string,
  password: string
): Promise<ApiResponse<{ readonly token: string; readonly account: UserAccount }>> {
  const res = await requestJson<{
    readonly token: string;
    readonly user: unknown;
    readonly state: unknown;
  }>('/api/auth/login', {
    method: 'POST',
    body: { username: username.trim(), password },
    token: null,
  });

  if (!res.ok) return res;
  if (!res.data.token) {
    return { ok: false, status: 500, error: '登录响应缺少访问令牌' };
  }
  return {
    ok: true,
    status: res.status,
    data: {
      token: res.data.token,
      account: buildUserAccountFromAuth(res.data.user, res.data.state),
    },
  };
}

export async function registerApi(
  input: RegisterPayload
): Promise<ApiResponse<{ readonly token: string; readonly account: UserAccount }>> {
  const childName = (input.childName || input.name || '').trim();
  const res = await requestJson<{
    readonly token: string;
    readonly user: unknown;
    readonly state: unknown;
  }>('/api/auth/register', {
    method: 'POST',
    body: {
      username: input.username.trim(),
      password: input.password,
      childName,
      name: childName,
      grade: input.grade,
      avatarEmoji: input.avatarEmoji ?? (childName.slice(0, 1) || '家'),
      privacyAccepted: input.privacyAccepted === true,
    },
    token: null,
  });

  if (!res.ok) return res;
  if (!res.data.token) {
    return { ok: false, status: 500, error: '注册响应缺少访问令牌' };
  }
  return {
    ok: true,
    status: res.status,
    data: {
      token: res.data.token,
      account: buildUserAccountFromAuth(res.data.user, res.data.state),
    },
  };
}

export async function updateProfileApi(
  input: ProfilePatchPayload,
  token?: string | null
): Promise<ApiResponse<{ readonly user: unknown }>> {
  const childName = input.childName.trim();
  return requestJson<{ readonly user: unknown }>('/api/auth/profile', {
    method: 'PATCH',
    token,
    body: {
      childName,
      name: childName,
      grade: input.grade,
    },
  });
}

export async function logoutApi(
  token?: string | null
): Promise<ApiResponse<{ readonly ok: boolean }>> {
  return requestJson<{ readonly ok: boolean }>('/api/auth/logout', {
    method: 'POST',
    token,
  });
}

export async function fetchMeApi(
  token?: string | null
): Promise<ApiResponse<{ readonly account: UserAccount }>> {
  const res = await requestJson<{ readonly user: unknown; readonly state: unknown }>(
    '/api/auth/me',
    { method: 'GET', token }
  );
  if (!res.ok) return res;
  return {
    ok: true,
    status: res.status,
    data: {
      account: buildUserAccountFromAuth(res.data.user, res.data.state),
    },
  };
}

function parentSettingsForSync(settings: ParentSettings): Record<string, unknown> {
  // Never echo plaintext PIN over the wire; PIN changes go through setParentPinApi.
  return {
    pinEnabled: Boolean(settings.pinEnabled),
    lockGrade: Boolean(settings.lockGrade),
    defaultGrade: settings.defaultGrade,
    lockDifficulty: Boolean(settings.lockDifficulty),
    defaultDifficulty: settings.defaultDifficulty,
    dailyGoalCount: settings.dailyGoalCount,
  };
}

export async function syncUserApi(
  account: UserAccount,
  token?: string | null
): Promise<
  ApiResponse<{
    readonly ok: boolean;
    readonly merged?: boolean;
    readonly revision?: number;
    readonly user?: unknown;
    readonly state?: unknown;
  }>
> {
  const statePayload: UserSyncStatePayload = {
    streakDays: account.streakDays,
    todayAnsweredCount: account.todayAnsweredCount,
    lastPracticeDate: account.lastPracticeDate,
    parentSettings: account.parentSettings,
    records: account.records,
    mistakes: account.mistakes,
    weeklyTrend: account.weeklyTrend,
    revision: account.revision ?? 0,
  };

  return requestJson<{
    readonly ok: boolean;
    readonly merged?: boolean;
    readonly revision?: number;
    readonly user?: unknown;
    readonly state?: unknown;
  }>('/api/user/sync', {
    method: 'POST',
    token,
    body: {
      name: account.name,
      grade: account.grade,
      avatarEmoji: account.avatarEmoji,
      ...statePayload,
      parentSettings: parentSettingsForSync(account.parentSettings),
      revision: account.revision ?? 0,
    },
  });
}

export async function verifyParentPinApi(
  pin: string,
  token?: string | null
): Promise<ApiResponse<{ readonly ok: boolean }>> {
  return requestJson<{ readonly ok: boolean }>('/api/parent/verify-pin', {
    method: 'POST',
    token,
    body: { pin },
  });
}

export async function setParentPinApi(
  input: {
    readonly newPin?: string;
    readonly currentPin?: string;
    readonly pinEnabled?: boolean;
  },
  token?: string | null
): Promise<ApiResponse<{ readonly ok: boolean; readonly parentSettings?: ParentSettings }>> {
  const res = await requestJson<{
    readonly ok: boolean;
    readonly parentSettings?: unknown;
  }>('/api/parent/set-pin', {
    method: 'POST',
    token,
    body: input,
  });
  if (!res.ok) return res;
  return {
    ok: true,
    status: res.status,
    data: {
      ok: true,
      parentSettings: res.data.parentSettings
        ? normalizeParentSettings(res.data.parentSettings, 3)
        : undefined,
    },
  };
}

export async function exportUserDataApi(
  token?: string | null
): Promise<ApiResponse<{ readonly exportedAt: string; readonly payload: unknown }>> {
  const res = await requestJson<Record<string, unknown>>('/api/user/export', {
    method: 'GET',
    token,
  });
  if (!res.ok) return res;
  return {
    ok: true,
    status: res.status,
    data: {
      exportedAt: String(res.data.exportedAt ?? ''),
      payload: res.data,
    },
  };
}

export async function deleteAccountApi(
  password: string,
  token?: string | null
): Promise<ApiResponse<{ readonly ok: boolean }>> {
  return requestJson<{ readonly ok: boolean }>('/api/user/me', {
    method: 'DELETE',
    token,
    body: { password },
  });
}

export async function uploadMediaMultipartApi(
  file: File,
  token?: string | null
): Promise<
  ApiResponse<{
    readonly url: string;
    readonly kind: 'image' | 'audio';
    readonly filename: string;
    readonly size: number;
  }>
> {
  const authToken = token !== undefined ? token : getStoredAuthToken();
  const form = new FormData();
  form.append('file', file, file.name);
  try {
    const res = await fetch('/api/media/upload-multipart', {
      method: 'POST',
      credentials: 'same-origin',
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
      body: form,
    });
    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        status: res.status || 503,
        offline: true,
        error: '当前为纯静态预览或离线模式，未检测到后端 API 服务',
      };
    }
    const parsed = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error:
          (typeof parsed.error === 'string' && parsed.error) ||
          `上传失败 (HTTP ${res.status})`,
      };
    }
    return {
      ok: true,
      status: res.status,
      data: {
        url: String(parsed.url ?? ''),
        kind: parsed.kind === 'audio' ? 'audio' : 'image',
        filename: String(parsed.filename ?? ''),
        size: Number(parsed.size ?? 0),
      },
    };
  } catch {
    return {
      ok: false,
      status: 0,
      offline: true,
      error: '无法连接后端服务，当前处于离线本地模式',
    };
  }
}

export async function fetchCustomQuestionsApi(
  token?: string | null
): Promise<ApiResponse<{ readonly questions: readonly QuestionItem[] }>> {
  const res = await requestJson<{ readonly questions?: readonly unknown[] }>(
    '/api/questions/custom',
    { method: 'GET', token }
  );
  if (!res.ok) return res;
  const list = Array.isArray(res.data.questions) ? res.data.questions : [];
  const questions = list
    .map(normalizeBackendQuestion)
    .filter((q): q is QuestionItem => q !== null);
  return {
    ok: true,
    status: res.status,
    data: { questions },
  };
}

export async function createCustomQuestionsApi(
  items: readonly QuestionItem[],
  isPublic = true,
  token?: string | null
): Promise<ApiResponse<{ readonly items: readonly QuestionItem[] }>> {
  const payloadItems = items.map((q) => ({
    ...q,
    isPublic: q.isPublic ?? isPublic,
  }));

  const res = await requestJson<{
    readonly items?: readonly unknown[];
    readonly item?: unknown;
  }>('/api/questions/custom', {
    method: 'POST',
    token,
    body:
      payloadItems.length === 1
        ? payloadItems[0]
        : { items: payloadItems },
  });

  if (!res.ok) return res;
  const rawList = Array.isArray(res.data.items)
    ? res.data.items
    : res.data.item
      ? [res.data.item]
      : [];
  const normalized = rawList
    .map(normalizeBackendQuestion)
    .filter((q): q is QuestionItem => q !== null);

  return {
    ok: true,
    status: res.status,
    data: { items: normalized },
  };
}

export async function updateCustomQuestionApi(
  id: string,
  item: QuestionItem,
  isPublic?: boolean,
  token?: string | null
): Promise<ApiResponse<{ readonly item: QuestionItem }>> {
  const res = await requestJson<{ readonly item?: unknown }>(
    `/api/questions/custom/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      token,
      body: {
        ...item,
        isPublic: isPublic ?? item.isPublic ?? true,
      },
    }
  );
  if (!res.ok) return res;
  const normalized = normalizeBackendQuestion(res.data.item);
  if (!normalized) {
    return { ok: false, status: 500, error: '题目更新响应数据异常' };
  }
  return {
    ok: true,
    status: res.status,
    data: { item: normalized },
  };
}

export async function deleteCustomQuestionApi(
  id: string,
  token?: string | null
): Promise<ApiResponse<{ readonly ok: boolean }>> {
  return requestJson<{ readonly ok: boolean }>(
    `/api/questions/custom/${encodeURIComponent(id)}`,
    { method: 'DELETE', token }
  );
}

export async function fetchAdminOverviewApi(
  token?: string | null
): Promise<ApiResponse<AdminOverview>> {
  const res = await requestJson<Record<string, unknown>>('/api/admin/overview', {
    method: 'GET',
    token,
  });
  if (!res.ok) return res;
  return {
    ok: true,
    status: res.status,
    data: {
      totalUsers:
        res.data.totalUsers === null || res.data.totalUsers === undefined
          ? null
          : Number(res.data.totalUsers),
      totalCustomQuestions: Number(res.data.totalCustomQuestions ?? 0),
      totalRecords:
        res.data.totalRecords === null || res.data.totalRecords === undefined
          ? null
          : Number(res.data.totalRecords),
      recentCustomCount: Number(res.data.recentCustomCount ?? 0),
      userRole: res.data.userRole ? normalizeRole(res.data.userRole) : undefined,
    },
  };
}

export async function fetchAdminUsersApi(
  token?: string | null
): Promise<ApiResponse<{ readonly users: readonly AdminUserSummary[] }>> {
  const res = await requestJson<{ readonly users?: readonly unknown[] }>(
    '/api/admin/users',
    { method: 'GET', token }
  );
  if (!res.ok) return res;
  const rawUsers = Array.isArray(res.data.users) ? res.data.users : [];
  const users = rawUsers
    .map(normalizeAdminUser)
    .filter((u): u is AdminUserSummary => u !== null);
  return {
    ok: true,
    status: res.status,
    data: { users },
  };
}

export async function updateAdminUserApi(
  userId: string,
  patch: AdminUserPatch,
  token?: string | null
): Promise<ApiResponse<{ readonly user: AdminUserSummary }>> {
  const res = await requestJson<{ readonly user?: unknown }>(
    `/api/admin/users/${encodeURIComponent(userId)}`,
    {
      method: 'PATCH',
      token,
      body: patch,
    }
  );
  if (!res.ok) return res;
  const user = normalizeAdminUser(res.data.user);
  if (!user) {
    return { ok: false, status: 500, error: '用户更新响应数据异常' };
  }
  return {
    ok: true,
    status: res.status,
    data: { user },
  };
}

export interface MediaUploadResponse {
  readonly ok: boolean;
  readonly url?: string;
  readonly kind?: 'image' | 'audio';
  readonly size?: number;
  readonly filename?: string;
  readonly error?: string;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error('读取文件失败'));
    reader.readAsDataURL(file);
  });
}

export async function uploadMediaApi(
  token: string,
  file: File
): Promise<MediaUploadResponse> {
  try {
    const dataBase64 = await readFileAsBase64(file);
    const res = await requestJson<{
      readonly url: string;
      readonly kind: 'image' | 'audio';
      readonly size: number;
      readonly filename: string;
    }>('/api/media/upload', {
      method: 'POST',
      token,
      body: {
        filename: file.name,
        mimeType: file.type || 'application/octet-stream',
        dataBase64,
      },
    });
    if (!res.ok) {
      return { ok: false, error: res.error };
    }
    return {
      ok: true,
      url: res.data.url,
      kind: res.data.kind,
      size: res.data.size,
      filename: res.data.filename,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : '读取媒体文件失败',
    };
  }
}
