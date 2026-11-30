import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  authenticateRequest,
  createSession,
  deleteSession,
  deleteUserSessions,
  extractBearerToken,
  hashPassword,
  verifyPassword,
} from './auth.mjs';
import {
  createDefaultState,
  generateQuestionId,
  generateUserId,
  initDatabase,
  normalizeCustomQuestionInput,
  normalizeParentSettings,
  parseUserState,
  rowToCustomQuestion,
  toAdminUserSummary,
  toPublicUser,
} from './db.mjs';

const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 MB
const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,24}$/;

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
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
};

function applySecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
}

function sendJson(res, statusCode, data) {
  const payload = JSON.stringify(data);
  applySecurityHeaders(res);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

function sendError(res, statusCode, message) {
  sendJson(res, statusCode, { error: message });
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let settled = false;

    req.on('data', (chunk) => {
      if (settled) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        settled = true;
        const err = new Error('请求体超出 2MB 限制');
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
        if (!parsed || typeof parsed !== 'object') {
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

function serveStaticFile(req, res, filePath, isAsset) {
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
  };

  if (req.method === 'HEAD') {
    res.writeHead(200, headers);
    res.end();
    return;
  }

  const stream = fs.createReadStream(filePath);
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
      serveStaticFile(req, res, candidate, isAsset);
      return;
    }
  }

  // Missing static asset files should return 404 rather than HTML
  if (decodedPath.startsWith('/assets/')) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }

  serveStaticFile(req, res, indexHtml, false);
}

/**
 * Create the Node HTTP server + SQLite database handle.
 * @param {{ dbPath?: string, distDir?: string }} [options]
 */
export function createAppServer(options = {}) {
  const { db, dbPath } = initDatabase(options.dbPath);
  const distDir = path.resolve(options.distDir || path.resolve(process.cwd(), 'dist'));

  const server = http.createServer(async (req, res) => {
    const method = (req.method || 'GET').toUpperCase();
    const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
    const pathname = parsedUrl.pathname;

    try {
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
        const body = await readJsonBody(req);
        const username = typeof body.username === 'string' ? body.username.trim() : '';
        const password = typeof body.password === 'string' ? body.password : '';
        const rawRole = body.role;
        const role =
          rawRole === undefined || rawRole === null || rawRole === ''
            ? 'student'
            : String(rawRole).trim();

        if (!USERNAME_PATTERN.test(username)) {
          sendError(res, 400, '用户名需为 3–24 位字母、数字或下划线');
          return;
        }
        if (password.length < 6 || password.length > 128) {
          sendError(res, 400, '密码长度需在 6 至 128 位之间');
          return;
        }
        if (role === 'admin') {
          sendError(res, 403, '不允许直接注册管理员账号，仅支持学生或家长身份注册');
          return;
        }
        if (role !== 'student' && role !== 'parent') {
          sendError(res, 400, '身份仅支持 student 或 parent');
          return;
        }

        const grade =
          body.grade === undefined || body.grade === null ? 3 : Number(body.grade);
        if (!Number.isInteger(grade) || grade < 1 || grade > 6) {
          sendError(res, 400, '年级必须为 1 至 6 的整数');
          return;
        }

        const rawName = typeof body.name === 'string' ? body.name.trim() : '';
        const name = (rawName || username).slice(0, 32);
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
        const passwordHash = hashPassword(password);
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

        sendJson(res, 201, {
          token,
          user: toPublicUser(createdUser),
          state: initialState,
        });
        return;
      }

      // POST /api/auth/login
      if (method === 'POST' && pathname === '/api/auth/login') {
        const body = await readJsonBody(req);
        const username = typeof body.username === 'string' ? body.username.trim() : '';
        const password = typeof body.password === 'string' ? body.password : '';

        if (!username || !password) {
          sendError(res, 400, '请输入用户名和密码');
          return;
        }

        const row = db
          .prepare('SELECT * FROM users WHERE username = ?')
          .get(username);

        if (!row || !verifyPassword(password, row.password_hash)) {
          sendError(res, 401, '用户名或密码错误');
          return;
        }

        if (Number(row.disabled) === 1) {
          sendError(res, 403, '该账号已被管理员停用，请联系管理员启用');
          return;
        }

        const { token } = createSession(db, row.id);
        const state = parseUserState(row.state_json, Number(row.grade) || 3);

        sendJson(res, 200, {
          token,
          user: toPublicUser(row),
          state,
        });
        return;
      }

      // POST /api/auth/logout
      if (method === 'POST' && pathname === '/api/auth/logout') {
        const token = extractBearerToken(req);
        deleteSession(db, token);
        sendJson(res, 200, { ok: true });
        return;
      }

      // GET /api/auth/me
      if (method === 'GET' && pathname === '/api/auth/me') {
        const auth = requireAuth(db, req, res);
        if (!auth) return;

        const state = parseUserState(auth.user.state_json, Number(auth.user.grade) || 3);
        sendJson(res, 200, {
          user: toPublicUser(auth.user),
          state,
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
          const parsedGrade = Number(body.grade);
          if (!Number.isInteger(parsedGrade) || parsedGrade < 1 || parsedGrade > 6) {
            sendError(res, 400, '年级必须为 1 至 6 的整数');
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

        const nextState = {
          streakDays:
            Number.isInteger(incoming.streakDays) && incoming.streakDays >= 0
              ? incoming.streakDays
              : currentState.streakDays,
          todayAnsweredCount:
            Number.isInteger(incoming.todayAnsweredCount) && incoming.todayAnsweredCount >= 0
              ? incoming.todayAnsweredCount
              : currentState.todayAnsweredCount,
          lastPracticeDate:
            typeof incoming.lastPracticeDate === 'string' && incoming.lastPracticeDate.trim()
              ? incoming.lastPracticeDate.trim()
              : currentState.lastPracticeDate,
          parentSettings:
            incoming.parentSettings && typeof incoming.parentSettings === 'object'
              ? normalizeParentSettings(
                  incoming.parentSettings,
                  nextGrade,
                  currentState.parentSettings
                )
              : currentState.parentSettings,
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
          state: nextState,
        });
        return;
      }

      // GET /api/questions/custom
      if (method === 'GET' && pathname === '/api/questions/custom') {
        const auth = authenticateRequest(db, req);
        let rows;
        if (auth.user && !auth.error) {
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
          : [body.item && typeof body.item === 'object' ? body.item : body];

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
             textbook_pdf_path, china_textbook_path, china_textbook_url,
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
              item.china_textbook_path,
              item.china_textbook_url,
              item.difficulty,
              item.type,
              item.stem,
              item.options_json,
              item.answer,
              item.accepted_answers_json,
              item.explanation_json,
              item.knowledge_tag,
              now,
              now
            );
            createdIds.push(id);
          }
          db.exec('COMMIT');
        } catch (err) {
          db.exec('ROLLBACK');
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
        const questionId = decodeURIComponent(questionMatch[1]);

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
                 textbook_pdf_path = ?, china_textbook_path = ?, china_textbook_url = ?,
                 difficulty = ?, type = ?, stem = ?, options_json = ?, answer = ?,
                 accepted_answers_json = ?, explanation_json = ?, knowledge_tag = ?, updated_at = ?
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
            d.china_textbook_path,
            d.china_textbook_url,
            d.difficulty,
            d.type,
            d.stem,
            d.options_json,
            d.answer,
            d.accepted_answers_json,
            d.explanation_json,
            d.knowledge_tag,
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

        const userRows = db.prepare('SELECT grade, state_json FROM users').all();
        let totalRecords = 0;
        for (const u of userRows) {
          const parsed = parseUserState(u.state_json, Number(u.grade) || 3);
          totalRecords += parsed.records.length;
        }

        sendJson(res, 200, {
          totalUsers,
          totalCustomQuestions,
          totalRecords,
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
            'SELECT id, username, name, grade, role, avatar_emoji, disabled, state_json, created_at FROM users ORDER BY created_at ASC'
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

        const targetId = decodeURIComponent(adminUserMatch[1]);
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
          const g = Number(body.grade);
          if (!Number.isInteger(g) || g < 1 || g > 6) {
            sendError(res, 400, '年级必须为 1 至 6 的整数');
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
        if (body.newPassword !== undefined) {
          if (
            typeof body.newPassword !== 'string' ||
            body.newPassword.length < 6 ||
            body.newPassword.length > 128
          ) {
            sendError(res, 400, '新密码长度需在 6 至 128 位之间');
            return;
          }
          nextPasswordHash = hashPassword(body.newPassword);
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

        if (nextDisabled) {
          deleteUserSessions(db, targetId);
        }

        const updatedRow = db
          .prepare(
            'SELECT id, username, name, grade, role, avatar_emoji, disabled, state_json, created_at FROM users WHERE id = ?'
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

if (isMainEntry) {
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
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
