import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  claimFirstRunPasscode,
  createAdminSessionToken,
  getAdminAuthMode,
  verifyAdminPasscode,
  verifyAdminSessionToken,
} from '@/lib/auth/admin-auth';

const authBodySchema = z.object({
  action: z.enum(['login', 'claim']).default('login'),
  passcode: z.string().min(1, 'Passcode is required').max(128),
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
  return NextResponse.json({
    authenticated: true,
    mode,
    token,
  });
}
