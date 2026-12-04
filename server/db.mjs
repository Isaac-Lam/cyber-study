import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { hashPasswordSync } from './auth.mjs';
import { assertStrongAdminPassword, hashPin, verifyPin } from './security.mjs';
import {
  backfillTablesIfEmpty,
  ensureRecordsSchema,
} from './userRecords.mjs';

export function parseStrictInt(value) {
  if (typeof value === 'boolean' || value === null || value === undefined || value === '') {
    return NaN;
  }
  const num = Number(value);
  return Number.isInteger(num) ? num : NaN;
}

const FREEPEP_REPO_URL = 'https://github.com/siknet/FreePEP';
const PEP_READER_BASE_URL = 'https://book.pep.com.cn';

export const VALID_SUBJECTS = [
  'chinese',
  'math',
  'english',
  'morality',
  'science',
  'history',
  'geography',
  'biology',
  'physics',
  'chemistry',
];

const GRADE_LABELS = {
  1: '一年级',
  2: '二年级',
  3: '三年级',
  4: '四年级',
  5: '五年级',
  6: '六年级',
  7: '七年级',
  8: '八年级',
  9: '九年级',
};

const SUBJECT_DEFAULTS = {
  chinese: {
    name: '语文',
    editionName: '统编/人教版',
    dir: '语文/统编版',
    defaultTag: 'CH-READ-CENTRAL',
  },
  math: {
    name: '数学',
    editionName: '人教版',
    dir: '数学/人教版',
    defaultTag: 'MA-CALC-MULT-DIV',
  },
  english: {
    name: '英语',
    editionName: '人教版PEP（三年级起点）',
    dir: '英语/人教版',
    defaultTag: 'EN-ORAL-GREETING',
  },
  morality: {
    name: '道德与法治',
    editionName: '统编/人教版',
    dir: '道德与法治/统编版',
    defaultTag: 'MO-CIVIC-RULE',
  },
  science: {
    name: '科学',
    editionName: '人教版',
    dir: '科学/人教版',
    defaultTag: 'SC-LIFE-OBSERVE',
  },
  history: {
    name: '历史',
    editionName: '统编/人教版',
    dir: '历史/统编版',
    defaultTag: 'HI-ANCIENT-DYNASTY',
  },
  geography: {
    name: '地理',
    editionName: '人教版',
    dir: '地理/人教版',
    defaultTag: 'GE-EARTH-MAP',
  },
  biology: {
    name: '生物学',
    editionName: '人教版',
    dir: '生物学/人教版',
    defaultTag: 'BI-CELL-STRUCTURE',
  },
  physics: {
    name: '物理',
    editionName: '人教版',
    dir: '物理/人教版',
    defaultTag: 'PH-CIRCUIT-OHM',
  },
  chemistry: {
    name: '化学',
    editionName: '人教版',
    dir: '化学/人教版',
    defaultTag: 'CM-REACTION-EQ',
  },
};

export function getTodayKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function buildFreePepReaderUrl(bookId) {
  const id = String(bookId || '').trim();
  return id ? `${PEP_READER_BASE_URL}/${encodeURIComponent(id)}/` : FREEPEP_REPO_URL;
}

const WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function buildRecentDateSlotLabels(todayKey = getTodayKey()) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(todayKey);
  const now = new Date();
  const baseMs = m
    ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    : Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const slots = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(baseMs - offset * 86_400_000);
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    slots.push({
      dateLabel: `${mm}-${dd}`,
      dayLabel: WEEKDAY_LABELS[d.getUTCDay()],
    });
  }
  return slots;
}

export function createEmptyWeeklyTrend(todayKey = getTodayKey()) {
  return buildRecentDateSlotLabels(todayKey).map(({ dateLabel, dayLabel }) => ({
    dateLabel,
    dayLabel,
    chinese: 0,
    math: 0,
    english: 0,
    morality: 0,
    science: 0,
    history: 0,
    geography: 0,
    biology: 0,
    physics: 0,
    chemistry: 0,
    overall: 0,
    count: 0,
  }));
}

export function createDefaultParentSettings(grade = 3) {
  return {
    pinEnabled: false,
    /** @type {string | null} scrypt hash; never sent to clients */
    pinHash: null,
    lockGrade: false,
    defaultGrade: grade,
    lockDifficulty: false,
    defaultDifficulty: 'standard',
    dailyGoalCount: 20,
  };
}

/**
 * Strip secrets before returning parentSettings to any client.
 * @param {Record<string, unknown> | null | undefined} settings
 */
export function sanitizeParentSettingsForClient(settings) {
  const base = settings && typeof settings === 'object' ? settings : {};
  const pinHash =
    typeof base.pinHash === 'string' && base.pinHash.includes(':')
      ? base.pinHash
      : null;
  return {
    pinEnabled: Boolean(base.pinEnabled),
    pinSet: Boolean(pinHash),
    lockGrade: Boolean(base.lockGrade),
    defaultGrade:
      Number.isInteger(base.defaultGrade) && base.defaultGrade >= 1 && base.defaultGrade <= 6
        ? base.defaultGrade
        : 3,
    lockDifficulty: Boolean(base.lockDifficulty),
    defaultDifficulty: ['basic', 'standard', 'advanced'].includes(base.defaultDifficulty)
      ? base.defaultDifficulty
      : 'standard',
    dailyGoalCount: [10, 15, 20, 30].includes(base.dailyGoalCount)
      ? base.dailyGoalCount
      : 20,
  };
}

/**
 * Prepare full user state for API responses (no PIN secrets).
 * @param {ReturnType<typeof createDefaultState>} state
 */
export function sanitizeStateForClient(state) {
  return {
    ...state,
    parentSettings: sanitizeParentSettingsForClient(state.parentSettings),
    revision: Number.isInteger(state.revision) ? state.revision : Number(state.revision) || 0,
    updatedAt: typeof state.updatedAt === 'string' ? state.updatedAt : null,
  };
}

export function createDefaultState(grade = 3) {
  const today = getTodayKey();
  return {
    streakDays: 0,
    todayAnsweredCount: 0,
    lastPracticeDate: today,
    parentSettings: createDefaultParentSettings(grade),
    records: [],
    mistakes: [],
    weeklyTrend: createEmptyWeeklyTrend(today),
    revision: 0,
    updatedAt: null,
  };
}

/**
 * Normalize parent settings for persistence. PIN plaintext is never kept:
 * use `pinHash` internally; accept one-shot `pin` / `newPin` only via
 * {@link applyParentPinUpdate} (async).
 */
export function normalizeParentSettings(raw, fallbackGrade = 3, existing = null) {
  const base = existing || createDefaultParentSettings(fallbackGrade);
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw;
  const allowedGoals = [10, 15, 20, 30];
  const allowedDiffs = ['basic', 'standard', 'advanced'];

  const nextDefaultGrade = parseStrictInt(obj.defaultGrade);
  const nextDailyGoal = parseStrictInt(obj.dailyGoalCount);

  let pinHash =
    typeof base.pinHash === 'string' && base.pinHash.includes(':')
      ? base.pinHash
      : null;

  // Migrate legacy plaintext pin fields still sitting in SQLite state_json.
  if (!pinHash && typeof obj.pinHash === 'string' && obj.pinHash.includes(':')) {
    pinHash = obj.pinHash;
  }

  return {
    pinEnabled:
      typeof obj.pinEnabled === 'boolean' ? obj.pinEnabled : Boolean(base.pinEnabled),
    pinHash,
    lockGrade:
      typeof obj.lockGrade === 'boolean' ? obj.lockGrade : base.lockGrade,
    defaultGrade:
      Number.isInteger(nextDefaultGrade) && nextDefaultGrade >= 1 && nextDefaultGrade <= 9
        ? nextDefaultGrade
        : base.defaultGrade,
    lockDifficulty:
      typeof obj.lockDifficulty === 'boolean'
        ? obj.lockDifficulty
        : base.lockDifficulty,
    defaultDifficulty: allowedDiffs.includes(obj.defaultDifficulty)
      ? obj.defaultDifficulty
      : base.defaultDifficulty,
    dailyGoalCount: allowedGoals.includes(nextDailyGoal)
      ? nextDailyGoal
      : base.dailyGoalCount,
  };
}

