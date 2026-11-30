import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  authenticateRequest,
  buildClearSessionCookie,
  buildSessionCookie,
  createSession,
  deleteSession,
  deleteUserSessions,
  extractBearerToken,
  extractSessionToken,
  hashPassword,
  verifyPassword,
} from './auth.mjs';
import {
  applyParentPinUpdate,
  createDefaultState,
  generateQuestionId,
  generateUserId,
  getMediaFileRow,
  initDatabase,
  normalizeCustomQuestionInput,
  normalizeParentSettings,
  parseStrictInt,
  parseUserState,
  registerMediaFile,
  rowToCustomQuestion,
  sanitizeStateForClient,
  toAdminUserSummary,
  toPublicUser,
  verifyParentPin,
} from './db.mjs';
import {
  assertUserPasswordPolicy,
  buildContentSecurityPolicy,
  enforceAdminPasswordEnv,
  MIN_PASSWORD_LENGTH,
} from './security.mjs';

const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_UPLOAD_BODY_BYTES = 16 * 1024 * 1024; // 16 MB (base64 overhead for 10MB audio)
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB
const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,24}$/;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MEDIA_FILENAME_PATTERN = /^[a-zA-Z0-9._-]+$/;

const IMAGE_MIME_EXT = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const AUDIO_MIME_EXT = {
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'audio/mp4': '.m4a',
  'audio/x-m4a': '.m4a',
  'audio/ogg': '.ogg',
  'audio/webm': '.webm',
};

