import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(crypto.scrypt);
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

/**
 * Hash a plaintext password synchronously with a 16-byte random hex salt using scrypt.
 * Intended only for one-time database seeding at startup.
 * @param {string} password
 * @returns {string}
 */
export function hashPasswordSync(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

/**
 * Hash a plaintext password asynchronously with a 16-byte random hex salt using scrypt.
 * @param {string} password
 * @returns {Promise<string>}
 */
export async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await scryptAsync(String(password), salt, 64);
  return `${salt}:${Buffer.from(derived).toString('hex')}`;
}

/**
 * Verify a plaintext password asynchronously against a stored `${salt}:${hash}` string using timingSafeEqual.
 * @param {string} password
 * @param {string} storedHash
 * @returns {Promise<boolean>}
 */
export async function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || typeof storedHash !== 'string') {
    return false;
  }
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex || keyHex.length % 2 !== 0) return false;

  try {
    const expected = Buffer.from(keyHex, 'hex');
    const actual = Buffer.from(await scryptAsync(password, salt, expected.length));
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

/**
 * Create and persist a new Bearer session token for a user.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {string} userId
 * @returns {{ token: string, createdAt: string, expiresAt: string }}
 */
export function createSession(db, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  const createdAt = new Date(now).toISOString();
  const expiresAt = new Date(now + SESSION_TTL_MS).toISOString();

  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(createdAt);
  db.prepare(
    'INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)'
  ).run(token, userId, createdAt, expiresAt);

  return { token, createdAt, expiresAt };
}

/**
 * Invalidate a single session token.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {string | null} token
 */
export function deleteSession(db, token) {
  if (!token) return;
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

/**
 * Invalidate all active sessions for a user (e.g. when disabled).
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {string} userId
 */
export function deleteUserSessions(db, userId) {
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
}

export const SESSION_COOKIE_NAME = 'gz_study_session';

/**
 * Extract a Bearer token from the Authorization header.
 * @param {import('node:http').IncomingMessage} req
 * @returns {string | null}
 */
export function extractBearerToken(req) {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string') return null;
  const match = authHeader.trim().match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const token = match[1].trim();
  return token.length > 0 ? token : null;
}

/**
 * Read session token from HttpOnly cookie (used by <img>/<audio> same-origin fetches).
 * @param {import('node:http').IncomingMessage} req
 * @returns {string | null}
 */
export function extractCookieToken(req) {
  const raw = req.headers.cookie;
  if (typeof raw !== 'string' || !raw) return null;
  const parts = raw.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    if (key !== SESSION_COOKIE_NAME) continue;
    const value = part.slice(idx + 1).trim();
    return value.length > 0 ? value : null;
  }
  return null;
}

/**
 * Prefer Authorization Bearer, fall back to session cookie.
 * @param {import('node:http').IncomingMessage} req
 * @returns {string | null}
 */
export function extractSessionToken(req) {
  return extractBearerToken(req) || extractCookieToken(req);
}

/**
 * @param {string} token
 * @param {{ maxAgeSec?: number }} [opts]
 */
export function buildSessionCookie(token, opts = {}) {
  const maxAgeSec = opts.maxAgeSec ?? 60 * 60 * 24 * 30;
  const parts = [
    `${SESSION_COOKIE_NAME}=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ];
  // Only set Secure when TLS is terminated in front (ENABLE_SECURE_COOKIES=true).
  if (process.env.ENABLE_SECURE_COOKIES === 'true') {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function buildClearSessionCookie() {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (process.env.ENABLE_SECURE_COOKIES === 'true') {
    parts.push('Secure');
  }
  return parts.join('; ');
}

/**
 * Authenticate an incoming HTTP request using its Bearer token.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {import('node:http').IncomingMessage} req
 * @returns {{ user: Record<string, unknown> | null, token: string | null, error: { status: number, message: string } | null }}
 */
export function authenticateRequest(db, req) {
  const token = extractSessionToken(req);
  if (!token) {
    return { user: null, token: null, error: null };
  }

  const row = db
    .prepare(
      `SELECT
         s.expires_at AS session_expires_at,
         u.id,
         u.username,
         u.name,
         u.grade,
         u.role,
         u.avatar_emoji,
         u.disabled,
         u.state_json,
         u.revision,
         u.updated_at,
         u.created_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token);

  if (!row) {
    return {
      user: null,
      token,
      error: { status: 401, message: '登录状态已失效，请重新登录' },
    };
  }

  const nowIso = new Date().toISOString();
  if (String(row.session_expires_at) <= nowIso) {
    deleteSession(db, token);
    return {
      user: null,
      token,
      error: { status: 401, message: '登录凭证已过期，请重新登录' },
    };
  }

  if (Number(row.disabled) === 1) {
    return {
      user: null,
      token,
      error: { status: 403, message: '该账号已被停用，请联系管理员' },
    };
  }

  return { user: row, token, error: null };
}
