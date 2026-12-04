import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  claimFirstRunPasscode,
  createAdminSessionToken,
  getAdminAuthMode,
  requireAdminAuth,
  updateAdminPasscode,
  verifyAdminPasscode,
  verifyAdminSessionToken,
} from '@/lib/auth/admin-auth';
import { recordAuditLog } from '@/lib/admin/audit.service';

const authBodySchema = z.object({
  action: z.enum(['login', 'claim']).default('login'),
  passcode: z.string().min(1, 'Passcode is required').max(128),
});

const rotatePasscodeSchema = z.object({
  currentPasscode: z.string().min(1, 'Current passcode is required').max(128),
  newPasscode: z.string().min(6, 'New passcode must be at least 6 characters').max(128),
});

export async function GET(request: NextRequest) {
  const { mode } = getAdminAuthMode();
  const authHeader = request.headers.get('authorization') || '';
  const token = authHeader.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  const authenticated = token ? verifyAdminSessionToken(token) : false;

  return NextResponse.json({
    mode,
    authenticated,
  });
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = authBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid credentials payload.' },
      { status: 400 }
    );
  }

  const { action, passcode } = parsed.data;
  const { mode } = getAdminAuthMode();

  if (action === 'claim' && mode === 'claim_required') {
    const claimResult = claimFirstRunPasscode(passcode);
    if (!claimResult.ok) {
      return NextResponse.json({ error: claimResult.error }, { status: 400 });
    }
    const token = createAdminSessionToken();
    await recordAuditLog({
      action: 'ADMIN_PASSCODE_CLAIMED',
      entityType: 'admin_auth',
      summary: 'Initial administrator passcode claimed via first-run setup.',
    });
    return NextResponse.json({
      authenticated: true,
      mode: 'claimed',
      token,
    });
  }

  if (!verifyAdminPasscode(passcode)) {
    return NextResponse.json({ error: 'Invalid admin passcode.' }, { status: 401 });
  }

  const token = createAdminSessionToken();
  await recordAuditLog({
    action: 'ADMIN_LOGIN',
    entityType: 'admin_auth',
    summary: 'Administrator signed in.',
  });
  return NextResponse.json({
    authenticated: true,
    mode,
    token,
  });
}

export async function PATCH(request: NextRequest) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = rotatePasscodeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid passcode update payload.' },
      { status: 400 }
    );
  }

  const result = updateAdminPasscode(parsed.data.currentPasscode, parsed.data.newPasscode);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  await recordAuditLog({
    action: 'ADMIN_PASSCODE_ROTATED',
    entityType: 'admin_auth',
    summary: 'Administrator passcode updated.',
  });

  return NextResponse.json({ updated: true });
}