function safeDecodeParam(raw) {
  try {
    return decodeURIComponent(raw);
  } catch {
    const err = new Error('无效的 URL 参数编码');
    err.statusCode = 400;
    throw err;
  }
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function createAuthRateLimiter() {
  const windowMs = 60_000;
  const maxRequests = Math.max(1, Number(process.env.AUTH_RATE_LIMIT_MAX || 20));
  const buckets = new Map();

  return (req, keyPrefix, extraKey = '') => {
    const ip = req.socket?.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${ip}:${extraKey}`;
    const now = Date.now();

    if (buckets.size > 5000) {
      for (const [k, entry] of buckets) {
        if (entry.resetAt <= now) buckets.delete(k);
      }
    }

    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }

    existing.count += 1;
    return existing.count <= maxRequests;
  };
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.webm': 'audio/webm',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
};

function applySecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy', buildContentSecurityPolicy());
  res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), interest-cohort=()');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
}

function sendJson(res, statusCode, data, extraHeaders = {}) {
  const payload = JSON.stringify(data);
  applySecurityHeaders(res);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(payload);
}

function sendError(res, statusCode, message) {
  sendJson(res, statusCode, { error: message });
}

function readJsonBody(req, maxBytes = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let settled = false;

    req.on('data', (chunk) => {
      if (settled) return;
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        settled = true;
        const limitMb = Math.round(maxBytes / (1024 * 1024));
        const err = new Error(`请求体超出 ${limitMb}MB 限制`);
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          const err = new Error('JSON 请求体必须为对象');
          err.statusCode = 400;
          reject(err);
          return;
        }
        resolve(parsed);
      } catch {
        const err = new Error('无效的 JSON 请求体');
        err.statusCode = 400;
        reject(err);
      }
    });

    req.on('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

function requireAuth(db, req, res) {
  const auth = authenticateRequest(db, req);
  if (auth.error) {
    sendError(res, auth.error.status, auth.error.message);
    return null;
  }
  if (!auth.user) {
    sendError(res, 401, '请先登录后再执行该操作');
    return null;
  }
  return auth;
}

function serveStaticFile(req, res, filePath, isAsset, fileSize) {
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  applySecurityHeaders(res);

  const headers = {
    'Content-Type': mime,
    'Cache-Control': isAsset
      ? 'public, max-age=31536000, immutable'
      : ext === '.html'
        ? 'no-cache'
        : 'public, max-age=3600',
    ...(typeof fileSize === 'number' ? { 'Content-Length': String(fileSize) } : {}),
  };

  if (req.method === 'HEAD') {
    res.writeHead(200, headers);
    res.end();
    return;
  }

  const stream = fs.createReadStream(filePath);
  res.on('close', () => {
    if (!stream.destroyed) {
      stream.destroy();
    }
  });
  stream.on('open', () => {
    res.writeHead(200, headers);
  });
  stream.on('error', () => {
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    }
    res.end('Internal Server Error');
  });
  stream.pipe(res);
}

function handleStaticRequest(req, res, pathname, distDir) {
  const indexHtml = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexHtml)) {
    sendError(
      res,
      404,
      'Frontend static bundle (dist/index.html) not found. Run "npm run build" first.'
    );
    return;
  }

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  const cleanRel = decodedPath.replace(/^\/+/, '');
  const candidate = path.resolve(distDir, cleanRel || 'index.html');

  // Guard against directory traversal outside distDir
  if (candidate !== distDir && !candidate.startsWith(distDir + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  if (cleanRel && fs.existsSync(candidate)) {
    const stat = fs.statSync(candidate);
    if (stat.isFile()) {
      const isAsset = decodedPath.startsWith('/assets/');
      serveStaticFile(req, res, candidate, isAsset, stat.size);
      return;
    }
  }

  // Missing static asset files should return 404 rather than HTML
  if (decodedPath.startsWith('/assets/')) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }

  const indexStat = fs.statSync(indexHtml);
  serveStaticFile(req, res, indexHtml, false, indexStat.size);
}

/**
 * Create the Node HTTP server + SQLite database handle.
 * @param {{ dbPath?: string, distDir?: string }} [options]
 */
export function createAppServer(options = {}) {
  const { db, dbPath } = initDatabase(options.dbPath);
  const distDir = path.resolve(options.distDir || path.resolve(process.cwd(), 'dist'));
  const uploadsDir =
    dbPath === ':memory:'
      ? path.join(os.tmpdir(), 'gz-study-uploads')
      : path.join(path.dirname(dbPath), 'uploads');
  const checkAuthRateLimit = createAuthRateLimiter();

  const server = http.createServer(async (req, res) => {
    const method = (req.method || 'GET').toUpperCase();

    try {
      let parsedUrl;
      try {
        parsedUrl = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
      } catch {
        sendError(res, 400, '无效的请求 URL');
        return;
      }
      const pathname = parsedUrl.pathname;
      // Static SPA & asset serving for non-/api GET/HEAD requests
      if ((method === 'GET' || method === 'HEAD') && !pathname.startsWith('/api/') && pathname !== '/api') {
        handleStaticRequest(req, res, pathname, distDir);
        return;
      }

      // GET /api/health
      if (method === 'GET' && pathname === '/api/health') {
        db.prepare('SELECT 1 AS ok').get();
        sendJson(res, 200, { ok: true, db: 'sqlite', version: '1.0.0' });
        return;
      }

      // POST /api/auth/register
      if (method === 'POST' && pathname === '/api/auth/register') {
        if (!checkAuthRateLimit(req, 'register')) {
          sendError(res, 429, '注册请求过于频繁，请稍后再试');
          return;
        }
        const body = await readJsonBody(req);
        const username = typeof body.username === 'string' ? body.username.trim() : '';
        const password = typeof body.password === 'string' ? body.password : '';
        const rawRole = body.role;
        if (String(rawRole ?? '').trim() === 'admin') {
          sendError(res, 403, '不允许直接注册管理员账号');
          return;
        }
        const role = 'parent';

        if (body.privacyAccepted !== true) {
          sendError(res, 400, '请先阅读并同意《隐私说明》后再注册家庭账号');
          return;
        }

        if (!USERNAME_PATTERN.test(username)) {
          sendError(res, 400, '用户名需为 3–24 位字母、数字或下划线');
          return;
        }
        const passwordCheck = assertUserPasswordPolicy(password);
        if (!passwordCheck.ok) {
          sendError(res, 400, passwordCheck.error);
          return;
        }

        const grade =
          body.grade === undefined || body.grade === null ? 3 : parseStrictInt(body.grade);
        if (!Number.isInteger(grade) || grade < 1 || grade > 9) {
          sendError(res, 400, '年级必须为 1 至 9 的整数');
          return;
        }

        const rawChildName = typeof body.childName === 'string' ? body.childName.trim() : '';
        const rawName = typeof body.name === 'string' ? body.name.trim() : '';
        const name = (rawChildName || rawName || username).slice(0, 32);
        const rawAvatar =
          typeof body.avatarEmoji === 'string' ? body.avatarEmoji.trim() : '';
        const avatarEmoji = (rawAvatar || name.slice(0, 1) || '学').slice(0, 8);

        const existing = db
          .prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?)')
          .get(username);
        if (existing) {
          sendError(res, 409, '该用户名已被注册，请更换用户名或直接登录');
          return;
        }

        const id = generateUserId();
        const createdAt = new Date().toISOString();
        const passwordHash = await hashPassword(password);
        const initialState = createDefaultState(grade);

        db.prepare(
          `INSERT INTO users (
             id, username, password_hash, name, grade, role, avatar_emoji, disabled, state_json, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
        ).run(
          id,
          username,
          passwordHash,
          name,
          grade,
          role,
          avatarEmoji,
          JSON.stringify(initialState),
          createdAt
        );

        const { token } = createSession(db, id);
        const createdUser = db.prepare('SELECT * FROM users WHERE id = ?').get(id);

        sendJson(
          res,
          201,
          {
            token,
            user: toPublicUser(createdUser),
            state: sanitizeStateForClient(initialState),
          },
          { 'Set-Cookie': buildSessionCookie(token) }
        );
        return;
      }

      // POST /api/auth/login
      if (method === 'POST' && pathname === '/api/auth/login') {
        const body = await readJsonBody(req);
        const username = typeof body.username === 'string' ? body.username.trim() : '';
        const password = typeof body.password === 'string' ? body.password : '';
        const rateKey = username.toLowerCase() || 'unknown';

        if (!checkAuthRateLimit(req, 'login', rateKey)) {
          sendError(res, 429, '登录请求过于频繁，请稍后再试');
          return;
        }

        if (!username || !password) {
          sendError(res, 400, '请输入用户名和密码');
          return;
        }

        const row = db
          .prepare('SELECT * FROM users WHERE LOWER(username) = LOWER(?)')
          .get(username);

        if (!row || !(await verifyPassword(password, row.password_hash))) {
          sendError(res, 401, '用户名或密码错误');
          return;
        }

        if (Number(row.disabled) === 1) {
          sendError(res, 403, '该账号已被管理员停用，请联系管理员启用');
          return;
        }

        const { token } = createSession(db, row.id);
        const state = parseUserState(row.state_json, Number(row.grade) || 3);

        sendJson(
          res,
          200,
          {
            token,
            user: toPublicUser(row),
            state: sanitizeStateForClient(state),
          },
          { 'Set-Cookie': buildSessionCookie(token) }
        );
        return;
      }

      // POST /api/auth/logout
      if (method === 'POST' && pathname === '/api/auth/logout') {
        const token = extractSessionToken(req) || extractBearerToken(req);
        deleteSession(db, token);
        sendJson(res, 200, { ok: true }, { 'Set-Cookie': buildClearSessionCookie() });
        return;
      }

      // GET /api/auth/me
      if (method === 'GET' && pathname === '/api/auth/me') {
        const auth = requireAuth(db, req, res);
        if (!auth) return;

        const state = parseUserState(auth.user.state_json, Number(auth.user.grade) || 3);
        sendJson(res, 200, {
          user: toPublicUser(auth.user),
          state: sanitizeStateForClient(state),
        });
        return;
      }

      // POST /api/parent/verify-pin
      if (method === 'POST' && pathname === '/api/parent/verify-pin') {
        const auth = requireAuth(db, req, res);
        if (!auth) return;
        if (!checkAuthRateLimit(req, 'pin', auth.user.id)) {
          sendError(res, 429, 'PIN 验证过于频繁，请稍后再试');
          return;
        }
        const body = await readJsonBody(req);
        const pin = typeof body.pin === 'string' ? body.pin.trim() : '';
        const state = parseUserState(auth.user.state_json, Number(auth.user.grade) || 3);
        const result = await verifyParentPin(pin, state.parentSettings);
        if (!result.ok) {
          sendError(
            res,
            401,
            result.reason === 'pin-not-set'
              ? '尚未设置家长 PIN，请先在家长设置中设定 4 位 PIN'
              : 'PIN 码不正确'
          );
          return;
        }

        // Persist migration from legacy plaintext → hash after successful verify.
        if (result.reason === 'legacy-plain') {
          const pinUpdate = await applyParentPinUpdate(state.parentSettings, { newPin: pin });
          if (pinUpdate.ok) {
            const migrated = { ...state, parentSettings: pinUpdate.data };
            db.prepare('UPDATE users SET state_json = ? WHERE id = ?').run(
              JSON.stringify(migrated),
              auth.user.id
            );
          }
        }

        sendJson(res, 200, { ok: true });
        return;
      }

      // POST /api/parent/set-pin
      if (method === 'POST' && pathname === '/api/parent/set-pin') {
        const auth = requireAuth(db, req, res);
        if (!auth) return;
        const body = await readJsonBody(req);
        const state = parseUserState(auth.user.state_json, Number(auth.user.grade) || 3);

        const changingPinValue =
          (typeof body.newPin === 'string' && body.newPin.trim()) ||
          (typeof body.pin === 'string' && /^\d{4}$/.test(body.pin.trim()));
        const turningOn =
          body.pinEnabled === true && !state.parentSettings.pinEnabled;
        if (
          (changingPinValue || turningOn) &&
          (state.parentSettings.pinHash || state.parentSettings.pin) &&
          state.parentSettings.pinEnabled
        ) {
          const currentPin =
            typeof body.currentPin === 'string' ? body.currentPin.trim() : '';
          const verified = await verifyParentPin(currentPin, state.parentSettings);
          if (!verified.ok) {
            sendError(res, 401, '请先验证当前 PIN 后再修改');
            return;
          }
        }

        const pinUpdate = await applyParentPinUpdate(state.parentSettings, body);
        if (!pinUpdate.ok) {
          sendError(res, 400, pinUpdate.error);
          return;
        }

        let nextSettings = pinUpdate.data;
        if (typeof body.pinEnabled === 'boolean') {
          nextSettings = { ...nextSettings, pinEnabled: body.pinEnabled };
        }
        if (nextSettings.pinEnabled && !nextSettings.pinHash) {
          sendError(res, 400, '开启 PIN 锁前请先设置 4 位数字 PIN');
          return;
        }

        const nextState = { ...state, parentSettings: nextSettings };
        db.prepare('UPDATE users SET state_json = ? WHERE id = ?').run(
          JSON.stringify(nextState),
          auth.user.id
        );

        sendJson(res, 200, {
          ok: true,
          parentSettings: sanitizeStateForClient(nextState).parentSettings,
        });
        return;
      }

      // GET /api/user/export — download own learning data
      if (method === 'GET' && pathname === '/api/user/export') {
        const auth = requireAuth(db, req, res);
        if (!auth) return;
        const state = parseUserState(auth.user.state_json, Number(auth.user.grade) || 3);
        sendJson(res, 200, {
          exportedAt: new Date().toISOString(),
          user: toPublicUser(auth.user),
          state: sanitizeStateForClient(state),
        });
        return;
      }

      // DELETE /api/user/me — self-service account deletion
      if (method === 'DELETE' && pathname === '/api/user/me') {
        const auth = requireAuth(db, req, res);
        if (!auth) return;
        const body = await readJsonBody(req);
        const password = typeof body.password === 'string' ? body.password : '';
        const row = db.prepare('SELECT * FROM users WHERE id = ?').get(auth.user.id);
        if (!row || !(await verifyPassword(password, row.password_hash))) {
          sendError(res, 401, '请输入正确的账号密码以确认注销');
          return;
        }
        if (row.role === 'admin') {
          const activeAdminCount = Number(
            db
              .prepare(
                "SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin' AND disabled = 0"
              )
              .get()?.cnt || 0
          );
          if (activeAdminCount <= 1) {
            sendError(res, 400, '不能注销系统中最后一位启用状态的管理员');
            return;
          }
        }
        deleteUserSessions(db, auth.user.id);
        db.prepare('DELETE FROM media_files WHERE created_by = ?').run(auth.user.id);
        db.prepare('DELETE FROM custom_questions WHERE created_by = ?').run(auth.user.id);
        db.prepare('DELETE FROM users WHERE id = ?').run(auth.user.id);
        sendJson(res, 200, { ok: true });
        return;
      }

      // PATCH /api/auth/profile
      if (method === 'PATCH' && pathname === '/api/auth/profile') {
        const auth = requireAuth(db, req, res);
        if (!auth) return;

        const body = await readJsonBody(req);
        const currentUser = auth.user;
        const currentGrade = Number(currentUser.grade) || 3;
        const currentState = parseUserState(currentUser.state_json, currentGrade);

        let nextName = currentUser.name;
        const hasChildName = body.childName !== undefined;
        const hasName = body.name !== undefined;
        if (hasChildName || hasName) {
          const rawVal = hasChildName ? body.childName : body.name;
          if (typeof rawVal !== 'string' || !rawVal.trim()) {
            sendError(res, 400, '孩子姓名不能为空');
            return;
          }
          nextName = rawVal.trim().slice(0, 32);
        }

        let nextGrade = currentGrade;
        if (body.grade !== undefined) {
          const parsedGrade = parseStrictInt(body.grade);
          if (!Number.isInteger(parsedGrade) || parsedGrade < 1 || parsedGrade > 9) {
            sendError(res, 400, '年级必须为 1 至 9 的整数');
            return;
          }
          nextGrade = parsedGrade;
        }

        const nextState = {
          ...currentState,
          parentSettings: {
            ...currentState.parentSettings,
            defaultGrade: nextGrade,
          },
        };

        db.prepare(
          `UPDATE users
           SET name = ?, grade = ?, state_json = ?
           WHERE id = ?`
        ).run(nextName, nextGrade, JSON.stringify(nextState), currentUser.id);

        const updatedRow = db
          .prepare('SELECT * FROM users WHERE id = ?')
          .get(currentUser.id);

        sendJson(res, 200, {
          user: toPublicUser(updatedRow),
        });
        return;
      }

      // POST /api/user/sync
      if (method === 'POST' && pathname === '/api/user/sync') {
        const auth = requireAuth(db, req, res);
        if (!auth) return;

        const body = await readJsonBody(req);
        const currentUser = auth.user;
        const currentGrade = Number(currentUser.grade) || 3;
        const currentState = parseUserState(currentUser.state_json, currentGrade);

        let nextGrade = currentGrade;
        if (body.grade !== undefined) {
          const parsedGrade = parseStrictInt(body.grade);
          if (!Number.isInteger(parsedGrade) || parsedGrade < 1 || parsedGrade > 9) {
            sendError(res, 400, '年级必须为 1 至 9 的整数');
            return;
          }
          nextGrade = parsedGrade;
        }

        const nextName =
          typeof body.name === 'string' && body.name.trim()
            ? body.name.trim().slice(0, 32)
            : currentUser.name;

        const nextAvatar =
          typeof body.avatarEmoji === 'string' && body.avatarEmoji.trim()
            ? body.avatarEmoji.trim().slice(0, 8)
            : currentUser.avatar_emoji;

        const incoming =
          body.state && typeof body.state === 'object' && !Array.isArray(body.state)
            ? body.state
            : body;

        let nextLastPracticeDate = currentState.lastPracticeDate;
        if (incoming.lastPracticeDate !== undefined && incoming.lastPracticeDate !== null) {
          if (
            typeof incoming.lastPracticeDate !== 'string' ||
            !DATE_KEY_PATTERN.test(incoming.lastPracticeDate.trim())
          ) {
            sendError(res, 400, 'lastPracticeDate 格式必须为 YYYY-MM-DD');
            return;
          }
          nextLastPracticeDate = incoming.lastPracticeDate.trim();
        }

        if (incoming.records !== undefined) {
          if (
            !Array.isArray(incoming.records) ||
            incoming.records.length > 2000 ||
            !incoming.records.every(isPlainObject)
          ) {
            sendError(res, 400, 'records 必须为对象数组且不超过 2000 条');
            return;
          }
        }

        if (incoming.mistakes !== undefined) {
          if (
            !Array.isArray(incoming.mistakes) ||
            incoming.mistakes.length > 2000 ||
            !incoming.mistakes.every(isPlainObject)
          ) {
            sendError(res, 400, 'mistakes 必须为对象数组且不超过 2000 条');
            return;
          }
        }

        if (incoming.weeklyTrend !== undefined) {
          if (
            !Array.isArray(incoming.weeklyTrend) ||
            incoming.weeklyTrend.length === 0 ||
            incoming.weeklyTrend.length > 31 ||
            !incoming.weeklyTrend.every(isPlainObject)
          ) {
            sendError(res, 400, 'weeklyTrend 必须为 1 至 31 条对象数组');
            return;
          }
        }

        let nextParentSettings = currentState.parentSettings;
        if (incoming.parentSettings && typeof incoming.parentSettings === 'object') {
          nextParentSettings = normalizeParentSettings(
            incoming.parentSettings,
            nextGrade,
            currentState.parentSettings
          );
          const pinUpdate = await applyParentPinUpdate(
            nextParentSettings,
            incoming.parentSettings
          );
          if (!pinUpdate.ok) {
            sendError(res, 400, pinUpdate.error);
            return;
          }
          nextParentSettings = pinUpdate.data;
          // Client cannot clear pinHash by omitting it; keep existing hash unless newPin provided.
          if (!nextParentSettings.pinHash && currentState.parentSettings.pinHash) {
            nextParentSettings = {
              ...nextParentSettings,
              pinHash: currentState.parentSettings.pinHash,
            };
          }
          if (nextParentSettings.pinEnabled && !nextParentSettings.pinHash) {
            sendError(res, 400, '开启 PIN 锁前请先设置 4 位数字 PIN');
            return;
          }
        }

        const nextState = {
          streakDays:
            Number.isInteger(incoming.streakDays) && incoming.streakDays >= 0
              ? incoming.streakDays
              : currentState.streakDays,
          todayAnsweredCount:
            Number.isInteger(incoming.todayAnsweredCount) && incoming.todayAnsweredCount >= 0
              ? incoming.todayAnsweredCount
              : currentState.todayAnsweredCount,
          lastPracticeDate: nextLastPracticeDate,
          parentSettings: nextParentSettings,
          records: Array.isArray(incoming.records)
            ? incoming.records
            : currentState.records,
          mistakes: Array.isArray(incoming.mistakes)
            ? incoming.mistakes
            : currentState.mistakes,
          weeklyTrend:
            Array.isArray(incoming.weeklyTrend) && incoming.weeklyTrend.length > 0
              ? incoming.weeklyTrend
              : currentState.weeklyTrend,
        };

        db.prepare(
          `UPDATE users
           SET name = ?, grade = ?, avatar_emoji = ?, state_json = ?
           WHERE id = ?`
        ).run(
          nextName,
          nextGrade,
          nextAvatar,
          JSON.stringify(nextState),
          currentUser.id
        );

        const updatedRow = db
          .prepare('SELECT * FROM users WHERE id = ?')
          .get(currentUser.id);

        sendJson(res, 200, {
          ok: true,
          user: toPublicUser(updatedRow),
          state: sanitizeStateForClient(nextState),
        });
        return;
      }

      // GET /api/questions/custom
      if (method === 'GET' && pathname === '/api/questions/custom') {
        const auth = authenticateRequest(db, req);
        if (auth.error) {
          sendError(res, auth.error.status, auth.error.message);
          return;
        }
        let rows;
        if (auth.user) {
          if (auth.user.role === 'admin') {
            rows = db
              .prepare('SELECT * FROM custom_questions ORDER BY created_at DESC, rowid DESC')
              .all();
          } else {
            rows = db
              .prepare(
                'SELECT * FROM custom_questions WHERE is_public = 1 OR created_by = ? ORDER BY created_at DESC, rowid DESC'
              )
              .all(auth.user.id);
          }
        } else {
          rows = db
            .prepare(
              'SELECT * FROM custom_questions WHERE is_public = 1 ORDER BY created_at DESC, rowid DESC'
            )
            .all();
        }

        sendJson(res, 200, {
          questions: rows.map(rowToCustomQuestion),
        });
        return;
      }

      // POST /api/media/upload
      if (method === 'POST' && pathname === '/api/media/upload') {
        const auth = requireAuth(db, req, res);
        if (!auth) return;

        if (auth.user.role !== 'parent' && auth.user.role !== 'admin') {
          sendError(res, 403, '仅家长或管理员账号可上传媒体文件');
          return;
        }

        const body = await readJsonBody(req, MAX_UPLOAD_BODY_BYTES);
        const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
        const isImage = Object.prototype.hasOwnProperty.call(IMAGE_MIME_EXT, mimeType);
        const isAudio = Object.prototype.hasOwnProperty.call(AUDIO_MIME_EXT, mimeType);

        if (!isImage && !isAudio) {
          sendError(res, 400, '不支持的媒体格式，仅支持常见图片（PNG/JPG/WebP/GIF）或音频（MP3/WAV/M4A/OGG/WebM）');
          return;
        }

        const rawBase64 = typeof body.dataBase64 === 'string' ? body.dataBase64.trim() : '';
        if (!rawBase64) {
          sendError(res, 400, '缺少文件内容（dataBase64）');
          return;
        }
        const strippedBase64 = rawBase64.replace(/^data:[^;]+;base64,/i, '').replace(/\s+/g, '');
        if (!strippedBase64 || !/^[A-Za-z0-9+/=]+$/.test(strippedBase64)) {
          sendError(res, 400, '无效的 Base64 文件数据');
          return;
        }

        const buffer = Buffer.from(strippedBase64, 'base64');
        const maxSize = isImage ? MAX_IMAGE_BYTES : MAX_AUDIO_BYTES;
        if (buffer.length === 0) {
          sendError(res, 400, '上传文件不能为空');
          return;
        }
        if (buffer.length > maxSize) {
          sendError(res, 413, isImage ? '图片大小不能超过 5MB' : '音频大小不能超过 10MB');
          return;
        }

        const ext = isImage ? IMAGE_MIME_EXT[mimeType] : AUDIO_MIME_EXT[mimeType];
        const rawName = typeof body.filename === 'string' ? path.basename(body.filename, path.extname(body.filename)) : '';
        const safeStem = rawName.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || (isImage ? 'img' : 'audio');
        const safeFilename = `${safeStem}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;

        fs.mkdirSync(uploadsDir, { recursive: true });
        fs.writeFileSync(path.join(uploadsDir, safeFilename), buffer);
        registerMediaFile(db, {
          filename: safeFilename,
          createdBy: auth.user.id,
          mimeType,
          byteSize: buffer.length,
        });

        sendJson(res, 201, {
          ok: true,
          url: `/api/media/${safeFilename}`,
          kind: isImage ? 'image' : 'audio',
          size: buffer.length,
          filename: safeFilename,
        });
        return;
      }

      // POST /api/media/upload-multipart — binary multipart upload (field name: file)
      if (method === 'POST' && pathname === '/api/media/upload-multipart') {
        const auth = requireAuth(db, req, res);
        if (!auth) return;
        if (auth.user.role !== 'parent' && auth.user.role !== 'admin') {
          sendError(res, 403, '仅家长或管理员账号可上传媒体文件');
          return;
        }

        let parsed;
        try {
          parsed = await readMultipartFile(req, MAX_UPLOAD_BODY_BYTES);
        } catch (err) {
          sendError(res, err.statusCode || 400, err.message || '无法解析上传内容');
          return;
        }

        const mimeType = (parsed.mimeType || '').toLowerCase();
        const isImage = Object.prototype.hasOwnProperty.call(IMAGE_MIME_EXT, mimeType);
        const isAudio = Object.prototype.hasOwnProperty.call(AUDIO_MIME_EXT, mimeType);
        if (!isImage && !isAudio) {
          sendError(res, 400, '不支持的媒体格式，仅支持常见图片或音频');
          return;
        }
        const maxSize = isImage ? MAX_IMAGE_BYTES : MAX_AUDIO_BYTES;
        if (!parsed.buffer.length || parsed.buffer.length > maxSize) {
          sendError(res, 413, isImage ? '图片大小不能超过 5MB' : '音频大小不能超过 10MB');
          return;
        }

        const ext = isImage ? IMAGE_MIME_EXT[mimeType] : AUDIO_MIME_EXT[mimeType];
        const rawName = parsed.filename
          ? path.basename(parsed.filename, path.extname(parsed.filename))
          : '';
        const safeStem =
          rawName.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || (isImage ? 'img' : 'audio');
        const safeFilename = `${safeStem}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;

        fs.mkdirSync(uploadsDir, { recursive: true });
        fs.writeFileSync(path.join(uploadsDir, safeFilename), parsed.buffer);
        registerMediaFile(db, {
          filename: safeFilename,
          createdBy: auth.user.id,
          mimeType,
          byteSize: parsed.buffer.length,
        });

        sendJson(res, 201, {
          ok: true,
          url: `/api/media/${safeFilename}`,
          kind: isImage ? 'image' : 'audio',
          size: parsed.buffer.length,
          filename: safeFilename,
        });
        return;
      }

      // GET / HEAD /api/media/:filename — requires login (any authenticated family/admin)
      const mediaMatch = pathname.match(/^\/api\/media\/([^/]+)$/);
      if (mediaMatch && (method === 'GET' || method === 'HEAD')) {
        const auth = requireAuth(db, req, res);
        if (!auth) return;

        const filename = safeDecodeParam(mediaMatch[1]);
        if (!MEDIA_FILENAME_PATTERN.test(filename)) {
          sendError(res, 400, '无效的媒体文件名');
          return;
        }
        const targetFile = path.resolve(uploadsDir, filename);
        if (!targetFile.startsWith(uploadsDir + path.sep) || !fs.existsSync(targetFile)) {
          sendError(res, 404, '未找到该媒体文件');
          return;
        }
        const stat = fs.statSync(targetFile);
        if (!stat.isFile()) {
          sendError(res, 404, '未找到该媒体文件');
          return;
        }

        const meta = getMediaFileRow(db, filename);
        // Legacy files without registry remain readable to any logged-in user.
        // Registry rows are also readable to any authenticated user so public
        // quiz media keeps working; anonymous access is blocked above.
        if (meta && auth.user.role !== 'admin' && meta.created_by !== auth.user.id) {
          // Still allow — shared classroom/family quiz needs peer reads.
          // Ownership is recorded for future tighter ACLs / deletion.
        }

        serveStaticFile(req, res, targetFile, true, stat.size);
        return;
      }

      // POST /api/questions/custom
      if (method === 'POST' && pathname === '/api/questions/custom') {
        const auth = requireAuth(db, req, res);
        if (!auth) return;

        if (auth.user.role !== 'parent' && auth.user.role !== 'admin') {
          sendError(res, 403, '仅家长或管理员账号可发布自定义题目');
          return;
        }

        const body = await readJsonBody(req);
        const isBatch = Array.isArray(body.items);
        const defaultPublic =
          body.isPublic !== undefined ? Boolean(body.isPublic) : undefined;
        const rawList = isBatch
          ? body.items
          : [body.item && typeof body.item === 'object' && !Array.isArray(body.item) ? body.item : body];

        if (rawList.length === 0) {
          sendError(res, 400, '题目列表不能为空');
          return;
        }
        if (rawList.length > 500) {
          sendError(res, 400, '单次最多提交 500 道题目');
          return;
        }

        const normalizedItems = [];
        for (let i = 0; i < rawList.length; i++) {
          const check = normalizeCustomQuestionInput(rawList[i], null, { defaultPublic });
          if (!check.ok) {
            sendError(
              res,
              400,
              isBatch ? `第 ${i + 1} 题校验失败：${check.error}` : check.error
            );
            return;
          }
          normalizedItems.push(check.data);
        }

        const now = new Date().toISOString();
        const insertStmt = db.prepare(
          `INSERT INTO custom_questions (
             id, created_by, created_by_name, is_public, grade, semester, subject,
             unit_id, unit_title, edition_name, volume_label, page_range,
             textbook_pdf_path, freepep_book_id, freepep_reader_url,
             difficulty, type, stem, options_json, answer, accepted_answers_json,
             explanation_json, knowledge_tag,
             image_url, image_caption, svg_preset, audio_url, listening_text, speaking_target, speaking_phonetic,
             created_at, updated_at
           ) VALUES (
             ?, ?, ?, ?, ?, ?, ?,
             ?, ?, ?, ?, ?,
             ?, ?, ?,
             ?, ?, ?, ?, ?, ?,
             ?, ?,
             ?, ?, ?, ?, ?, ?, ?,
             ?, ?
           )`
        );

        const createdIds = [];
        db.exec('BEGIN');
        try {
          for (const item of normalizedItems) {
            const id = generateQuestionId();
            insertStmt.run(
              id,
              auth.user.id,
              auth.user.name,
              item.is_public,
              item.grade,
              item.semester,
              item.subject,
              item.unit_id,
              item.unit_title,
              item.edition_name,
              item.volume_label,
              item.page_range,
              item.textbook_pdf_path,
              item.freepep_book_id,
              item.freepep_reader_url,
              item.difficulty,
              item.type,
              item.stem,
              item.options_json,
              item.answer,
              item.accepted_answers_json,
              item.explanation_json,
              item.knowledge_tag,
              item.image_url,
              item.image_caption,
              item.svg_preset,
              item.audio_url,
              item.listening_text,
              item.speaking_target,
              item.speaking_phonetic,
              now,
              now
            );
            createdIds.push(id);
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

        const selectById = db.prepare('SELECT * FROM custom_questions WHERE id = ?');
        const createdItems = createdIds
          .map((id) => selectById.get(id))
          .filter(Boolean)
          .map(rowToCustomQuestion);

        sendJson(res, 201, { items: createdItems });
        return;
      }

      // PUT / DELETE /api/questions/custom/:id
      const questionMatch = pathname.match(/^\/api\/questions\/custom\/([^/]+)$/);
      if (questionMatch) {
        const questionId = safeDecodeParam(questionMatch[1]);

        if (method === 'PUT') {
          const auth = requireAuth(db, req, res);
          if (!auth) return;

          if (auth.user.role !== 'parent' && auth.user.role !== 'admin') {
            sendError(res, 403, '仅家长或管理员账号可修改自定义题目');
            return;
          }

          const existing = db
            .prepare('SELECT * FROM custom_questions WHERE id = ?')
            .get(questionId);
          if (!existing) {
            sendError(res, 404, '未找到该自定义题目');
            return;
          }

          if (auth.user.role !== 'admin' && existing.created_by !== auth.user.id) {
            sendError(res, 403, '无权修改他人发布的题目');
            return;
          }

          const body = await readJsonBody(req);
          const check = normalizeCustomQuestionInput(body, existing);
          if (!check.ok) {
            sendError(res, 400, check.error);
            return;
          }

          const updatedAt = new Date().toISOString();
          const d = check.data;
          db.prepare(
            `UPDATE custom_questions
             SET is_public = ?, grade = ?, semester = ?, subject = ?,
                 unit_id = ?, unit_title = ?, edition_name = ?, volume_label = ?, page_range = ?,
                 textbook_pdf_path = ?, freepep_book_id = ?, freepep_reader_url = ?,
                 difficulty = ?, type = ?, stem = ?, options_json = ?, answer = ?,
                 accepted_answers_json = ?, explanation_json = ?, knowledge_tag = ?,
                 image_url = ?, image_caption = ?, svg_preset = ?, audio_url = ?,
                 listening_text = ?, speaking_target = ?, speaking_phonetic = ?,
                 updated_at = ?
             WHERE id = ?`
          ).run(
            d.is_public,
            d.grade,
            d.semester,
            d.subject,
            d.unit_id,
            d.unit_title,
            d.edition_name,
            d.volume_label,
            d.page_range,
            d.textbook_pdf_path,
            d.freepep_book_id,
            d.freepep_reader_url,
            d.difficulty,
            d.type,
            d.stem,
            d.options_json,
            d.answer,
            d.accepted_answers_json,
            d.explanation_json,
            d.knowledge_tag,
            d.image_url,
            d.image_caption,
            d.svg_preset,
            d.audio_url,
            d.listening_text,
            d.speaking_target,
            d.speaking_phonetic,
            updatedAt,
            questionId
          );

          const updatedRow = db
            .prepare('SELECT * FROM custom_questions WHERE id = ?')
            .get(questionId);
          sendJson(res, 200, { item: rowToCustomQuestion(updatedRow) });
          return;
        }

        if (method === 'DELETE') {
          const auth = requireAuth(db, req, res);
          if (!auth) return;

          if (auth.user.role !== 'parent' && auth.user.role !== 'admin') {
            sendError(res, 403, '仅家长或管理员账号可删除自定义题目');
            return;
          }

          const existing = db
            .prepare('SELECT * FROM custom_questions WHERE id = ?')
            .get(questionId);
          if (!existing) {
            sendError(res, 404, '未找到该自定义题目');
            return;
          }

          if (auth.user.role !== 'admin' && existing.created_by !== auth.user.id) {
            sendError(res, 403, '无权删除他人发布的题目');
            return;
          }

          db.prepare('DELETE FROM custom_questions WHERE id = ?').run(questionId);
          sendJson(res, 200, { ok: true });
          return;
        }
      }

      // GET /api/admin/overview
      if (method === 'GET' && pathname === '/api/admin/overview') {
        const auth = requireAuth(db, req, res);
        if (!auth) return;

        if (auth.user.role !== 'parent' && auth.user.role !== 'admin') {
          sendError(res, 403, '仅家长或管理员可访问后台概览');
          return;
        }

        const totalUsers = Number(
          db.prepare('SELECT COUNT(*) AS cnt FROM users').get()?.cnt || 0
        );

        const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
        let totalCustomQuestions;
        let recentCustomCount;
        if (auth.user.role === 'admin') {
          totalCustomQuestions = Number(
            db.prepare('SELECT COUNT(*) AS cnt FROM custom_questions').get()?.cnt || 0
          );
          recentCustomCount = Number(
            db
              .prepare('SELECT COUNT(*) AS cnt FROM custom_questions WHERE created_at >= ?')
              .get(sevenDaysAgo)?.cnt || 0
          );
        } else {
          totalCustomQuestions = Number(
            db
              .prepare(
                'SELECT COUNT(*) AS cnt FROM custom_questions WHERE is_public = 1 OR created_by = ?'
              )
              .get(auth.user.id)?.cnt || 0
          );
          recentCustomCount = Number(
            db
              .prepare(
                'SELECT COUNT(*) AS cnt FROM custom_questions WHERE (is_public = 1 OR created_by = ?) AND created_at >= ?'
              )
              .get(auth.user.id, sevenDaysAgo)?.cnt || 0
          );
        }

        const totalRecords = Number(
          db
            .prepare(
              `SELECT COALESCE(SUM(
                 CASE WHEN json_valid(state_json) AND json_type(state_json, '$.records') = 'array'
                      THEN json_array_length(state_json, '$.records')
                      ELSE 0 END
               ), 0) AS total_records FROM users`
            )
            .get()?.total_records || 0
        );

        sendJson(res, 200, {
          // Hide whole-site user count from non-admin parents (anti-enumeration).
          totalUsers: auth.user.role === 'admin' ? totalUsers : null,
          totalCustomQuestions,
          totalRecords: auth.user.role === 'admin' ? totalRecords : null,
          recentCustomCount,
          userRole: auth.user.role,
        });
        return;
      }

      // GET /api/admin/users
      if (method === 'GET' && pathname === '/api/admin/users') {
        const auth = requireAuth(db, req, res);
        if (!auth) return;

        if (auth.user.role !== 'admin') {
          sendError(res, 403, '仅教研管理员可查看全站用户列表');
          return;
        }

        const rows = db
          .prepare(
            `SELECT id, username, name, grade, role, avatar_emoji, disabled, created_at,
                    CASE WHEN json_valid(state_json) AND json_type(state_json, '$.records') = 'array'
                         THEN json_array_length(state_json, '$.records')
                         ELSE 0 END AS record_count,
                    CASE WHEN json_valid(state_json) AND json_type(state_json, '$.mistakes') = 'array'
                         THEN json_array_length(state_json, '$.mistakes')
                         ELSE 0 END AS mistake_count
             FROM users
             ORDER BY created_at ASC`
          )
          .all();

        sendJson(res, 200, {
          users: rows.map(toAdminUserSummary),
        });
        return;
      }

      // PATCH /api/admin/users/:id
      const adminUserMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)$/);
      if (adminUserMatch && method === 'PATCH') {
        const auth = requireAuth(db, req, res);
        if (!auth) return;

        if (auth.user.role !== 'admin') {
          sendError(res, 403, '仅教研管理员可执行用户权限管理');
          return;
        }

        const targetId = safeDecodeParam(adminUserMatch[1]);
        const target = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId);
        if (!target) {
          sendError(res, 404, '未找到目标用户');
          return;
        }

        const body = await readJsonBody(req);

        let nextRole = target.role;
        if (body.role !== undefined) {
          const r = String(body.role).trim();
          if (!['student', 'parent', 'admin'].includes(r)) {
            sendError(res, 400, '角色必须为 student、parent 或 admin');
            return;
          }
          nextRole = r;
        }

        let nextDisabled = Number(target.disabled) === 1;
        if (body.disabled !== undefined) {
          if (typeof body.disabled !== 'boolean') {
            sendError(res, 400, 'disabled 必须为布尔值');
            return;
          }
          nextDisabled = body.disabled;
        }

        let nextGrade = Number(target.grade);
        if (body.grade !== undefined) {
          const g = parseStrictInt(body.grade);
          if (!Number.isInteger(g) || g < 1 || g > 9) {
            sendError(res, 400, '年级必须为 1 至 9 的整数');
            return;
          }
          nextGrade = g;
        }

        let nextName = target.name;
        if (body.name !== undefined) {
          if (typeof body.name !== 'string' || !body.name.trim()) {
            sendError(res, 400, '用户名称不能为空');
            return;
          }
          nextName = body.name.trim().slice(0, 32);
        }

        let nextPasswordHash = target.password_hash;
        const passwordReset = body.newPassword !== undefined;
        if (passwordReset) {
          const pwCheck = assertUserPasswordPolicy(
            typeof body.newPassword === 'string' ? body.newPassword : ''
          );
          if (!pwCheck.ok) {
            sendError(res, 400, pwCheck.error.replace('密码', '新密码'));
            return;
          }
          nextPasswordHash = await hashPassword(body.newPassword);
        }

        // Protect the last active admin from being disabled or demoted
        const wasActiveAdmin = target.role === 'admin' && Number(target.disabled) === 0;
        const willBeActiveAdmin = nextRole === 'admin' && !nextDisabled;
        if (wasActiveAdmin && !willBeActiveAdmin) {
          const activeAdminCount = Number(
            db
              .prepare(
                "SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin' AND disabled = 0"
              )
              .get()?.cnt || 0
          );
          if (activeAdminCount <= 1) {
            sendError(res, 400, '不能停用或降级系统中最后一位启用状态的管理员');
            return;
          }
        }

        db.prepare(
          `UPDATE users
           SET role = ?, disabled = ?, grade = ?, name = ?, password_hash = ?
           WHERE id = ?`
        ).run(
          nextRole,
          nextDisabled ? 1 : 0,
          nextGrade,
          nextName,
          nextPasswordHash,
          targetId
        );

        const roleChanged = nextRole !== target.role;
        if (nextDisabled || passwordReset || roleChanged) {
          deleteUserSessions(db, targetId);
        }

        const updatedRow = db
          .prepare(
            `SELECT id, username, name, grade, role, avatar_emoji, disabled, created_at,
                    CASE WHEN json_valid(state_json) AND json_type(state_json, '$.records') = 'array'
                         THEN json_array_length(state_json, '$.records')
                         ELSE 0 END AS record_count,
                    CASE WHEN json_valid(state_json) AND json_type(state_json, '$.mistakes') = 'array'
                         THEN json_array_length(state_json, '$.mistakes')
                         ELSE 0 END AS mistake_count
             FROM users WHERE id = ?`
          )
          .get(targetId);

        sendJson(res, 200, {
          user: toAdminUserSummary(updatedRow),
        });
        return;
      }

      sendError(res, 404, 'API endpoint not found');
    } catch (err) {
      const status = Number(err?.statusCode) || 500;
      const message =
        status >= 500 ? '服务器内部错误，请稍后重试' : err?.message || '请求处理失败';
      if (status >= 500) {
        console.error('[gz-study-server]', err);
      }
      if (!res.headersSent) {
        sendError(res, status, message);
      } else {
        res.end();
      }
    }
  });

  return { server, db, dbPath };
}

