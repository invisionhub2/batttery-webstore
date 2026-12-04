import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/auth/admin-auth';
import { listAuditLogs } from '@/lib/admin/audit.service';

export async function GET(request: NextRequest) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  try {
    const action = request.nextUrl.searchParams.get('action') || undefined;
    const entityType = request.nextUrl.searchParams.get('entityType') || undefined;
    const search = request.nextUrl.searchParams.get('search') || undefined;
    const limit = Number(request.nextUrl.searchParams.get('limit') || 60);
    const offset = Number(request.nextUrl.searchParams.get('offset') || 0);

    const logs = await listAuditLogs({ action, entityType, search, limit, offset });
    return NextResponse.json({ logs });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load audit logs.' },
      { status: 500 }
    );
  }
}
