import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { requireAdminAuth } from '@/lib/auth/admin-auth';
import { getDb } from '@/database/client';
import { importBatchesTable, importBatchItemsTable } from '@/database/schema/admin-lifecycle.schema';
import {
  cancelImportBatch,
  getBatchWithItems,
  recomputeBatchCounters,
} from '@/lib/admin/import-batch.service';
import { recordAuditLog } from '@/lib/admin/audit.service';

const patchBatchSchema = z.object({
  action: z.enum(['cancel', 'resume', 'resolve_all_conflicts', 'update_notes']).optional(),
  conflictResolution: z.enum(['SKIP', 'UPDATE']).optional(),
  notes: z.string().max(1000).optional(),
});

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ batchId: string }> }
) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  const { batchId } = await context.params;
  try {
    const data = await getBatchWithItems(batchId);
    if (!data) {
      return NextResponse.json({ error: 'Import batch not found.' }, { status: 404 });
    }
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load batch details.' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ batchId: string }> }
) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  const { batchId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = patchBatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid batch update payload.' }, { status: 400 });
  }

  try {
    const db = getDb();
    const { action, conflictResolution, notes } = parsed.data;

    if (action === 'cancel') {
      const cancelled = await cancelImportBatch(batchId);
      if (!cancelled) {
        return NextResponse.json({ error: 'Import batch not found.' }, { status: 404 });
      }
      return NextResponse.json({ batch: cancelled });
    }

    if (action === 'resume') {
      await db
        .update(importBatchesTable)
        .set({ status: 'READY_FOR_ENRICHMENT', errorSummary: null, updatedAt: new Date() })
        .where(eq(importBatchesTable.id, batchId));
      const updated = await recomputeBatchCounters(batchId);
      if (!updated) {
        return NextResponse.json({ error: 'Import batch not found.' }, { status: 404 });
      }
      await recordAuditLog({
        action: 'IMPORT_BATCH_RESUMED',
        entityType: 'import_batch',
        entityId: batchId,
        summary: `Resumed import batch ${updated.batchCode}.`,
      });
      return NextResponse.json({ batch: updated });
    }

    if (action === 'resolve_all_conflicts' && conflictResolution) {
      const items = await db
        .select({ id: importBatchItemsTable.id, validationStatus: importBatchItemsTable.validationStatus })
        .from(importBatchItemsTable)
        .where(eq(importBatchItemsTable.batchId, batchId));

      for (const item of items) {
        if (item.validationStatus === 'CONFLICT') {
          await db
            .update(importBatchItemsTable)
            .set({ conflictResolution, updatedAt: new Date() })
            .where(eq(importBatchItemsTable.id, item.id));
        }
      }
      const updated = await recomputeBatchCounters(batchId);
      return NextResponse.json({ batch: updated });
    }

    if (notes !== undefined) {
      const [updated] = await db
        .update(importBatchesTable)
        .set({ notes: notes.trim() || null, updatedAt: new Date() })
        .where(eq(importBatchesTable.id, batchId))
        .returning();
      return NextResponse.json({ batch: updated });
    }

    const updated = await recomputeBatchCounters(batchId);
    return NextResponse.json({ batch: updated });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update import batch.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ batchId: string }> }
) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  const { batchId } = await context.params;
  try {
    const cancelled = await cancelImportBatch(batchId);
    if (!cancelled) {
      return NextResponse.json({ error: 'Import batch not found.' }, { status: 404 });
    }
    return NextResponse.json({ cancelled: true, batch: cancelled });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to cancel import batch.' },
      { status: 500 }
    );
  }
}
