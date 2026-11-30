import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const SERVER_ENTRY = path.join(ROOT_DIR, 'server', 'index.mjs');

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 3199;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

function cleanupDbFiles(dbPath) {
  for (const suffix of ['', '-wal', '-shm']) {
    try {
      fs.rmSync(`${dbPath}${suffix}`, { force: true });
    } catch {
      // Ignore cleanup errors
    }
  }
}

async function waitForHealth(baseUrl, getLogs) {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) return;
    } catch {
      // Retry until server is listening
    }
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error(`Server failed to become healthy:\n${getLogs()}`);
}

async function requestJson(baseUrl, method, urlPath, body = undefined, token = null) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body:
      body !== undefined
        ? typeof body === 'string'
          ? body
          : JSON.stringify(body)
        : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // Non-JSON response
  }
  return { status: res.status, headers: res.headers, text, json };
}

function startServer(port, dbPath, extraEnv = {}) {
  const proc = spawn(process.execPath, [SERVER_ENTRY], {
    cwd: ROOT_DIR,
    env: {
      ...process.env,
      PORT: String(port),
      HOST: '127.0.0.1',
      DB_PATH: dbPath,
      AUTH_RATE_LIMIT_MAX: '200',
      ...extraEnv,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let logs = '';
  proc.stdout.on('data', (d) => {
    logs += d.toString();
  });
  proc.stderr.on('data', (d) => {
    logs += d.toString();
  });
  return { proc, getLogs: () => logs };
}

async function stopServer(proc) {
  if (!proc || proc.killed) return;
  proc.kill('SIGTERM');
  await new Promise((r) => setTimeout(r, 250));
  if (!proc.killed) {
    proc.kill('SIGKILL');
  }
}

async function main() {
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gz-study-api-test-'));
  const prodDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gz-study-api-prod-'));
  const tempDb = path.join(tempDir, 'test.db');
  const prodDb = path.join(prodDir, 'prod.db');

  const { proc, getLogs } = startServer(port, tempDb);

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      passed++;
      console.log(`PASS: ${name}`);
    } catch (err) {
      failed++;
      console.error(`FAIL: ${name}\n  ${err?.stack || err}`);
    }
  }

  try {
    await waitForHealth(baseUrl, getLogs);

    await test('GET /api/health returns 200 ok', async () => {
      const r = await requestJson(baseUrl, 'GET', '/api/health');
      assert.equal(r.status, 200);
      assert.equal(r.json?.ok, true);
      assert.equal(r.json?.db, 'sqlite');
    });

    await test('POST /api/auth/register rejects invalid inputs, boolean grade, and JSON arrays', async () => {
      const r1 = await requestJson(baseUrl, 'POST', '/api/auth/register', {
        username: 'ab',
        password: 'password123',
      });
      assert.equal(r1.status, 400);

      const r2 = await requestJson(baseUrl, 'POST', '/api/auth/register', {
        username: 'valid_user',
        password: '123',
      });
      assert.equal(r2.status, 400);

      const r3 = await requestJson(baseUrl, 'POST', '/api/auth/register', {
        username: 'valid_user',
        password: 'password123',
        role: 'admin',
      });
      assert.equal(r3.status, 403);

      const r4 = await requestJson(baseUrl, 'POST', '/api/auth/register', {
        username: 'valid_user',
        password: 'password123',
        grade: true,
      });
      assert.equal(r4.status, 400);

      const r5 = await requestJson(baseUrl, 'POST', '/api/auth/register', '[]');
      assert.equal(r5.status, 400);

      const r6 = await requestJson(baseUrl, 'POST', '/api/auth/register', '{bad json');
      assert.equal(r6.status, 400);
    });

    let parentToken = '';
    let user2Token = '';
    let user2Id = '';

    await test('POST /api/auth/register always creates parent role with childName & pinEnabled=false, and rejects case-insensitive duplicate', async () => {
      const rp = await requestJson(baseUrl, 'POST', '/api/auth/register', {
        username: 'TestParent1',
        password: 'password123',
        childName: '小测孩子',
        grade: 4,
      });
      assert.equal(rp.status, 201);
      assert.ok(rp.json?.token);
      assert.equal(rp.json.user.role, 'parent');
      assert.equal(rp.json.user.name, '小测孩子');
      assert.equal(rp.json.user.grade, 4);
      assert.equal(rp.json.state.parentSettings.pinEnabled, false);
      parentToken = rp.json.token;

      const rs = await requestJson(baseUrl, 'POST', '/api/auth/register', {
        username: 'TestStudent1',
        password: 'password123',
        role: 'student',
        grade: 3,
      });
      assert.equal(rs.status, 201);
      assert.equal(rs.json.user.role, 'parent');
      user2Token = rs.json.token;
      user2Id = rs.json.user.id;

      const rDup = await requestJson(baseUrl, 'POST', '/api/auth/register', {
        username: 'teststudent1',
        password: 'password123',
      });
      assert.equal(rDup.status, 409);
    });

    await test('PATCH /api/auth/profile updates childName and grade', async () => {
      const rProf = await requestJson(
        baseUrl,
        'PATCH',
        '/api/auth/profile',
        { childName: '新名字', grade: 6 },
        user2Token
      );
      assert.equal(rProf.status, 200);
      assert.equal(rProf.json.user.name, '新名字');
      assert.equal(rProf.json.user.grade, 6);

      const rBadProf = await requestJson(
        baseUrl,
        'PATCH',
        '/api/auth/profile',
        { childName: '   ', grade: 7 },
        user2Token
      );
      assert.equal(rBadProf.status, 400);
    });

    await test('POST /api/auth/login supports case-insensitive username, /me, and /logout', async () => {
      const rLogin = await requestJson(baseUrl, 'POST', '/api/auth/login', {
        username: 'teststudent1',
        password: 'password123',
      });
      assert.equal(rLogin.status, 200);
      const tok = rLogin.json.token;

      const rMe = await requestJson(baseUrl, 'GET', '/api/auth/me', undefined, tok);
      assert.equal(rMe.status, 200);
      assert.equal(rMe.json.user.username, 'TestStudent1');

      const rOut = await requestJson(baseUrl, 'POST', '/api/auth/logout', undefined, tok);
      assert.equal(rOut.status, 200);

      const rMeAfter = await requestJson(baseUrl, 'GET', '/api/auth/me', undefined, tok);
      assert.equal(rMeAfter.status, 401);
    });

    await test('POST /api/user/sync updates valid state (including pinEnabled) and rejects invalid payloads', async () => {
      const rSync = await requestJson(
        baseUrl,
        'POST',
        '/api/user/sync',
        {
          grade: 5,
          name: '小测同学',
          state: {
            streakDays: 3,
            todayAnsweredCount: 10,
            lastPracticeDate: '2026-11-30',
            parentSettings: {
              pinEnabled: true,
              pin: '5678',
              lockGrade: true,
              defaultGrade: 5,
              lockDifficulty: true,
              defaultDifficulty: 'advanced',
              dailyGoalCount: 30,
            },
            records: [{ id: 'r1', score: 100 }],
            mistakes: [{ questionId: 'q1', wrongCount: 1 }],
          },
        },
        user2Token
      );
      assert.equal(rSync.status, 200);
      assert.equal(rSync.json.user.grade, 5);
      assert.equal(rSync.json.state.parentSettings.pinEnabled, true);
      assert.equal(rSync.json.state.parentSettings.pin, '5678');

      const rArr = await requestJson(baseUrl, 'POST', '/api/user/sync', '[]', user2Token);
      assert.equal(rArr.status, 400);

      const rBadDate = await requestJson(
        baseUrl,
        'POST',
        '/api/user/sync',
        { state: { lastPracticeDate: 'not-a-date' } },
        user2Token
      );
      assert.equal(rBadDate.status, 400);

      const rBadRecords = await requestJson(
        baseUrl,
        'POST',
        '/api/user/sync',
        { state: { records: ['bad-item'] } },
        user2Token
      );
      assert.equal(rBadRecords.status, 400);

      const rBoolGrade = await requestJson(
        baseUrl,
        'POST',
        '/api/user/sync',
        { grade: true },
        user2Token
      );
      assert.equal(rBoolGrade.status, 400);
    });

    await test('GET /api/questions/custom returns 401 on invalid Bearer token and 200 anonymously', async () => {
      const rAnon = await requestJson(baseUrl, 'GET', '/api/questions/custom');
      assert.equal(rAnon.status, 200);
      assert.ok(rAnon.json.questions.length >= 5);

      const rBadTok = await requestJson(
        baseUrl,
        'GET',
        '/api/questions/custom',
        undefined,
        'invalid-token-123'
      );
      assert.equal(rBadTok.status, 401);
    });

    await test('Custom questions CRUD, visibility, validation, and malformed URI param handling', async () => {
      const rMismatchAns = await requestJson(
        baseUrl,
        'POST',
        '/api/questions/custom',
        {
          grade: 3,
          semester: 'upper',
          subject: 'math',
          type: 'single',
          stem: '2+3=?',
          options: ['A. 4', 'B. 5'],
          answer: 'C. 6',
        },
        parentToken
      );
      assert.equal(rMismatchAns.status, 400);

      const rParPost = await requestJson(
        baseUrl,
        'POST',
        '/api/questions/custom',
        {
          grade: 3,
          semester: 'upper',
          subject: 'math',
          type: 'single',
          stem: '2+3=?',
          options: ['A. 4', 'B. 5'],
          answer: 'B. 5',
          isPublic: false,
        },
        parentToken
      );
      assert.equal(rParPost.status, 201);
      const qId = rParPost.json.items[0].id;

      const rOtherGet = await requestJson(
        baseUrl,
        'GET',
        '/api/questions/custom',
        undefined,
        user2Token
      );
      assert.equal(rOtherGet.status, 200);
      assert.equal(
        rOtherGet.json.questions.some((q) => q.id === qId),
        false
      );

      const rParPut = await requestJson(
        baseUrl,
        'PUT',
        `/api/questions/custom/${qId}`,
        {
          stem: '2+4=?',
          options: ['A. 5', 'B. 6'],
          answer: 'B. 6',
        },
        parentToken
      );
      assert.equal(rParPut.status, 200);
      assert.equal(rParPut.json.item.stem, '2+4=?');

      const rMalformedUri = await requestJson(
        baseUrl,
        'DELETE',
        '/api/questions/custom/%ZZ',
        undefined,
        parentToken
      );
      assert.equal(rMalformedUri.status, 400);

      const rDel = await requestJson(
        baseUrl,
        'DELETE',
        `/api/questions/custom/${qId}`,
        undefined,
        parentToken
      );
      assert.equal(rDel.status, 200);
    });

    await test('Media upload (image & audio), RBAC, validation, and GET /api/media/:filename', async () => {
      const samplePng = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
      const sampleMp3 = Buffer.from('49443303000000000000', 'hex');

      const rUser2Upload = await requestJson(
        baseUrl,
        'POST',
        '/api/media/upload',
        {
          filename: 'pic.png',
          mimeType: 'image/png',
          dataBase64: samplePng.toString('base64'),
        },
        user2Token
      );
      assert.equal(rUser2Upload.status, 201);

      const rBadMime = await requestJson(
        baseUrl,
        'POST',
        '/api/media/upload',
        {
          filename: 'script.js',
          mimeType: 'application/javascript',
          dataBase64: Buffer.from('alert(1)').toString('base64'),
        },
        parentToken
      );
      assert.equal(rBadMime.status, 400);

      const rImg = await requestJson(
        baseUrl,
        'POST',
        '/api/media/upload',
        {
          filename: 'clock.png',
          mimeType: 'image/png',
          dataBase64: samplePng.toString('base64'),
        },
        parentToken
      );
      assert.equal(rImg.status, 201);
      assert.equal(rImg.json.kind, 'image');
      assert.ok(rImg.json.url.startsWith('/api/media/'));

      const rAudio = await requestJson(
        baseUrl,
        'POST',
        '/api/media/upload',
        {
          filename: 'listen.mp3',
          mimeType: 'audio/mpeg',
          dataBase64: sampleMp3.toString('base64'),
        },
        parentToken
      );
      assert.equal(rAudio.status, 201);
      assert.equal(rAudio.json.kind, 'audio');
      assert.ok(rAudio.json.url.startsWith('/api/media/'));

      const rGetImg = await fetch(`${baseUrl}${rImg.json.url}`);
      assert.equal(rGetImg.status, 200);
      assert.equal(rGetImg.headers.get('content-type'), 'image/png');
      const imgBuf = Buffer.from(await rGetImg.arrayBuffer());
      assert.deepEqual(imgBuf, samplePng);

      const rGetBad = await fetch(`${baseUrl}/api/media/..%2Fsecret.txt`);
      assert.equal(rGetBad.status, 400);

      const rGetMissing = await fetch(`${baseUrl}/api/media/nonexistent-file-123.png`);
      assert.equal(rGetMissing.status, 404);

      // Create & update listening, speaking, and illustrated questions
      const rBadListen = await requestJson(
        baseUrl,
        'POST',
        '/api/questions/custom',
        {
          grade: 3,
          semester: 'upper',
          subject: 'english',
          type: 'listening',
          stem: 'Listen and choose',
          options: ['A. cat', 'B. dog'],
          answer: 'A. cat',
        },
        parentToken
      );
      assert.equal(rBadListen.status, 400);

      const rBadUrl = await requestJson(
        baseUrl,
        'POST',
        '/api/questions/custom',
        {
          grade: 3,
          semester: 'upper',
          subject: 'math',
          type: 'fill',
          stem: 'Look at the picture',
          answer: '12',
          imageUrl: 'javascript:alert(1)',
        },
        parentToken
      );
      assert.equal(rBadUrl.status, 400);

      const rListen = await requestJson(
        baseUrl,
        'POST',
        '/api/questions/custom',
        {
          grade: 3,
          semester: 'upper',
          subject: 'english',
          type: 'listening',
          stem: '听录音，选出你听到的动物。',
          listeningText: 'I have a cute cat.',
          audioUrl: rAudio.json.url,
          options: ['A. cat', 'B. dog'],
          answer: 'A. cat',
          imageUrl: rImg.json.url,
          imageCaption: '小猫示意图',
        },
        parentToken
      );
      assert.equal(rListen.status, 201);
      const listenItem = rListen.json.items[0];
      assert.equal(listenItem.type, 'listening');
      assert.equal(listenItem.audioUrl, rAudio.json.url);
      assert.equal(listenItem.imageUrl, rImg.json.url);

      const rSpeak = await requestJson(
        baseUrl,
        'POST',
        '/api/questions/custom',
        {
          grade: 3,
          semester: 'upper',
          subject: 'english',
          type: 'speaking',
          stem: '跟读下面的问候语：',
          speakingTarget: 'Good morning, Miss White!',
          speakingPhonetic: '/ɡʊd ˈmɔːnɪŋ/',
          svgPreset: 'en-classroom-desk',
        },
        parentToken
      );
      assert.equal(rSpeak.status, 201);
      const speakItem = rSpeak.json.items[0];
      assert.equal(speakItem.type, 'speaking');
      assert.equal(speakItem.answer, 'Good morning, Miss White!');
      assert.equal(speakItem.speakingPhonetic, '/ɡʊd ˈmɔːnɪŋ/');
      assert.equal(speakItem.svgPreset, 'en-classroom-desk');

      const rSpeakPut = await requestJson(
        baseUrl,
        'PUT',
        `/api/questions/custom/${speakItem.id}`,
        {
          speakingTarget: 'Good afternoon, Miss White!',
        },
        parentToken
      );
      assert.equal(rSpeakPut.status, 200);
      assert.equal(rSpeakPut.json.item.answer, 'Good afternoon, Miss White!');
    });

    await test('Admin endpoints, last-admin protection, and session revocation on disable/password/role change', async () => {
      const rAdm = await requestJson(baseUrl, 'POST', '/api/auth/login', {
        username: process.env.ADMIN_USERNAME || 'admin',
        password: process.env.ADMIN_PASSWORD || 'GzStudy@2026',
      });
      assert.equal(rAdm.status, 200);
      const adminToken = rAdm.json.token;

      const rParentUsers = await requestJson(
        baseUrl,
        'GET',
        '/api/admin/users',
        undefined,
        user2Token
      );
      assert.equal(rParentUsers.status, 403);

      const rOv = await requestJson(baseUrl, 'GET', '/api/admin/overview', undefined, adminToken);
      assert.equal(rOv.status, 200);
      assert.ok(rOv.json.totalUsers >= 3);
      assert.ok(rOv.json.totalRecords >= 1);

      const rUsers = await requestJson(baseUrl, 'GET', '/api/admin/users', undefined, adminToken);
      assert.equal(rUsers.status, 200);
      assert.ok(rUsers.json.users.length >= 3);

      const rLastAdm = await requestJson(
        baseUrl,
        'PATCH',
        '/api/admin/users/acc-admin',
        { disabled: true },
        adminToken
      );
      assert.equal(rLastAdm.status, 400);

      const rMalformed = await requestJson(
        baseUrl,
        'PATCH',
        '/api/admin/users/%ZZ',
        { disabled: false },
        adminToken
      );
      assert.equal(rMalformed.status, 400);

      // Disable user2 revokes session
      const rDis = await requestJson(
        baseUrl,
        'PATCH',
        `/api/admin/users/${user2Id}`,
        { disabled: true },
        adminToken
      );
      assert.equal(rDis.status, 200);
      const rUser2Me = await requestJson(baseUrl, 'GET', '/api/auth/me', undefined, user2Token);
      assert.equal(rUser2Me.status, 401);

      // Register a fresh user for password reset & role change session revocation checks
      const rFresh = await requestJson(baseUrl, 'POST', '/api/auth/register', {
        username: 'reset_target',
        password: 'password123',
        childName: '重置测试',
        grade: 2,
      });
      assert.equal(rFresh.status, 201);
      const targetId = rFresh.json.user.id;
      const targetToken1 = rFresh.json.token;

      const rReset = await requestJson(
        baseUrl,
        'PATCH',
        `/api/admin/users/${targetId}`,
        { newPassword: 'newpassword456' },
        adminToken
      );
      assert.equal(rReset.status, 200);

      const rMeAfterReset = await requestJson(baseUrl, 'GET', '/api/auth/me', undefined, targetToken1);
      assert.equal(rMeAfterReset.status, 401);

      // Role change revokes session & student role is forbidden from custom question creation / admin overview
      const rLogin2 = await requestJson(baseUrl, 'POST', '/api/auth/login', {
        username: 'reset_target',
        password: 'newpassword456',
      });
      assert.equal(rLogin2.status, 200);
      const targetToken2 = rLogin2.json.token;

      const rRole = await requestJson(
        baseUrl,
        'PATCH',
        `/api/admin/users/${targetId}`,
        { role: 'student' },
        adminToken
      );
      assert.equal(rRole.status, 200);

      const rMeAfterRole = await requestJson(baseUrl, 'GET', '/api/auth/me', undefined, targetToken2);
      assert.equal(rMeAfterRole.status, 401);

      const rStuLogin = await requestJson(baseUrl, 'POST', '/api/auth/login', {
        username: 'reset_target',
        password: 'newpassword456',
      });
      assert.equal(rStuLogin.status, 200);
      const stuTok = rStuLogin.json.token;

      const rStuPost = await requestJson(
        baseUrl,
        'POST',
        '/api/questions/custom',
        { grade: 3, semester: 'upper', subject: 'math', type: 'fill', stem: '1+1=?', answer: '2' },
        stuTok
      );
      assert.equal(rStuPost.status, 403);

      const rStuOv = await requestJson(baseUrl, 'GET', '/api/admin/overview', undefined, stuTok);
      assert.equal(rStuOv.status, 403);
    });
  } finally {
    await stopServer(proc);
    cleanupDbFiles(tempDb);
    fs.rmSync(tempDir, { recursive: true, force: true });
  }

  // Verify fresh DB only seeds acc-admin by default (without SEED_DEMO_USERS=true)
  const prodPort = await getFreePort();
  const prodBaseUrl = `http://127.0.0.1:${prodPort}`;
  const prodSrv = startServer(prodPort, prodDb);
  try {
    await waitForHealth(prodBaseUrl, prodSrv.getLogs);
    await test('Default DB seeding skips demo xiaoman/parent_lin accounts unless SEED_DEMO_USERS=true', async () => {
      const rAdm = await requestJson(prodBaseUrl, 'POST', '/api/auth/login', {
        username: process.env.ADMIN_USERNAME || 'admin',
        password: process.env.ADMIN_PASSWORD || 'GzStudy@2026',
      });
      assert.equal(rAdm.status, 200);

      const rUsers = await requestJson(
        prodBaseUrl,
        'GET',
        '/api/admin/users',
        undefined,
        rAdm.json.token
      );
      assert.equal(rUsers.status, 200);
      assert.equal(rUsers.json.users.length, 1);
      assert.equal(rUsers.json.users[0].id, 'acc-admin');
    });
  } finally {
    await stopServer(prodSrv.proc);
    cleanupDbFiles(prodDb);
    fs.rmSync(prodDir, { recursive: true, force: true });
  }

  console.log(`\nAPI TEST SUMMARY: passed=${passed}, failed=${failed}`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
