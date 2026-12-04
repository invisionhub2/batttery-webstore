import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { sql } from 'drizzle-orm';
import { requireAdminAuth } from '@/lib/auth/admin-auth';
import { getDb } from '@/database/client';
import { assetCleanupJobsTable } from '@/database/schema/admin-lifecycle.schema';
import {
  listCleanupJobs,
  processCleanupJob,
  processDueCleanupJobs,
} from '@/lib/admin/cloudinary-cleanup.service';

const runSchema = z.object({
  jobId: z.string().uuid().optional(),
  forceRetryFailed: z.boolean().optional().default(false),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export async function GET(request: NextRequest) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  try {
    const status = request.nextUrl.searchParams.get('status') || 'ALL';
    const db = getDb();
    const [jobs, countsRes] = await Promise.all([
      listCleanupJobs(status, 100),
      db
        .select({
          total: sql<number>`COUNT(*)::int`,
          pending: sql<number>`COUNT(*) FILTER (WHERE ${assetCleanupJobsTable.status} IN ('PENDING', 'PROCESSING'))::int`,
          completed: sql<number>`COUNT(*) FILTER (WHERE ${assetCleanupJobsTable.status} = 'COMPLETED')::int`,
          failed: sql<number>`COUNT(*) FILTER (WHERE ${assetCleanupJobsTable.status} = 'FAILED')::int`,
          skippedShared: sql<number>`COUNT(*) FILTER (WHERE ${assetCleanupJobsTable.status} = 'SKIPPED_SHARED')::int`,
          skippedUnowned: sql<number>`COUNT(*) FILTER (WHERE ${assetCleanupJobsTable.status} = 'SKIPPED_UNOWNED')::int`,
        })
        .from(assetCleanupJobsTable),
    ]);

    return NextResponse.json({
      jobs,
      counts: countsRes[0] ?? {
        total: 0,
        pending: 0,
        completed: 0,
        failed: 0,
        skippedShared: 0,
        skippedUnowned: 0,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load cleanup queue.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    // Allow empty body
  }

  const parsed = runSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid cleanup execution payload.' }, { status: 400 });
  }

  try {
    if (parsed.data.jobId) {
      const result = await processCleanupJob(parsed.data.jobId);
      if (!result) {
        return NextResponse.json({ error: 'Cleanup job not found.' }, { status: 404 });
      }
      return NextResponse.json({ results: [result] });
    }

    const results = await processDueCleanupJobs({
      limit: parsed.data.limit,
      forceRetryFailed: parsed.data.forceRetryFailed,
    });
    return NextResponse.json({ processed: results.length, results });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to run cleanup jobs.' },
      { status: 500 }
    );
  }
}
