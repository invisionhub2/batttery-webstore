import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';

const TOKEN_TTL_SECONDS = 60 * 60 * 8; // 8 hours
const PASSCODE_FILE_PATH = path.join(process.cwd(), '.admin-passcode.json');
const ENV_FILE_PATH = path.join(process.cwd(), '.env');

interface PersistedAdminAuth {
  salt?: string;
  hash?: string;
  sessionSecret?: string;
  updatedAt?: string;
}

interface AdminAuthRuntime {
  ephemeralSecret?: string;
  claimedHash?: string;
  claimedSalt?: string;
}

const globalForAuth = globalThis as unknown as {
  __batteryCatalogAdminAuth?: AdminAuthRuntime;
};

if (!globalForAuth.__batteryCatalogAdminAuth) {
  globalForAuth.__batteryCatalogAdminAuth = {};
}

const runtimeAuth = globalForAuth.__batteryCatalogAdminAuth;

function readPersistedAuth(): PersistedAdminAuth | null {
  try {
    if (!fs.existsSync(PASSCODE_FILE_PATH)) return null;
    const raw = fs.readFileSync(PASSCODE_FILE_PATH, 'utf8');
    return JSON.parse(raw) as PersistedAdminAuth;
  } catch {
    return null;
  }
}

function writePersistedAuth(next: PersistedAdminAuth): boolean {
  try {
    const existing = readPersistedAuth() ?? {};
    const merged: PersistedAdminAuth = {
      ...existing,
      ...next,
      updatedAt: new Date().toISOString(),
    };
    fs.writeFileSync(PASSCODE_FILE_PATH, JSON.stringify(merged, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    });
    return true;
  } catch {
    return false;
  }
}

function hasExplicitDotEnvPasscode(): boolean {
  try {
    if (!fs.existsSync(ENV_FILE_PATH)) return false;
    const raw = fs.readFileSync(ENV_FILE_PATH, 'utf8');
    return /^ADMIN_PASSCODE\s*=\s*["']?[^#\s"']+["']?/m.test(raw);
  } catch {
    return false;
  }
}

function getSigningSecret(): string {
  const envSecret = process.env.ADMIN_SESSION_SECRET?.trim();
  if (envSecret) return envSecret;

  const persisted = readPersistedAuth();
  if (persisted?.sessionSecret) {
    runtimeAuth.ephemeralSecret = persisted.sessionSecret;
    return persisted.sessionSecret;
  }

  if (!runtimeAuth.ephemeralSecret) {
    const generated = crypto.randomBytes(32).toString('hex');
    runtimeAuth.ephemeralSecret = generated;
    writePersistedAuth({ sessionSecret: generated });
  }
  return runtimeAuth.ephemeralSecret;
}

function sha256Buffer(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

export function getAdminAuthMode(): {
  mode: 'env' | 'claim_required' | 'claimed';
} {
  const persisted = readPersistedAuth();
  if (persisted?.hash && persisted?.salt) {
    return { mode: 'claimed' };
  }
  if (runtimeAuth.claimedHash && runtimeAuth.claimedSalt) {
    return { mode: 'claimed' };
  }
  if (hasExplicitDotEnvPasscode() && process.env.ADMIN_PASSCODE?.trim()) {
    return { mode: 'env' };
  }
  return { mode: 'claim_required' };
}

export function claimFirstRunPasscode(passcode: string): { ok: boolean; error?: string } {
  const { mode } = getAdminAuthMode();
  if (mode === 'env') {
    return { ok: false, error: 'ADMIN_PASSCODE is configured in .env.' };
  }
  if (mode === 'claimed') {
    return { ok: false, error: 'Admin passcode has already been set. Please sign in.' };
  }

  const trimmed = passcode.trim();
  if (trimmed.length < 6) {
    return { ok: false, error: 'Passcode must be at least 6 characters long.' };
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(trimmed, salt, 64).toString('hex');
  runtimeAuth.claimedSalt = salt;
  runtimeAuth.claimedHash = hash;

  const secret = getSigningSecret();
  writePersistedAuth({ salt, hash, sessionSecret: secret });

  return { ok: true };
}

export function updateAdminPasscode(
  currentPasscode: string,
  newPasscode: string
): { ok: boolean; error?: string } {
  const { mode } = getAdminAuthMode();
  if (mode === 'env') {
    return {
      ok: false,
      error: 'Passcode is managed via ADMIN_PASSCODE in server environment variables.',
    };
  }
  if (!verifyAdminPasscode(currentPasscode)) {
    return { ok: false, error: 'Current passcode is incorrect.' };
  }
  const trimmed = newPasscode.trim();
  if (trimmed.length < 6) {
    return { ok: false, error: 'New passcode must be at least 6 characters long.' };
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(trimmed, salt, 64).toString('hex');
  runtimeAuth.claimedSalt = salt;
  runtimeAuth.claimedHash = hash;
  const secret = getSigningSecret();
  writePersistedAuth({ salt, hash, sessionSecret: secret });
  return { ok: true };
}

export function verifyAdminPasscode(passcode: string): boolean {
  const trimmed = passcode.trim();
  if (!trimmed) return false;

  const persisted = readPersistedAuth();
  if (persisted?.hash && persisted?.salt) {
    const derived = crypto.scryptSync(trimmed, persisted.salt, 64);
    const stored = Buffer.from(persisted.hash, 'hex');
    if (derived.length === stored.length && crypto.timingSafeEqual(derived, stored)) {
      return true;
    }
  }

  if (runtimeAuth.claimedHash && runtimeAuth.claimedSalt) {
    const derived = crypto.scryptSync(trimmed, runtimeAuth.claimedSalt, 64);
    const stored = Buffer.from(runtimeAuth.claimedHash, 'hex');
    if (derived.length === stored.length && crypto.timingSafeEqual(derived, stored)) {
      return true;
    }
  }

  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode) {
    return crypto.timingSafeEqual(sha256Buffer(trimmed), sha256Buffer(envPasscode));
  }

  return false;
}

export function createAdminSessionToken(): string {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    role: 'admin',
    iat: now,
    exp: now + TOKEN_TTL_SECONDS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

export function verifyAdminSessionToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return false;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payloadB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sigB64, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    const now = Math.floor(Date.now() / 1000);
    return parsed.role === 'admin' && typeof parsed.exp === 'number' && parsed.exp > now;
  } catch {
    return false;
  }
}

export function requireAdminAuth(request: NextRequest): NextResponse | null {
  const authHeader = request.headers.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();

  if (!token || !verifyAdminSessionToken(token)) {
    return NextResponse.json(
      { error: 'Unauthorized. Valid admin authentication token is required.' },
      { status: 401 }
    );
  }
  return null;
}