/**
 * Apply optional PIN change from an authenticated request body.
 * Accepts `newPin` (preferred) or legacy `pin` when it is exactly 4 digits.
 * @param {ReturnType<typeof createDefaultParentSettings>} settings
 * @param {Record<string, unknown>} raw
 */
export async function applyParentPinUpdate(settings, raw) {
  const next = { ...settings };
  const candidate =
    typeof raw.newPin === 'string'
      ? raw.newPin.trim()
      : typeof raw.pin === 'string' && /^\d{4}$/.test(raw.pin.trim())
        ? raw.pin.trim()
        : null;

  if (candidate !== null) {
    if (!/^\d{4}$/.test(candidate)) {
      return { ok: false, error: '家长守护 PIN 码必须为 4 位数字' };
    }
    next.pinHash = await hashPin(candidate);
  }

  // Drop any leftover plaintext if present on disk from older builds.
  delete next.pin;

  // Migrate legacy plaintext stored on the existing settings object.
  if (
    !next.pinHash &&
    typeof settings.pin === 'string' &&
    /^\d{4}$/.test(settings.pin)
  ) {
    next.pinHash = await hashPin(settings.pin);
  }

  return { ok: true, data: next };
}

/**
 * @param {string} pin
 * @param {ReturnType<typeof createDefaultParentSettings>} settings
 */
export async function verifyParentPin(pin, settings) {
  if (!settings?.pinEnabled) {
    return { ok: true, unlocked: true, reason: 'pin-disabled' };
  }
  // Migrate-on-verify for legacy plaintext.
  if (typeof settings.pin === 'string' && /^\d{4}$/.test(settings.pin) && !settings.pinHash) {
    const match = pin === settings.pin;
    return { ok: match, unlocked: match, reason: match ? 'legacy-plain' : 'mismatch' };
  }
  if (!settings.pinHash) {
    // Enabled but never set: treat default as unset → require set-pin first.
    return { ok: false, unlocked: false, reason: 'pin-not-set' };
  }
  const match = await verifyPin(pin, settings.pinHash);
  return { ok: match, unlocked: match, reason: match ? 'hash' : 'mismatch' };
}

export function parseUserState(rawJson, fallbackGrade = 3) {
  const base = createDefaultState(fallbackGrade);
  if (!rawJson || typeof rawJson !== 'string') return base;
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object') return base;
    const rawParent =
      parsed.parentSettings && typeof parsed.parentSettings === 'object'
        ? { ...parsed.parentSettings }
        : {};
    // Preserve legacy plaintext briefly for migrate-on-write / verify.
    const legacyPin =
      typeof rawParent.pin === 'string' && /^\d{4}$/.test(rawParent.pin.trim())
        ? rawParent.pin.trim()
        : null;
    const parentSettings = normalizeParentSettings(rawParent, fallbackGrade);
    if (legacyPin && !parentSettings.pinHash) {
      parentSettings.pin = legacyPin;
    }
    return {
      streakDays:
        Number.isInteger(parsed.streakDays) && parsed.streakDays >= 0
          ? parsed.streakDays
          : base.streakDays,
      todayAnsweredCount:
        Number.isInteger(parsed.todayAnsweredCount) && parsed.todayAnsweredCount >= 0
          ? parsed.todayAnsweredCount
          : base.todayAnsweredCount,
      lastPracticeDate:
        typeof parsed.lastPracticeDate === 'string' && parsed.lastPracticeDate
          ? parsed.lastPracticeDate
          : base.lastPracticeDate,
      parentSettings,
      records: Array.isArray(parsed.records) ? parsed.records : [],
      mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes : [],
      weeklyTrend:
        Array.isArray(parsed.weeklyTrend) && parsed.weeklyTrend.length > 0
          ? parsed.weeklyTrend
          : base.weeklyTrend,
      revision:
        Number.isInteger(parsed.revision) && parsed.revision >= 0
          ? parsed.revision
          : Number(parsed.revision) >= 0
            ? Number(parsed.revision)
            : base.revision,
      updatedAt:
        typeof parsed.updatedAt === 'string' ? parsed.updatedAt : base.updatedAt,
    };
  } catch {
    return base;
  }
}

export function toPublicUser(row) {
  return {
    id: row.id,
    username: row.username,
    name: row.name,
    grade: Number(row.grade),
    role: row.role,
    avatarEmoji: row.avatar_emoji,
    disabled: Boolean(row.disabled),
    createdAt: row.created_at,
    isAuthenticated: true,
  };
}

export function toAdminUserSummary(row) {
  const hasCounts =
    row.record_count !== undefined &&
    row.record_count !== null &&
    row.mistake_count !== undefined &&
    row.mistake_count !== null;
  const state = hasCounts ? null : parseUserState(row.state_json, Number(row.grade) || 3);
  return {
    id: row.id,
    username: row.username,
    name: row.name,
    grade: Number(row.grade),
    role: row.role,
    avatarEmoji: row.avatar_emoji,
    disabled: Boolean(row.disabled),
    createdAt: row.created_at,
    recordCount: hasCounts ? Number(row.record_count) : state.records.length,
    mistakeCount: hasCounts ? Number(row.mistake_count) : state.mistakes.length,
  };
}

