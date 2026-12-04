import fs from 'fs';
import path from 'path';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  claimFirstRunPasscode,
  createAdminSessionToken,
  getAdminAuthMode,
  verifyAdminPasscode,
  verifyAdminSessionToken,
} from '../lib/auth/admin-auth';

const PASSCODE_FILE = path.join(process.cwd(), '.admin-passcode.json');
const originalExists = fs.existsSync(PASSCODE_FILE);
const originalContent = originalExists ? fs.readFileSync(PASSCODE_FILE, 'utf8') : null;

function resetAuthState() {
  if (fs.existsSync(PASSCODE_FILE)) {
    fs.unlinkSync(PASSCODE_FILE);
  }
  const g = globalThis as unknown as { __batteryCatalogAdminAuth?: Record<string, unknown> };
  if (g.__batteryCatalogAdminAuth) {
    delete g.__batteryCatalogAdminAuth.claimedHash;
    delete g.__batteryCatalogAdminAuth.claimedSalt;
    delete g.__batteryCatalogAdminAuth.ephemeralSecret;
  }
}

describe('admin-auth', () => {
  beforeEach(() => {
    resetAuthState();
  });

  afterAll(() => {
    resetAuthState();
    if (originalExists && originalContent !== null) {
      fs.writeFileSync(PASSCODE_FILE, originalContent, { encoding: 'utf8', mode: 0o600 });
    }
  });

  it('defaults to claim_required when no .admin-passcode.json or .env ADMIN_PASSCODE exists', () => {
    const modeResult = getAdminAuthMode();
    expect(modeResult.mode).toBe('claim_required');
  });

  it('rejects passcodes shorter than 6 characters during claim', () => {
    const result = claimFirstRunPasscode('12345');
    expect(result.ok).toBe(false);
    expect(getAdminAuthMode().mode).toBe('claim_required');
  });

  it('allows claiming a 6+ character passcode, verifies it, and issues valid session tokens', () => {
    const claimed = claimFirstRunPasscode('admin1234');
    expect(claimed.ok).toBe(true);
    expect(getAdminAuthMode().mode).toBe('claimed');

    expect(verifyAdminPasscode('admin1234')).toBe(true);
    expect(verifyAdminPasscode('wrongpass')).toBe(false);

    const token = createAdminSessionToken();
    expect(verifyAdminSessionToken(token)).toBe(true);
    expect(verifyAdminSessionToken(`${token}tampered`)).toBe(false);
  });
});
