/**
 * Dual-write helpers for exam_records / mistakes tables + revision merge.
 * state_json remains the compatibility mirror during the transition.
 */

/**
 * @param {import('node:sqlite').DatabaseSync} db
 */
export function ensureRecordsSchema(db) {
  const cols = db.prepare('PRAGMA table_info(users)').all();
  const names = new Set(cols.map((c) => c.name));
  if (!names.has('revision')) {
    db.exec('ALTER TABLE users ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;');
  }
  if (!names.has('updated_at')) {
    db.exec('ALTER TABLE users ADD COLUMN updated_at TEXT;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS exam_records (
      id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      PRIMARY KEY (user_id, id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_exam_records_user_created
      ON exam_records(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS user_mistakes (
      user_id TEXT NOT NULL,
      question_id TEXT NOT NULL,
      last_wrong_at TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      PRIMARY KEY (user_id, question_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_user_mistakes_user_wrong
      ON user_mistakes(user_id, last_wrong_at DESC);
  `);
}

/**
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {string} userId
 */
export function countExamRecords(db, userId) {
  return (
    db.prepare('SELECT COUNT(*) AS c FROM exam_records WHERE user_id = ?').get(userId)?.c || 0
  );
}

/**
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {string} userId
 */
export function countMistakes(db, userId) {
  return (
    db.prepare('SELECT COUNT(*) AS c FROM user_mistakes WHERE user_id = ?').get(userId)?.c || 0
  );
}

/**
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {string} userId
 * @returns {object[]}
 */
export function loadExamRecords(db, userId) {
  const rows = db
    .prepare(
      `SELECT payload_json FROM exam_records
       WHERE user_id = ?
       ORDER BY created_at DESC, id DESC`
    )
    .all(userId);
  const out = [];
  for (const row of rows) {
    try {
      const parsed = JSON.parse(row.payload_json);
      if (parsed && typeof parsed === 'object') out.push(parsed);
    } catch {
      // skip corrupt row
    }
  }
  return out;
}

/**
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {string} userId
 * @returns {object[]}
 */
export function loadMistakes(db, userId) {
  const rows = db
    .prepare(
      `SELECT payload_json FROM user_mistakes
       WHERE user_id = ?
       ORDER BY last_wrong_at DESC, question_id ASC`
    )
    .all(userId);
  const out = [];
  for (const row of rows) {
    try {
      const parsed = JSON.parse(row.payload_json);
      if (parsed && typeof parsed === 'object') out.push(parsed);
    } catch {
      // skip corrupt row
    }
  }
  return out;
}

/**
 * Replace dual-write tables for a user from in-memory arrays.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {string} userId
 * @param {object[]} records
 * @param {object[]} mistakes
 */
export function replaceUserRecordTables(db, userId, records, mistakes) {
  const delRec = db.prepare('DELETE FROM exam_records WHERE user_id = ?');
  const delMis = db.prepare('DELETE FROM user_mistakes WHERE user_id = ?');
  const insRec = db.prepare(
    `INSERT INTO exam_records (id, user_id, created_at, payload_json)
     VALUES (?, ?, ?, ?)`
  );
  const insMis = db.prepare(
    `INSERT INTO user_mistakes (user_id, question_id, last_wrong_at, payload_json)
     VALUES (?, ?, ?, ?)`
  );

  db.exec('BEGIN');
  try {
    delRec.run(userId);
    delMis.run(userId);
    for (const rec of records) {
      if (!rec || typeof rec !== 'object') continue;
      const id = typeof rec.id === 'string' && rec.id ? rec.id : null;
      if (!id) continue;
      const createdAt =
        typeof rec.createdAt === 'string' && rec.createdAt
          ? rec.createdAt
          : new Date().toISOString();
      insRec.run(id, userId, createdAt, JSON.stringify(rec));
    }
    for (const m of mistakes) {
      if (!m || typeof m !== 'object') continue;
      const qid =
        typeof m.questionId === 'string' && m.questionId
          ? m.questionId
          : typeof m.question?.id === 'string'
            ? m.question.id
            : null;
      if (!qid) continue;
      const lastWrongAt =
        typeof m.lastWrongAt === 'string' && m.lastWrongAt
          ? m.lastWrongAt
          : new Date().toISOString();
      insMis.run(userId, qid, lastWrongAt, JSON.stringify(m));
    }
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore
    }
    throw err;
  }
}

/**
 * One-time / lazy backfill from state_json into empty tables.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {string} userId
 * @param {{ records?: object[], mistakes?: object[] }} state
 */
export function backfillTablesIfEmpty(db, userId, state) {
  const recCount = countExamRecords(db, userId);
  const misCount = countMistakes(db, userId);
  if (recCount > 0 || misCount > 0) return false;
  const records = Array.isArray(state.records) ? state.records : [];
  const mistakes = Array.isArray(state.mistakes) ? state.mistakes : [];
  if (records.length === 0 && mistakes.length === 0) return false;
  replaceUserRecordTables(db, userId, records, mistakes);
  return true;
}

/**
 * Hydrate parsed state with table-backed records/mistakes when present.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {object} row users row
 * @param {ReturnType<import('./userState.mjs').parseUserState>} state
 */
export function hydrateStateFromTables(db, row, state) {
  const userId = row.id;
  backfillTablesIfEmpty(db, userId, state);
  const tableRecords = loadExamRecords(db, userId);
  const tableMistakes = loadMistakes(db, userId);
  const revision = Number.isInteger(row.revision) ? row.revision : Number(row.revision) || 0;
  const updatedAt =
    typeof row.updated_at === 'string' && row.updated_at
      ? row.updated_at
      : typeof row.created_at === 'string'
        ? row.created_at
        : null;

  return {
    ...state,
    records: tableRecords.length > 0 ? tableRecords : state.records,
    mistakes: tableMistakes.length > 0 ? tableMistakes : state.mistakes,
    revision,
    updatedAt,
  };
}

/**
 * Merge record arrays by id (prefer newer createdAt, else keep existing).
 * @param {object[]} server
 * @param {object[]} client
 */
export function mergeRecordsById(server, client) {
  const map = new Map();
  for (const r of server || []) {
    if (r && typeof r === 'object' && typeof r.id === 'string') map.set(r.id, r);
  }
  for (const r of client || []) {
    if (!r || typeof r !== 'object' || typeof r.id !== 'string') continue;
    const prev = map.get(r.id);
    if (!prev) {
      map.set(r.id, r);
      continue;
    }
    const prevTs = Date.parse(prev.createdAt || '') || 0;
    const nextTs = Date.parse(r.createdAt || '') || 0;
    map.set(r.id, nextTs >= prevTs ? r : prev);
  }
  return [...map.values()].sort((a, b) => {
    const ta = Date.parse(a.createdAt || '') || 0;
    const tb = Date.parse(b.createdAt || '') || 0;
    return tb - ta;
  });
}

/**
 * Merge mistakes by questionId (prefer higher wrongCount, then newer lastWrongAt).
 * @param {object[]} server
 * @param {object[]} client
 */
export function mergeMistakesByQuestionId(server, client) {
  const map = new Map();
  const keyOf = (m) =>
    typeof m?.questionId === 'string'
      ? m.questionId
      : typeof m?.question?.id === 'string'
        ? m.question.id
        : null;

  for (const m of server || []) {
    const k = keyOf(m);
    if (k) map.set(k, m);
  }
  for (const m of client || []) {
    const k = keyOf(m);
    if (!k) continue;
    const prev = map.get(k);
    if (!prev) {
      map.set(k, m);
      continue;
    }
    const prevCount = Number(prev.wrongCount) || 0;
    const nextCount = Number(m.wrongCount) || 0;
    if (nextCount > prevCount) {
      map.set(k, m);
      continue;
    }
    if (nextCount < prevCount) continue;
    const prevTs = Date.parse(prev.lastWrongAt || '') || 0;
    const nextTs = Date.parse(m.lastWrongAt || '') || 0;
    map.set(k, nextTs >= prevTs ? m : prev);
  }
  return [...map.values()].sort((a, b) => {
    const ta = Date.parse(a.lastWrongAt || '') || 0;
    const tb = Date.parse(b.lastWrongAt || '') || 0;
    return tb - ta;
  });
}

/**
 * Persist state_json mirror + tables + bump revision.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {object} params
 */
export function persistUserLearningState(db, params) {
  const {
    userId,
    name,
    grade,
    avatarEmoji,
    state,
    expectedRevision,
  } = params;

  const row = db.prepare('SELECT revision FROM users WHERE id = ?').get(userId);
  if (!row) {
    return { ok: false, status: 404, error: '用户不存在' };
  }
  const serverRevision = Number(row.revision) || 0;
  const clientRevision =
    expectedRevision === undefined || expectedRevision === null
      ? null
      : Number(expectedRevision);

  // Caller is expected to merge when clientRevision < serverRevision.
  // This helper always writes and bumps; stale detection is informational.
  const wasStale =
    clientRevision !== null &&
    Number.isFinite(clientRevision) &&
    clientRevision < serverRevision;

  const nextRevision = serverRevision + 1;
  const updatedAt = new Date().toISOString();
  const records = Array.isArray(state.records) ? state.records : [];
  const mistakes = Array.isArray(state.mistakes) ? state.mistakes : [];

  // Mirror still stores records/mistakes for older readers / export fallback.
  const stateJson = JSON.stringify({
    streakDays: state.streakDays,
    todayAnsweredCount: state.todayAnsweredCount,
    lastPracticeDate: state.lastPracticeDate,
    parentSettings: state.parentSettings,
    records,
    mistakes,
    weeklyTrend: state.weeklyTrend,
  });

  db.prepare(
    `UPDATE users
     SET name = ?, grade = ?, avatar_emoji = ?, state_json = ?,
         revision = ?, updated_at = ?
     WHERE id = ?`
  ).run(name, grade, avatarEmoji, stateJson, nextRevision, updatedAt, userId);

  replaceUserRecordTables(db, userId, records, mistakes);

  return {
    ok: true,
    revision: nextRevision,
    updatedAt,
    merged: wasStale,
    state: {
      ...state,
      records,
      mistakes,
      revision: nextRevision,
      updatedAt,
    },
  };
}