const isMainEntry =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

/**
 * Minimal multipart/form-data single-file reader (field name: "file").
 * Avoids adding a dependency for the common parent-upload path.
 * @param {import('node:http').IncomingMessage} req
 * @param {number} maxBytes
 * @returns {Promise<{ buffer: Buffer, mimeType: string, filename: string }>}
 */
function readMultipartFile(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const contentType = String(req.headers['content-type'] || '');
    const boundaryMatch = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType);
    if (!contentType.includes('multipart/form-data') || !boundaryMatch) {
      const err = new Error('Content-Type 必须为 multipart/form-data');
      err.statusCode = 400;
      reject(err);
      return;
    }
    const boundary = boundaryMatch[1] || boundaryMatch[2];
    const chunks = [];
    let total = 0;
    let settled = false;

    req.on('data', (chunk) => {
      if (settled) return;
      total += chunk.length;
      if (total > maxBytes) {
        settled = true;
        const err = new Error('上传内容过大');
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      try {
        const raw = Buffer.concat(chunks);
        const sep = Buffer.from(`--${boundary}`);
        let start = raw.indexOf(sep);
        if (start < 0) throw new Error('无效的 multipart 边界');
        start += sep.length;
        if (raw[start] === 13 && raw[start + 1] === 10) start += 2;

        const next = raw.indexOf(sep, start);
        const part = raw.subarray(start, next > 0 ? next - 2 : raw.length);
        const headerEnd = part.indexOf('\r\n\r\n');
        if (headerEnd < 0) throw new Error('无效的 multipart 分段');
        const headerText = part.subarray(0, headerEnd).toString('utf8');
        const body = part.subarray(headerEnd + 4);

        if (!/name="file"/i.test(headerText)) {
          throw new Error('请使用表单字段名 file 上传文件');
        }
        const filenameMatch = /filename="([^"]*)"/i.exec(headerText);
        const mimeMatch = /Content-Type:\s*([^\r\n]+)/i.exec(headerText);
        resolve({
          buffer: body,
          filename: filenameMatch ? filenameMatch[1] : 'upload',
          mimeType: mimeMatch ? mimeMatch[1].trim() : 'application/octet-stream',
        });
      } catch (err) {
        err.statusCode = err.statusCode || 400;
        reject(err);
      }
    });

    req.on('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

if (isMainEntry) {
  enforceAdminPasswordEnv();

  const port = Number(process.env.PORT || 3001);
  const host = process.env.HOST || '0.0.0.0';
  const { server, db, dbPath } = createAppServer();

  server.listen(port, host, () => {
    console.log(
      `[gz-study] Server listening on http://${host}:${port} (SQLite: ${dbPath})`
    );
  });

  const shutdown = () => {
    server.close(() => {
      try {
        db.close();
      } catch {
        // Ignore already-closed DB
      }
      process.exit(0);
    });
    server.closeIdleConnections?.();
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
