/**
 * Shared production safety helpers (weak passwords, CSP, PIN hashing).
 */

import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(crypto.scrypt);

/** Well-known / documented default passwords that must never ship to production. */
export const FORBIDDEN_ADMIN_PASSWORDS = new Set([
  'GzStudy@2026',
  'ChangeMeToStrongPassword@2026',
  'admin',
  'password',
  'Password1',
  '123456',
  '12345678',
  'admin123',
]);

export const MIN_PASSWORD_LENGTH = 8;

/**
 * @param {string | undefined} password
 * @returns {{ ok: true } | { ok: false, error: string }}
 */
export function assertStrongAdminPassword(password) {
  const value = String(password ?? '');
  if (!value) {
    return {
      ok: false,
      error:
        '必须通过环境变量 ADMIN_PASSWORD 设置管理员密码（勿使用文档中的默认口令）',
    };
  }
  if (value.length < MIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      error: `管理员密码长度至少 ${MIN_PASSWORD_LENGTH} 位`,
    };
  }
  if (FORBIDDEN_ADMIN_PASSWORDS.has(value)) {
    return {
      ok: false,
      error: '管理员密码为已知默认/弱口令，请在 .env 中更换为更强的密码后重启',
    };
  }
  return { ok: true };
}

/**
 * @param {string} password
 * @returns {{ ok: true } | { ok: false, error: string }}
 */
export function assertUserPasswordPolicy(password) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      error: `密码长度需在 ${MIN_PASSWORD_LENGTH} 至 128 位之间`,
    };
  }
  if (password.length > 128) {
    return {
      ok: false,
      error: `密码长度需在 ${MIN_PASSWORD_LENGTH} 至 128 位之间`,
    };
  }
  return { ok: true };
}

/**
 * Hash a 4-digit PIN with scrypt (same wire format as passwords: salt:hash).
 * @param {string} pin
 * @returns {Promise<string>}
 */
export async function hashPin(pin) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await scryptAsync(String(pin), salt, 64);
  return `${salt}:${Buffer.from(derived).toString('hex')}`;
}

/**
 * @param {string} pin
 * @param {string} storedHash
 * @returns {Promise<boolean>}
 */
export async function verifyPin(pin, storedHash) {
  if (typeof pin !== 'string' || typeof storedHash !== 'string') return false;
  if (!/^\d{4}$/.test(pin)) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex || keyHex.length % 2 !== 0) return false;
  try {
    const expected = Buffer.from(keyHex, 'hex');
    const actual = Buffer.from(await scryptAsync(pin, salt, expected.length));
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

/**
 * Build a restrictive-but-usable CSP for the SPA + API host.
 * @returns {string}
 */
export function buildContentSecurityPolicy() {
  const directives = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'self'",
    "form-action 'self'",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob:",
    "font-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    "script-src 'self'",
    "connect-src 'self'",
  ];
  // Only force HTTPS upgrades behind real TLS deployments.
  if (process.env.NODE_ENV === 'production' && process.env.ENABLE_HSTS !== 'false') {
    directives.push('upgrade-insecure-requests');
  }
  return directives.join('; ');
}

/**
 * Fail fast in production when ADMIN_PASSWORD is missing or weak.
 * Development may proceed with a warning unless FORCE_SECURE_ADMIN=true.
 * @param {{ nodeEnv?: string, adminPassword?: string, forceSecure?: boolean }} opts
 */
export function enforceAdminPasswordEnv(opts = {}) {
  const nodeEnv = opts.nodeEnv ?? process.env.NODE_ENV ?? 'development';
  const adminPassword = opts.adminPassword ?? process.env.ADMIN_PASSWORD;
  const forceSecure =
    opts.forceSecure ??
    (process.env.FORCE_SECURE_ADMIN === 'true' || nodeEnv === 'production');

  const check = assertStrongAdminPassword(adminPassword);
  if (check.ok) return { ok: true, warned: false };

  if (forceSecure) {
    const err = new Error(`[gz-study] ${check.error}`);
    err.code = 'WEAK_ADMIN_PASSWORD';
    throw err;
  }

  console.warn(`[gz-study] WARNING: ${check.error}`);
  return { ok: false, warned: true, error: check.error };
}
