import { NextRequest, NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { requireAdminAuth } from '@/lib/auth/admin-auth';
import { getDb } from '@/database/client';
import { importBatchesTable } from '@/database/schema/admin-lifecycle.schema';
import { createStagedImportBatch } from '@/lib/admin/import-batch.service';

export async function GET(request: NextRequest) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  try {
    const status = request.nextUrl.searchParams.get('status')?.trim();
    const db = getDb();
    const base = db.select().from(importBatchesTable);
    const batches =
      status && status !== 'ALL'
        ? await base
            .where(eq(importBatchesTable.status, status as never))
            .orderBy(desc(importBatchesTable.createdAt))
            .limit(100)
        : await base.orderBy(desc(importBatchesTable.createdAt)).limit(100);

    return NextResponse.json({ batches });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load import batches.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'Please upload a valid .xlsx Excel spreadsheet.' },
        { status: 400 }
      );
    }

    const defaultResolutionRaw = String(formData.get('defaultConflictResolution') || 'PENDING');
    const defaultConflictResolution =
      defaultResolutionRaw === 'SKIP' || defaultResolutionRaw === 'UPDATE'
        ? defaultResolutionRaw
        : 'PENDING';

    let resolutionsByRow: Record<number, 'SKIP' | 'UPDATE' | 'PENDING'> | undefined;
    const resolutionsRaw = formData.get('resolutionsByRow');
    if (typeof resolutionsRaw === 'string' && resolutionsRaw.trim()) {
      try {
        const parsed = JSON.parse(resolutionsRaw) as Record<string, string>;
        resolutionsByRow = {};
        for (const [key, val] of Object.entries(parsed)) {
          const rowNum = Number(key);
          if (Number.isInteger(rowNum) && (val === 'SKIP' || val === 'UPDATE' || val === 'PENDING')) {
            resolutionsByRow[rowNum] = val;
          }
        }
      } catch {
        // Ignore malformed resolutions JSON
      }
    }

    const notes = String(formData.get('notes') || '').trim();
    const buffer = Buffer.from(await file.arrayBuffer());

    const { batch, validation } = await createStagedImportBatch(buffer, file.name, {
      defaultConflictResolution,
      resolutionsByRow,
      notes,
    });

    return NextResponse.json(
      {
        success: true,
        batch,
        duplicateBatchMatch: validation.duplicateBatchMatch,
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Failed to create staged import batch.',
      },
      { status: 400 }
    );
  }
}