export function rowToCustomQuestion(row) {
  let options;
  if (row.options_json) {
    try {
      const parsed = JSON.parse(row.options_json);
      if (Array.isArray(parsed)) options = parsed;
    } catch {
      options = undefined;
    }
  }

  let acceptedAnswers;
  if (row.accepted_answers_json) {
    try {
      const parsed = JSON.parse(row.accepted_answers_json);
      if (Array.isArray(parsed)) acceptedAnswers = parsed;
    } catch {
      acceptedAnswers = undefined;
    }
  }

  let explanation = {
    keyPointHint: '',
    stepByStep: '',
    dailyExample: '',
  };
  try {
    const parsedExp = JSON.parse(row.explanation_json);
    if (parsedExp && typeof parsedExp === 'object') {
      explanation = {
        keyPointHint: String(parsedExp.keyPointHint || ''),
        stepByStep: String(parsedExp.stepByStep || ''),
        dailyExample: String(parsedExp.dailyExample || ''),
      };
    }
  } catch {
    // fallback handled above
  }

  return {
    id: row.id,
    createdBy: row.created_by,
    createdByName: row.created_by_name,
    isPublic: Boolean(row.is_public),
    isCustom: true,
    grade: Number(row.grade),
    semester: row.semester,
    subject: row.subject,
    unitId: row.unit_id,
    unitTitle: row.unit_title,
    editionName: row.edition_name,
    volumeLabel: row.volume_label,
    pageRange: row.page_range,
    textbookPdfPath: row.textbook_pdf_path,
    freePepBookId: row.freepep_book_id || '',
    freePepReaderUrl: row.freepep_reader_url || FREEPEP_REPO_URL,
    difficulty: row.difficulty,
    type: row.type,
    stem: row.stem,
    ...(options ? { options } : {}),
    answer: row.answer,
    ...(acceptedAnswers ? { acceptedAnswers } : {}),
    explanation,
    knowledgeTag: row.knowledge_tag,
    ...(row.image_url ? { imageUrl: row.image_url } : {}),
    ...(row.image_caption ? { imageCaption: row.image_caption } : {}),
    ...(row.svg_preset ? { svgPreset: row.svg_preset } : {}),
    ...(row.audio_url ? { audioUrl: row.audio_url } : {}),
    ...(row.listening_text ? { listeningText: row.listening_text } : {}),
    ...(row.speaking_target ? { speakingTarget: row.speaking_target } : {}),
    ...(row.speaking_phonetic ? { speakingPhonetic: row.speaking_phonetic } : {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function validateMediaUrl(raw, allowDataImage) {
  const val = String(raw || '').trim();
  if (!val) return { ok: true, value: null };
  if (val.startsWith('/api/media/') || /^https?:\/\//i.test(val)) {
    return { ok: true, value: val };
  }
  if (allowDataImage && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(val)) {
    return { ok: true, value: val };
  }
  return { ok: false, error: '媒体链接格式不合法，仅支持 /api/media/、http(s):// 或图片 Data URL' };
}

/**
 * Validate and normalize incoming custom question payloads for POST/PUT.
 * @param {Record<string, unknown>} raw
 * @param {Record<string, unknown> | null} existingRow
 * @param {{ defaultPublic?: boolean }} [opts]
 * @returns {{ ok: true, data: Record<string, unknown> } | { ok: false, error: string }}
 */
export function normalizeCustomQuestionInput(raw, existingRow = null, opts = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: '题目数据格式不正确' };
  }

  const gradeRaw =
    raw.grade !== undefined ? parseStrictInt(raw.grade) : existingRow?.grade ?? 3;
  if (!Number.isInteger(gradeRaw) || gradeRaw < 1 || gradeRaw > 9) {
    return { ok: false, error: '年级必须是 1 至 9 的整数' };
  }

  const semester =
    raw.semester !== undefined ? String(raw.semester).trim() : existingRow?.semester ?? 'upper';
  if (semester !== 'upper' && semester !== 'lower') {
    return { ok: false, error: '学期必须为 upper 或 lower' };
  }

  const subject =
    raw.subject !== undefined ? String(raw.subject).trim() : existingRow?.subject ?? 'math';
  if (!VALID_SUBJECTS.includes(subject)) {
    return { ok: false, error: `学科必须为 ${VALID_SUBJECTS.join('、')} 之一` };
  }

  const difficulty =
    raw.difficulty !== undefined
      ? String(raw.difficulty).trim()
      : existingRow?.difficulty ?? 'standard';
  if (!['basic', 'standard', 'advanced'].includes(difficulty)) {
    return { ok: false, error: '难度必须为 basic、standard 或 advanced' };
  }

  const type = raw.type !== undefined ? String(raw.type).trim() : existingRow?.type ?? 'single';
  if (!['single', 'boolean', 'fill', 'listening', 'speaking'].includes(type)) {
    return { ok: false, error: '题型必须为 single、boolean、fill、listening 或 speaking' };
  }

  const rawImageUrl =
    raw.imageUrl !== undefined
      ? raw.imageUrl
      : raw.image_url !== undefined
        ? raw.image_url
        : existingRow?.image_url ?? '';
  const imageCheck = validateMediaUrl(rawImageUrl, true);
  if (!imageCheck.ok) {
    return { ok: false, error: imageCheck.error };
  }
  const imageUrl = imageCheck.value;

  const rawAudioUrl =
    raw.audioUrl !== undefined
      ? raw.audioUrl
      : raw.audio_url !== undefined
        ? raw.audio_url
        : existingRow?.audio_url ?? '';
  const audioCheck = validateMediaUrl(rawAudioUrl, false);
  if (!audioCheck.ok) {
    return { ok: false, error: audioCheck.error };
  }
  const audioUrl = audioCheck.value;

  const imageCaption =
    String(
      raw.imageCaption !== undefined
        ? raw.imageCaption ?? ''
        : raw.image_caption !== undefined
          ? raw.image_caption ?? ''
          : existingRow?.image_caption ?? ''
    ).trim() || null;

  const svgPreset =
    String(
      raw.svgPreset !== undefined
        ? raw.svgPreset ?? ''
        : raw.svg_preset !== undefined
          ? raw.svg_preset ?? ''
          : existingRow?.svg_preset ?? ''
    ).trim() || null;

  const listeningText =
    String(
      raw.listeningText !== undefined
        ? raw.listeningText ?? ''
        : raw.listening_text !== undefined
          ? raw.listening_text ?? ''
          : existingRow?.listening_text ?? ''
    ).trim() || null;

  const rawSpeakingTarget =
    raw.speakingTarget !== undefined
      ? raw.speakingTarget ?? ''
      : raw.speaking_target !== undefined
        ? raw.speaking_target ?? ''
        : existingRow?.speaking_target ?? '';
  let speakingTarget = String(rawSpeakingTarget).trim() || null;

  const speakingPhonetic =
    String(
      raw.speakingPhonetic !== undefined
        ? raw.speakingPhonetic ?? ''
        : raw.speaking_phonetic !== undefined
          ? raw.speaking_phonetic ?? ''
          : existingRow?.speaking_phonetic ?? ''
    ).trim() || null;

  const stem = String(raw.stem !== undefined ? raw.stem : existingRow?.stem ?? '').trim();
  let answer = String(raw.answer !== undefined ? raw.answer : existingRow?.answer ?? '').trim();

  if (type === 'speaking') {
    speakingTarget = speakingTarget || answer || null;
    if (!stem || !speakingTarget) {
      return { ok: false, error: '跟读题的题干（stem）与跟读目标句（speakingTarget）不能为空' };
    }
    answer = speakingTarget;
  } else if (!stem || !answer) {
    return { ok: false, error: '题干（stem）与参考答案（answer）不能为空' };
  }

  if (type === 'listening' && !listeningText && !audioUrl) {
    return { ok: false, error: '听力题必须提供听力原文（listeningText）或音频地址（audioUrl）' };
  }

  let options = null;
  if (type === 'boolean') {
    options = ['正确', '错误'];
  } else if (type === 'single' || type === 'listening') {
    let rawOptions = raw.options;
    if (rawOptions === undefined && existingRow?.options_json) {
      try {
        rawOptions = JSON.parse(existingRow.options_json);
      } catch {
        rawOptions = [];
      }
    }
    const cleaned = Array.isArray(rawOptions)
      ? rawOptions.map((o) => String(o ?? '').trim()).filter(Boolean)
      : [];
    if (type === 'single') {
      if (cleaned.length < 2) {
        return { ok: false, error: '单选题至少需要提供 2 个有效选项' };
      }
      if (!cleaned.includes(answer)) {
        return { ok: false, error: '单选题的参考答案必须与选项之一完全一致' };
      }
      options = cleaned;
    } else if (cleaned.length >= 2) {
      if (!cleaned.includes(answer)) {
        return { ok: false, error: '听力选择题的参考答案必须与选项之一完全一致' };
      }
      options = cleaned;
    }
  }

  let acceptedAnswers = null;
  if (raw.acceptedAnswers !== undefined) {
    if (Array.isArray(raw.acceptedAnswers)) {
      const cleanedAcc = raw.acceptedAnswers.map((a) => String(a ?? '').trim()).filter(Boolean);
      if (cleanedAcc.length > 0) acceptedAnswers = cleanedAcc;
    }
  } else if (existingRow?.accepted_answers_json) {
    try {
      const parsedAcc = JSON.parse(existingRow.accepted_answers_json);
      if (Array.isArray(parsedAcc) && parsedAcc.length > 0) acceptedAnswers = parsedAcc;
    } catch {
      acceptedAnswers = null;
    }
  }

  const subjectMeta = SUBJECT_DEFAULTS[subject];
  const gradeLabel = GRADE_LABELS[gradeRaw];
  const semesterLabel = semester === 'upper' ? '上册' : '下册';
  const unitId = String(
    raw.unitId !== undefined ? raw.unitId : existingRow?.unit_id ?? `g${gradeRaw}-${semester}-${subject}-u1`
  ).trim();
  const unitTitle = String(
    raw.unitTitle !== undefined ? raw.unitTitle : existingRow?.unit_title ?? `${gradeLabel}${semesterLabel}同步单元`
  ).trim();
  const editionName = String(
    raw.editionName !== undefined
      ? raw.editionName
      : existingRow?.edition_name ??
        (subject === 'english' && gradeRaw >= 7 ? '人教版（Go for it!）' : subjectMeta.editionName)
  ).trim();
  const volumeLabel = String(
    raw.volumeLabel !== undefined
      ? raw.volumeLabel
      : existingRow?.volume_label ?? `${gradeLabel}${semesterLabel}`
  ).trim();
  const pageRange = String(
    raw.pageRange !== undefined ? raw.pageRange : existingRow?.page_range ?? 'p.1-12'
  ).trim();

  const stageLabel = gradeRaw <= 6 ? '小学' : '初中';
  const defaultPdfPath = `${stageLabel}/${subjectMeta.dir}/义务教育教科书·${subjectMeta.name}${volumeLabel}.pdf`;
  const textbookPdfPath = String(
    raw.textbookPdfPath !== undefined
      ? raw.textbookPdfPath
      : existingRow?.textbook_pdf_path ?? defaultPdfPath
  ).trim();
  const freePepBookId = String(
    raw.freePepBookId !== undefined
      ? raw.freePepBookId
      : raw.freepepBookId !== undefined
        ? raw.freepepBookId
        : raw.freepep_book_id !== undefined
          ? raw.freepep_book_id
          : existingRow?.freepep_book_id ?? ''
  ).trim();
  const freePepReaderUrl = String(
    raw.freePepReaderUrl !== undefined
      ? raw.freePepReaderUrl
      : raw.freepepReaderUrl !== undefined
        ? raw.freepepReaderUrl
        : raw.freepep_reader_url !== undefined
          ? raw.freepep_reader_url
          : existingRow?.freepep_reader_url ?? buildFreePepReaderUrl(freePepBookId)
  ).trim();

  const knowledgeTag = String(
    raw.knowledgeTag !== undefined
      ? raw.knowledgeTag
      : existingRow?.knowledge_tag ?? subjectMeta.defaultTag
  ).trim();

  let existingExp = null;
  if (existingRow?.explanation_json) {
    try {
      existingExp = JSON.parse(existingRow.explanation_json);
    } catch {
      existingExp = null;
    }
  }
  const rawExp = raw.explanation;
  let explanation;
  if (rawExp && typeof rawExp === 'object' && !Array.isArray(rawExp)) {
    explanation = {
      keyPointHint:
        String(rawExp.keyPointHint ?? '').trim() ||
        `本题重点考查【${knowledgeTag}】，结合课本对应章节思考更清晰。`,
      stepByStep:
        String(rawExp.stepByStep ?? '').trim() || '对照题干条件一步步梳理思路即可得出答案。',
      dailyExample:
        String(rawExp.dailyExample ?? '').trim() ||
        '试着在日常生活中找一个类似小场景，讲给爸爸妈妈听！',
    };
  } else if (typeof rawExp === 'string' && rawExp.trim()) {
    explanation = {
      keyPointHint: `本题重点考查【${knowledgeTag}】，先抓核心关键词再作答。`,
      stepByStep: rawExp.trim(),
      dailyExample: '试着把这道题的方法用到平时作业与生活场景中！',
    };
  } else if (existingExp) {
    explanation = existingExp;
  } else {
    explanation = {
      keyPointHint: `本题重点考查【${knowledgeTag}】，紧扣人教版同步教材知识点。`,
      stepByStep: '审清题意条件，逐步验证答案即可顺利做对。',
      dailyExample: '结合身边日常场景多练一两道同类题，印象更深刻！',
    };
  }

  const isPublic =
    raw.isPublic !== undefined
      ? Boolean(raw.isPublic)
      : opts.defaultPublic !== undefined
        ? Boolean(opts.defaultPublic)
        : existingRow
          ? Boolean(existingRow.is_public)
          : true;

  return {
    ok: true,
    data: {
      is_public: isPublic ? 1 : 0,
      grade: gradeRaw,
      semester,
      subject,
      unit_id: unitId,
      unit_title: unitTitle,
      edition_name: editionName,
      volume_label: volumeLabel,
      page_range: pageRange,
      textbook_pdf_path: textbookPdfPath,
      freepep_book_id: freePepBookId,
      freepep_reader_url: freePepReaderUrl,
      difficulty,
      type,
      stem,
      options_json: options ? JSON.stringify(options) : null,
      answer,
      accepted_answers_json: acceptedAnswers ? JSON.stringify(acceptedAnswers) : null,
      explanation_json: JSON.stringify(explanation),
      knowledge_tag: knowledgeTag,
      image_url: imageUrl,
      image_caption: imageCaption,
      svg_preset: svgPreset,
      audio_url: audioUrl,
      listening_text: listeningText,
      speaking_target: speakingTarget,
      speaking_phonetic: speakingPhonetic,
    },
  };
}

function buildXiaomanSampleState() {
  const today = getTodayKey();
  const qMath1 = {
    id: 'g3-upper-math-u1-q1',
    grade: 3,
    semester: 'upper',
    subject: 'math',
    unitId: 'g3-upper-math-u1',
    unitTitle: '第1单元 时、分、秒',
    editionName: '人教版',
    volumeLabel: '三年级上册',
    pageRange: 'p.2-8',
    textbookPdfPath: '小学/数学/人教版/义务教育教科书·数学三年级上册.pdf#page=2-8',
    freePepBookId: '1211001301146',
    freePepReaderUrl: buildFreePepReaderUrl('1211001301146'),
    type: 'single',
    difficulty: 'basic',
    stem: '时间单位换算：2 分 15 秒 = ？ 秒。',
    options: ['A. 215', 'B. 135', 'C. 125', 'D. 195'],
    answer: 'B. 135',
    explanation: {
      keyPointHint:
        '本题重点考查【时分秒与年月日换算】（60 进制时间换算）。时间单位是 60 进制：1 时 = 60 分，1 分 = 60 秒，千万别当成 100！',
      stepByStep: '1 分 = 60 秒（不是 100 秒哦！），2 × 60 + 15 = 135 秒！',
      dailyExample:
        '坐广州地铁算通勤时间，或者看动画片倒计时，满 60 秒进 1 分、满 60 分进 1 小时，出门再也不迟到！',
    },
    knowledgeTag: 'MA-UNIT-TIME',
  };

  const qMath2 = {
    id: 'g3-upper-math-u2-q2',
    grade: 3,
    semester: 'upper',
    subject: 'math',
    unitId: 'g3-upper-math-u2',
    unitTitle: '第2单元 万以内的加法和减法（一）',
    editionName: '人教版',
    volumeLabel: '三年级上册',
    pageRange: 'p.9-20',
    textbookPdfPath: '小学/数学/人教版/义务教育教科书·数学三年级上册.pdf#page=9-20',
    freePepBookId: '1211001301146',
    freePepReaderUrl: buildFreePepReaderUrl('1211001301146'),
    type: 'single',
    difficulty: 'basic',
    stem: '连续退位减法专练：604 - 232 = ？',
    options: ['A. 372', 'B. 382', 'C. 362', 'D. 472'],
    answer: 'A. 372',
    explanation: {
      keyPointHint:
        '本题重点考查【万以内加减与连续退位笔算】。相同数位对齐，个位或十位不够减时要向前一位借 1 当 10。',
      stepByStep: '相同数位对齐从个位减起，哪一位不够减向前一位借 1 当 10，604 - 232 = 372！',
      dailyExample: '和爸妈逛超市算满减差价，列竖式记得点上小退位点，就不会算错啦！',
    },
    knowledgeTag: 'MA-CALC-SUB-BORROW',
  };

  const qMath3 = {
    id: 'g3-upper-math-u3-q1',
    grade: 3,
    semester: 'upper',
    subject: 'math',
    unitId: 'g3-upper-math-u3',
    unitTitle: '第3单元 测量（毫米·分米·千米·吨）',
    editionName: '人教版',
    volumeLabel: '三年级上册',
    pageRange: 'p.21-35',
    textbookPdfPath: '小学/数学/人教版/义务教育教科书·数学三年级上册.pdf#page=21-35',
    freePepBookId: '1211001301146',
    freePepReaderUrl: buildFreePepReaderUrl('1211001301146'),
    type: 'fill',
    difficulty: 'basic',
    stem: '质量单位换算：3 吨 50 千克 = ____ 千克。',
    answer: '3050',
    explanation: {
      keyPointHint:
        '本题重点考查【长度、质量与人民币单位换算】（吨与千克进率）。1 吨 = 1000 千克。',
      stepByStep: '1 吨 = 1000 千克，3 × 1000 + 50 = 3050 千克！',
      dailyExample: '去超市称水果看电子秤上的“克/千克”，货车载重看“吨”，单位感知立刻变清晰！',
    },
    knowledgeTag: 'MA-UNIT-MEASURE',
  };

  const qChinese1 = {
    id: 'g3-upper-chinese-u2-q1',
    grade: 3,
    semester: 'upper',
    subject: 'chinese',
    unitId: 'g3-upper-chinese-u2',
    unitTitle: '第二单元 古诗三首·铺满金色巴掌的水泥道·秋天的雨',
    editionName: '统编/人教版',
    volumeLabel: '三年级上册',
    pageRange: 'p.14-26',
    textbookPdfPath: '小学/语文/统编版/义务教育教科书·语文三年级上册.pdf#page=14-26',
    freePepBookId: '1211001301141',
    freePepReaderUrl: buildFreePepReaderUrl('1211001301141'),
    type: 'single',
    difficulty: 'standard',
    stem: '苏轼《赠刘景文》“一年好景君须记，最是橙黄橘绿时”描写的是哪个季节？',
    options: ['A. 深秋初冬', 'B. 早春二月', 'C. 盛夏七月', 'D. 寒冬腊月'],
    answer: 'A. 深秋初冬',
    explanation: {
      keyPointHint:
        '本题重点考查【古诗词默写与意境赏析】（古诗季节与情感）。先在脑海里画出诗句的画面，再记准关键字词。',
      stepByStep: '橙黄橘绿正是深秋初冬硕果累累的好时节，诗人以此勉励朋友乐观向上。',
      dailyExample: '周末去白云山赏秋或珠江边散步时，试着把眼前的风景配上学过的古诗念出来！',
    },
    knowledgeTag: 'CH-POEM-RECITE',
  };

  const qEnglish1 = {
    id: 'g3-upper-english-u1-q2',
    grade: 3,
    semester: 'upper',
    subject: 'english',
    unitId: 'g3-upper-english-u1',
    unitTitle: 'Module 1 Greetings (Unit 1-2 Hello & Good morning)',
    editionName: '人教版PEP（三年级起点）',
    volumeLabel: '三年级上册',
    pageRange: 'p.2-13',
    textbookPdfPath:
      '小学/英语/人教版/义务教育教科书·英语（PEP）（三年级起点）三年级上册.pdf#page=2-13',
    freePepBookId: '1211001301143',
    freePepReaderUrl: buildFreePepReaderUrl('1211001301143'),
    type: 'single',
    difficulty: 'standard',
    stem: '把好朋友 Janet 介绍给妈妈时应说：Mum, ____ is my friend, Janet.',
    options: ['A. this', 'B. it', 'C. you', 'D. I'],
    answer: 'A. this',
    explanation: {
      keyPointHint:
        '本题重点考查【日常问候与情景交际】（This is 介绍人物）。介绍他人固定用 This is...。',
      stepByStep: '介绍身边的人固定使用 “This is ...” 句型！',
      dailyExample: '把同班同学介绍给爸爸妈妈认识时，大声用英文说一句 “This is my friend!” 吧！',
    },
    knowledgeTag: 'EN-ORAL-GREETING',
  };

  return {
    streakDays: 7,
    todayAnsweredCount: 15,
    lastPracticeDate: today,
    parentSettings: createDefaultParentSettings(3),
    weeklyTrend: buildRecentDateSlotLabels(today).map((slot, idx) => {
      const seed = [
        { chinese: 88, math: 82, english: 90, overall: 86, count: 20 },
        { chinese: 92, math: 88, english: 94, overall: 91, count: 25 },
        { chinese: 85, math: 90, english: 88, overall: 88, count: 15 },
        { chinese: 95, math: 94, english: 96, overall: 95, count: 30 },
        { chinese: 90, math: 84, english: 92, overall: 88, count: 20 },
        { chinese: 100, math: 100, english: 98, overall: 99, count: 35 },
        { chinese: 94, math: 92, english: 95, overall: 94, count: 15 },
      ][idx];
      return { ...slot, ...seed };
    }),
    records: [
      {
        id: 'rec-demo-1',
        createdAt: '2026-11-29T19:20:00+08:00',
        grade: 3,
        semester: 'upper',
        subject: 'math',
        editionName: '人教版',
        volumeLabel: '三年级上册',
        unitTitles: ['第1单元 时、分、秒', '第2单元 万以内的加法和减法（一）', '第3单元 测量'],
        difficulty: 'standard',
        mode: 'sync',
        practiceMode: 'instant',
        totalCount: 3,
        correctCount: 2,
        score: 67,
        durationSeconds: 185,
        items: [
          { question: qMath1, userAnswer: qMath1.answer, isCorrect: true },
          { question: qMath2, userAnswer: 'B. 382', isCorrect: false },
          { question: qMath3, userAnswer: qMath3.answer, isCorrect: true },
        ],
      },
      {
        id: 'rec-demo-2',
        createdAt: '2026-11-28T16:40:00+08:00',
        grade: 3,
        semester: 'upper',
        subject: 'chinese',
        editionName: '统编/人教版',
        volumeLabel: '三年级上册',
        unitTitles: ['第二单元 古诗三首·铺满金色巴掌的水泥道·秋天的雨'],
        difficulty: 'standard',
        mode: 'sync',
        practiceMode: 'exam',
        totalCount: 1,
        correctCount: 1,
        score: 100,
        durationSeconds: 95,
        items: [{ question: qChinese1, userAnswer: qChinese1.answer, isCorrect: true }],
      },
    ],
    mistakes: [
      {
        questionId: qMath2.id,
        question: qMath2,
        wrongCount: 2,
        lastWrongAnswer: 'B. 382',
        lastWrongAt: '2026-11-29T19:20:00+08:00',
        mastered: false,
      },
      {
        questionId: qEnglish1.id,
        question: qEnglish1,
        wrongCount: 1,
        lastWrongAnswer: 'B. it',
        lastWrongAt: '2026-11-27T18:10:00+08:00',
        mastered: false,
      },
    ],
  };
}

function buildStarterCustomQuestions(adminId, adminName) {
  const now = new Date().toISOString();
  const rawStarters = [
    {
      id: 'starter-cq-g3-math-time',
      grade: 3,
      semester: 'upper',
      subject: 'math',
      unitId: 'g3-upper-math-u1',
      unitTitle: '第1单元 时、分、秒',
      editionName: '人教版',
      volumeLabel: '三年级上册',
      pageRange: 'p.2-8',
      textbookPdfPath: '小学/数学/人教版/义务教育教科书·数学三年级上册.pdf#page=2-8',
      freePepBookId: '1211001301146',
      difficulty: 'standard',
      type: 'single',
      stem: '小满从家步行到广州图书馆需要 18 分钟，图书馆 9:00 开门，他最晚什么时候出发刚好不迟到？',
      options: ['A. 8:32', 'B. 8:42', 'C. 8:48', 'D. 8:52'],
      answer: 'B. 8:42',
      explanation: {
        keyPointHint: '本题重点考查【时分秒与年月日换算】中的逆推经过时间。1 小时 = 60 分。',
        stepByStep: '9 时 00 分向前退 18 分钟：借 1 小时变成 8 时 60 分，60 - 18 = 42 分，所以是 8:42。',
        dailyExample: '周末搭广州地铁去图书馆或少年宫前，提前按 60 进制倒推一下出发时间吧！',
      },
      knowledgeTag: 'MA-UNIT-TIME',
    },
    {
      id: 'starter-cq-g3-chinese-poem',
      grade: 3,
      semester: 'upper',
      subject: 'chinese',
      unitId: 'g3-upper-chinese-u2',
      unitTitle: '第二单元 古诗三首·铺满金色巴掌的水泥道·秋天的雨',
      editionName: '统编/人教版',
      volumeLabel: '三年级上册',
      pageRange: 'p.14-26',
      textbookPdfPath: '小学/语文/统编版/义务教育教科书·语文三年级上册.pdf#page=14-26',
      freePepBookId: '1211001301141',
      difficulty: 'basic',
      type: 'fill',
      stem: '默写叶绍翁《夜书所见》后两句中的前一句：知有儿童挑促织，____。',
      answer: '夜深篱落一灯明',
      acceptedAnswers: ['夜深篱落一灯明', '夜深篱落一灯明。'],
      explanation: {
        keyPointHint: '本题重点考查【古诗词默写与意境赏析】，注意“篱落”（竹篱笆）的写法不要写错别字。',
        stepByStep: '“知有儿童挑促织，夜深篱落一灯明”，夜间看到篱笆旁一盏灯火亮着，猜想是孩子在捉蟋蟀。',
        dailyExample: '傍晚在小区院子里听见虫鸣时，试着背出这首写童年秋夜的小诗！',
      },
      knowledgeTag: 'CH-POEM-RECITE',
    },
    {
      id: 'starter-cq-g3-english-intro',
      grade: 3,
      semester: 'upper',
      subject: 'english',
      unitId: 'g3-upper-english-u2',
      unitTitle: 'Module 2 Introductions (Unit 3-4 This is my friend)',
      editionName: '人教版PEP（三年级起点）',
      volumeLabel: '三年级上册',
      pageRange: 'p.14-25',
      textbookPdfPath:
        '小学/英语/人教版/义务教育教科书·英语（PEP）（三年级起点）三年级上册.pdf#page=14-25',
      freePepBookId: '1211001301143',
      difficulty: 'basic',
      type: 'single',
      stem: '在小学英语课堂上，想问“她是谁？”应该这样用英语提问：',
      options: [
        'A. Who is she?',
        'B. What is your name?',
        'C. Where is she?',
        'D. How are you?',
      ],
      answer: 'A. Who is she?',
      explanation: {
        keyPointHint: '本题重点考查【疑问词与一般疑问句答语】，对人物“谁”提问用疑问词 Who。',
        stepByStep: 'Who 问“是谁”，she 表示女性“她”，合起来就是 “Who is she?”。',
        dailyExample: '翻看家庭相册或班级合影时，指着照片用 “Who is he/she?” 和同学练习对话！',
      },
      knowledgeTag: 'EN-GRAMMAR-QUESTION',
    },
    {
      id: 'starter-cq-g4-math-angle',
      grade: 4,
      semester: 'upper',
      subject: 'math',
      unitId: 'g4-upper-math-u3',
      unitTitle: '第3单元 角的度量',
      editionName: '人教版',
      volumeLabel: '四年级上册',
      pageRange: 'p.38-46',
      textbookPdfPath: '小学/数学/人教版/义务教育教科书·数学四年级上册.pdf#page=38-46',
      freePepBookId: '1211001401146',
      difficulty: 'standard',
      type: 'boolean',
      stem: '判断题：把一个 30° 的角放在 10 倍放大镜下观察，看到的角依然是 30°。',
      options: ['正确', '错误'],
      answer: '正确',
      explanation: {
        keyPointHint: '本题重点考查【平面图形周长、面积与三角形 / 角的性质】：角的大小只与两边张开的程度有关。',
        stepByStep: '放大镜只能把角的两条边画得更长、更粗，但两边张开的幅度没有改变，因此角依然是 30°。',
        dailyExample: '拿一把打开成 30° 的折扇靠近或远离眼睛看，扇骨张开的角度始终不变哦！',
      },
      knowledgeTag: 'MA-GEO-PLANE',
    },
    {
      id: 'starter-cq-g5-chinese-peanut',
      grade: 5,
      semester: 'upper',
      subject: 'chinese',
      unitId: 'g5-upper-chinese-u1',
      unitTitle: '第一单元 白鹭·落花生·桂花雨·珍珠鸟',
      editionName: '统编/人教版',
      volumeLabel: '五年级上册',
      pageRange: 'p.2-15',
      textbookPdfPath: '小学/语文/统编版/义务教育教科书·语文五年级上册.pdf#page=2-15',
      freePepBookId: '1211001501141',
      difficulty: 'standard',
      type: 'single',
      stem: '《落花生》一文中，父亲借花生的特点告诉孩子们要做怎样的人？',
      options: [
        'A. 只讲外表体面、受人夸奖的人',
        'B. 做有用的人，不讲虚荣体面',
        'C. 像桃子苹果一样挂在枝头展示自己',
        'D. 只顾着自己埋头玩耍的人',
      ],
      answer: 'B. 做有用的人，不讲虚荣体面',
      explanation: {
        keyPointHint: '本题重点考查【课文中心句与主旨理解】与“借物喻人”的写作方法。',
        stepByStep: '课文点明主旨：“人要做有用的人，不要做只讲体面，而对别人没有好处的人。”',
        dailyExample: '就像校园里默默擦黑板、整理图书角的同学，踏实帮到大家最可贵！',
      },
      knowledgeTag: 'CH-READ-CENTRAL',
    },
    {
      id: 'starter-cq-g6-english-gz',
      grade: 6,
      semester: 'upper',
      subject: 'english',
      unitId: 'g6-upper-english-u2',
      unitTitle: 'Module 2 City Life (Unit 3-4 Where are you from? Guangzhou)',
      editionName: '人教版PEP（三年级起点）',
      volumeLabel: '六年级上册',
      pageRange: 'p.14-25',
      textbookPdfPath:
        '小学/英语/人教版/义务教育教科书·英语（PEP）（三年级起点）六年级上册.pdf#page=14-25',
      freePepBookId: '1211001601143',
      difficulty: 'advanced',
      type: 'fill',
      stem: '用英语补全广州城市名片句：Guangzhou is also called the ____ City because there are flowers all year round.（填一个首字母大写的英文单词）',
      answer: 'Flower',
      acceptedAnswers: ['Flower', 'flower'],
      explanation: {
        keyPointHint: '本题重点考查【地域文化与英语表达】：广州又称“花城”（Flower City）。',
        stepByStep: '“花城”在小学高年级英语文化拓展中对应固定表达 “Flower City”，注意首字母大写。',
        dailyExample: '逛花城广场或迎春花市时，可以自豪地向外国朋友介绍 “Welcome to Guangzhou, the Flower City!”',
      },
      knowledgeTag: 'EN-CULTURE-GZ',
    },
  ];

  return rawStarters.map((item) => ({
    id: item.id,
    created_by: adminId,
    created_by_name: adminName,
    is_public: 1,
    grade: item.grade,
    semester: item.semester,
    subject: item.subject,
    unit_id: item.unitId,
    unit_title: item.unitTitle,
    edition_name: item.editionName,
    volume_label: item.volumeLabel,
    page_range: item.pageRange,
    textbook_pdf_path: item.textbookPdfPath,
    freepep_book_id: item.freePepBookId || '',
    freepep_reader_url: buildFreePepReaderUrl(item.freePepBookId),
    difficulty: item.difficulty,
    type: item.type,
    stem: item.stem,
    options_json: item.options ? JSON.stringify(item.options) : null,
    answer: item.answer,
    accepted_answers_json: item.acceptedAnswers ? JSON.stringify(item.acceptedAnswers) : null,
    explanation_json: JSON.stringify(item.explanation),
    knowledge_tag: item.knowledgeTag,
    created_at: now,
    updated_at: now,
  }));
}

function seedInitialData(db) {
  const row = db.prepare('SELECT COUNT(*) AS cnt FROM users').get();
  if (Number(row?.cnt || 0) > 0) {
    return;
  }

  const now = new Date().toISOString();
  const adminUsername = String(process.env.ADMIN_USERNAME || 'admin').trim() || 'admin';
  const adminPasswordRaw = process.env.ADMIN_PASSWORD;
  const strength = assertStrongAdminPassword(adminPasswordRaw);
  if (!strength.ok) {
    throw new Error(`[gz-study] 无法初始化管理员：${strength.error}`);
  }
  const adminPassword = String(adminPasswordRaw);
  const adminId = 'acc-admin';
  const adminName = '教研管理员';

  const insertUser = db.prepare(
    `INSERT INTO users (
       id, username, password_hash, name, grade, role, avatar_emoji, disabled, state_json, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const insertQuestion = db.prepare(
    `INSERT INTO custom_questions (
       id, created_by, created_by_name, is_public, grade, semester, subject,
       unit_id, unit_title, edition_name, volume_label, page_range,
       textbook_pdf_path, freepep_book_id, freepep_reader_url,
       difficulty, type, stem, options_json, answer, accepted_answers_json,
       explanation_json, knowledge_tag, created_at, updated_at
     ) VALUES (
       ?, ?, ?, ?, ?, ?, ?,
       ?, ?, ?, ?, ?,
       ?, ?, ?,
       ?, ?, ?, ?, ?, ?,
       ?, ?, ?, ?
     )`
  );

  const seedDemoUsers = process.env.SEED_DEMO_USERS === 'true';

  db.exec('BEGIN');
  try {
    // 1. Default Admin
    insertUser.run(
      adminId,
      adminUsername,
      hashPasswordSync(adminPassword),
      adminName,
      3,
      'admin',
      '管',
      0,
      JSON.stringify(createDefaultState(3)),
      now
    );

    if (seedDemoUsers) {
      // 2. Demo Student
      insertUser.run(
        'acc-xiaoman',
        'xiaoman',
        hashPasswordSync('123456'),
        '林小满',
        3,
        'student',
        '林',
        0,
        JSON.stringify(buildXiaomanSampleState()),
        now
      );

      // 3. Demo Parent
      insertUser.run(
        'acc-parent-lin',
        'parent_lin',
        hashPasswordSync('123456'),
        '林家长',
        3,
        'parent',
        '家',
        0,
        JSON.stringify(createDefaultState(3)),
        now
      );
    }

    // 4. Starter custom questions
    const starters = buildStarterCustomQuestions(adminId, adminName);
    for (const q of starters) {
      insertQuestion.run(
        q.id,
        q.created_by,
        q.created_by_name,
        q.is_public,
        q.grade,
        q.semester,
        q.subject,
        q.unit_id,
        q.unit_title,
        q.edition_name,
        q.volume_label,
        q.page_range,
        q.textbook_pdf_path,
        q.freepep_book_id,
        q.freepep_reader_url,
        q.difficulty,
        q.type,
        q.stem,
        q.options_json,
        q.answer,
        q.accepted_answers_json,
        q.explanation_json,
        q.knowledge_tag,
        q.created_at,
        q.updated_at
      );
    }

    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback error if transaction was already aborted
    }
    throw err;
  }
}

/**
 * Initialize SQLite database, create tables/indexes, and seed starter data on empty DB.
 * @param {string} [customDbPath]
 * @returns {{ db: DatabaseSync, dbPath: string }}
 */
export function initDatabase(customDbPath) {
  const dbPath =
    customDbPath ||
    process.env.DB_PATH ||
    path.resolve(process.cwd(), 'data/gz-study.db');

  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  try {
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA synchronous = NORMAL;');
  } catch {
    // Ignore WAL failure for in-memory DBs
  }
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      grade INTEGER NOT NULL DEFAULT 3 CHECK (grade BETWEEN 1 AND 9),
      role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'parent', 'admin')),
      avatar_emoji TEXT NOT NULL DEFAULT '学',
      disabled INTEGER NOT NULL DEFAULT 0,
      state_json TEXT NOT NULL,
      revision INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_nocase
      ON users(LOWER(username));

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

    CREATE TABLE IF NOT EXISTS custom_questions (
      id TEXT PRIMARY KEY,
      created_by TEXT NOT NULL,
      created_by_name TEXT NOT NULL,
      is_public INTEGER NOT NULL DEFAULT 1,
      grade INTEGER NOT NULL CHECK (grade BETWEEN 1 AND 9),
      semester TEXT NOT NULL CHECK (semester IN ('upper', 'lower')),
      subject TEXT NOT NULL CHECK (subject IN ('chinese', 'math', 'english', 'morality', 'science', 'history', 'geography', 'biology', 'physics', 'chemistry')),
      unit_id TEXT NOT NULL,
      unit_title TEXT NOT NULL,
      edition_name TEXT NOT NULL,
      volume_label TEXT NOT NULL,
      page_range TEXT NOT NULL,
      textbook_pdf_path TEXT NOT NULL,
      freepep_book_id TEXT NOT NULL DEFAULT '',
      freepep_reader_url TEXT NOT NULL DEFAULT '',
      difficulty TEXT NOT NULL CHECK (difficulty IN ('basic', 'standard', 'advanced')),
      type TEXT NOT NULL CHECK (type IN ('single', 'boolean', 'fill', 'listening', 'speaking')),
      stem TEXT NOT NULL,
      options_json TEXT,
      answer TEXT NOT NULL,
      accepted_answers_json TEXT,
      explanation_json TEXT NOT NULL,
      knowledge_tag TEXT NOT NULL,
      image_url TEXT,
      image_caption TEXT,
      svg_preset TEXT,
      audio_url TEXT,
      listening_text TEXT,
      speaking_target TEXT,
      speaking_phonetic TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_custom_questions_visibility
      ON custom_questions(is_public, created_by);
    CREATE INDEX IF NOT EXISTS idx_custom_questions_filter
      ON custom_questions(grade, semester, subject);

    CREATE TABLE IF NOT EXISTS media_files (
      filename TEXT PRIMARY KEY,
      created_by TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      byte_size INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_media_files_created_by
      ON media_files(created_by);
  `);

  migrateUsersSchema(db);
  migrateCustomQuestionsSchema(db);
  ensureRecordsSchema(db);
  seedInitialData(db);
  backfillAllUsersRecordTables(db);

  return { db, dbPath };
}

/**
 * @param {import('node:sqlite').DatabaseSync} db
 */
function backfillAllUsersRecordTables(db) {
  const rows = db.prepare('SELECT id, grade, state_json FROM users').all();
  for (const row of rows) {
    const state = parseUserState(row.state_json, Number(row.grade) || 3);
    backfillTablesIfEmpty(db, row.id, state);
  }
}

function migrateUsersSchema(db) {
  const tableDef = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'")
    .get();
  if (!tableDef?.sql || tableDef.sql.includes('BETWEEN 1 AND 9')) {
    return;
  }

  db.exec('PRAGMA foreign_keys = OFF;');
  db.exec('BEGIN');
  try {
    db.exec(`
      CREATE TABLE users_migrated (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        name TEXT NOT NULL,
        grade INTEGER NOT NULL DEFAULT 3 CHECK (grade BETWEEN 1 AND 9),
        role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'parent', 'admin')),
        avatar_emoji TEXT NOT NULL DEFAULT '学',
        disabled INTEGER NOT NULL DEFAULT 0,
        state_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      INSERT INTO users_migrated (
        id, username, password_hash, name, grade, role, avatar_emoji, disabled, state_json, created_at
      )
      SELECT
        id, username, password_hash, name, grade, role, avatar_emoji, disabled, state_json, created_at
      FROM users;

      DROP TABLE users;
      ALTER TABLE users_migrated RENAME TO users;

      CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_nocase
        ON users(LOWER(username));
    `);
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback error
    }
    throw err;
  } finally {
    db.exec('PRAGMA foreign_keys = ON;');
  }
}

/**
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {{ filename: string, createdBy: string, mimeType: string, byteSize: number }} meta
 */
export function registerMediaFile(db, meta) {
  const createdAt = new Date().toISOString();
  db.prepare(
    `INSERT OR REPLACE INTO media_files (filename, created_by, mime_type, byte_size, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(meta.filename, meta.createdBy, meta.mimeType, meta.byteSize, createdAt);
  return { filename: meta.filename, createdAt };
}

/**
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {string} filename
 */
export function getMediaFileRow(db, filename) {
  return db.prepare('SELECT * FROM media_files WHERE filename = ?').get(filename) || null;
}

function migrateCustomQuestionsSchema(db) {
  const cols = db.prepare('PRAGMA table_info(custom_questions)').all();
  const existingCols = new Set(cols.map((c) => c.name));

  const tableDef = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'custom_questions'")
    .get();
  const sql = tableDef?.sql || '';

  const needsRebuild =
    !sql.includes('BETWEEN 1 AND 9') ||
    !sql.includes("'chemistry'") ||
    !sql.includes("'listening'") ||
    !existingCols.has('freepep_book_id') ||
    !existingCols.has('freepep_reader_url') ||
    !existingCols.has('image_url') ||
    !existingCols.has('speaking_phonetic');

  if (!needsRebuild) {
    return;
  }

  const selectCol = (colName, fallbackSql = 'NULL') =>
    existingCols.has(colName) ? colName : `${fallbackSql} AS ${colName}`;

  db.exec('PRAGMA foreign_keys = OFF;');
  db.exec('BEGIN');
  try {
    db.exec(`
      CREATE TABLE custom_questions_migrated (
        id TEXT PRIMARY KEY,
        created_by TEXT NOT NULL,
        created_by_name TEXT NOT NULL,
        is_public INTEGER NOT NULL DEFAULT 1,
        grade INTEGER NOT NULL CHECK (grade BETWEEN 1 AND 9),
        semester TEXT NOT NULL CHECK (semester IN ('upper', 'lower')),
        subject TEXT NOT NULL CHECK (subject IN ('chinese', 'math', 'english', 'morality', 'science', 'history', 'geography', 'biology', 'physics', 'chemistry')),
        unit_id TEXT NOT NULL,
        unit_title TEXT NOT NULL,
        edition_name TEXT NOT NULL,
        volume_label TEXT NOT NULL,
        page_range TEXT NOT NULL,
        textbook_pdf_path TEXT NOT NULL,
        freepep_book_id TEXT NOT NULL DEFAULT '',
        freepep_reader_url TEXT NOT NULL DEFAULT '',
        difficulty TEXT NOT NULL CHECK (difficulty IN ('basic', 'standard', 'advanced')),
        type TEXT NOT NULL CHECK (type IN ('single', 'boolean', 'fill', 'listening', 'speaking')),
        stem TEXT NOT NULL,
        options_json TEXT,
        answer TEXT NOT NULL,
        accepted_answers_json TEXT,
        explanation_json TEXT NOT NULL,
        knowledge_tag TEXT NOT NULL,
        image_url TEXT,
        image_caption TEXT,
        svg_preset TEXT,
        audio_url TEXT,
        listening_text TEXT,
        speaking_target TEXT,
        speaking_phonetic TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      INSERT INTO custom_questions_migrated (
        id, created_by, created_by_name, is_public, grade, semester, subject,
        unit_id, unit_title, edition_name, volume_label, page_range,
        textbook_pdf_path, freepep_book_id, freepep_reader_url,
        difficulty, type, stem, options_json, answer, accepted_answers_json,
        explanation_json, knowledge_tag,
        image_url, image_caption, svg_preset, audio_url, listening_text, speaking_target, speaking_phonetic,
        created_at, updated_at
      )
      SELECT
        id, created_by, created_by_name, is_public, grade, semester, subject,
        unit_id, unit_title, edition_name, volume_label, page_range,
        textbook_pdf_path,
        ${selectCol('freepep_book_id', "''")},
        ${selectCol('freepep_reader_url', `'${FREEPEP_REPO_URL}'`)},
        difficulty, type, stem, options_json, answer, accepted_answers_json,
        explanation_json, knowledge_tag,
        ${selectCol('image_url')},
        ${selectCol('image_caption')},
        ${selectCol('svg_preset')},
        ${selectCol('audio_url')},
        ${selectCol('listening_text')},
        ${selectCol('speaking_target')},
        ${selectCol('speaking_phonetic')},
        created_at, updated_at
      FROM custom_questions;

      DROP TABLE custom_questions;
      ALTER TABLE custom_questions_migrated RENAME TO custom_questions;

      CREATE INDEX IF NOT EXISTS idx_custom_questions_visibility
        ON custom_questions(is_public, created_by);
      CREATE INDEX IF NOT EXISTS idx_custom_questions_filter
        ON custom_questions(grade, semester, subject);
    `);
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback error
    }
    throw err;
  } finally {
    db.exec('PRAGMA foreign_keys = ON;');
  }
}

export function generateQuestionId() {
  return `cq-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
}

export function generateUserId() {
  return `usr-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
}

export {
  ensureRecordsSchema,
  hydrateStateFromTables,
  mergeRecordsById,
  mergeMistakesByQuestionId,
  persistUserLearningState,
  countExamRecords,
  countMistakes,
  replaceUserRecordTables,
} from './userRecords.mjs';

