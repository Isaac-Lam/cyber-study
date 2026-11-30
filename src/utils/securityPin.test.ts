import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';

// Server helpers stay in .mjs; exercise them from Vitest via createRequire.
const require = createRequire(import.meta.url);
const security = require('../../server/security.mjs');

describe('server security helpers', () => {
  it('rejects known default admin passwords', () => {
    expect(security.assertStrongAdminPassword('GzStudy@2026').ok).toBe(false);
    expect(security.assertStrongAdminPassword('ReplaceWithYourOwnStrongPass#2026').ok).toBe(
      true
    );
  });

  it('hashes and verifies PIN with timing-safe compare', async () => {
    const hash = await security.hashPin('5678');
    expect(hash.includes(':')).toBe(true);
    expect(await security.verifyPin('5678', hash)).toBe(true);
    expect(await security.verifyPin('0000', hash)).toBe(false);
  });
});
