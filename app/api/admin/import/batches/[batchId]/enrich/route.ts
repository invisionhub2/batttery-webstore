import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { asc, eq } from 'drizzle-orm';
import { requireAdminAuth } from '@/lib/auth/admin-auth';
import { getDb } from '@/database/client';
import { importBatchesTable, importBatchItemsTable } from '@/database/schema/admin-lifecycle.schema';
import {
  enrichStagedBatchItem,
  recomputeBatchCounters,
} from '@/lib/admin/import-batch.service';
import { recordAuditLog } from '@/lib/admin/audit.service';

const enrichSchema = z.object({
  itemIds: z.array(z.string().uuid()).optional(),
  limit: z.coerce.number().int().min(1).max(25).default(10),
  force: z.boolean().default(false),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ batchId: string }> }
) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  const hasSearchProvider = Boolean(
    process.env.SERPAPI_API_KEY?.trim() ||
      process.env.SERP_API_KEY?.trim() ||
      process.env.SERPER_API_KEY?.trim() ||
      (process.env.GOOGLE_SEARCH_API_KEY?.trim() && process.env.GOOGLE_SEARCH_CX?.trim())
  );
  if (!hasSearchProvider) {
    return NextResponse.json(
      {
        error:
          'Image search provider is not configured. Set SERPAPI_API_KEY in server environment variables, or upload/replace images manually during Image Review.',
      },
      { status: 503 }
    );
  }

  const { batchId } = await context.params;
  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    // Allow empty JSON body
  }

  const parsed = enrichSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid enrichment request.' }, { status: 400 });
  }

  try {
    const db = getDb();
    const [batch] = await db
      .select()
      .from(importBatchesTable)
      .where(eq(importBatchesTable.id, batchId))
      .limit(1);

    if (!batch) {
      return NextResponse.json({ error: 'Import batch not found.' }, { status: 404 });
    }
    if (batch.status === 'CANCELLED') {
      return NextResponse.json({ error: 'Cannot enrich a cancelled batch.' }, { status: 400 });
    }

    await db
      .update(importBatchesTable)
      .set({ status: 'ENRICHING_IMAGES', updatedAt: new Date() })
      .where(eq(importBatchesTable.id, batchId));

    const allItems = await db
      .select()
      .from(importBatchItemsTable)
      .where(eq(importBatchItemsTable.batchId, batchId))
      .orderBy(asc(importBatchItemsTable.rowNumber));

    const idSet = parsed.data.itemIds?.length ? new Set(parsed.data.itemIds) : null;

    const targets = allItems
      .filter((item) => {
        if (idSet) return idSet.has(item.id);
        if (item.validationStatus === 'INVALID') return false;
        if (item.validationStatus === 'CONFLICT' && item.conflictResolution === 'SKIP') return false;
        if (parsed.data.force) return true;
        return (
          item.enrichmentStatus === 'PENDING' ||
          item.enrichmentStatus === 'FAILED' ||
          item.enrichmentStatus === 'NOT_FOUND'
        );
      })
      .slice(0, parsed.data.limit);

    const results = [];
    for (const item of targets) {
      const res = await enrichStagedBatchItem(item, batch.batchCode, {
        force: parsed.data.force || Boolean(idSet),
      });
      results.push(res);
    }

    const updatedBatch = await recomputeBatchCounters(batchId);

    const remainingPending = allItems.filter(
      (i) =>
        i.validationStatus !== 'INVALID' &&
        !(i.validationStatus === 'CONFLICT' && i.conflictResolution === 'SKIP') &&
        i.enrichmentStatus === 'PENDING' &&
        !targets.some((t) => t.id === i.id)
    ).length;

    await recordAuditLog({
      action: 'IMPORT_BATCH_ENRICHED',
      entityType: 'import_batch',
      entityId: batchId,
      summary: `Ran image enrichment on ${results.length} item(s) in batch ${batch.batchCode} (${results.filter((r) => r.status === 'ENRICHED').length} enriched).`,
      metadata: { processed: results.length, remainingPending },
    });

    return NextResponse.json({
      processed: results.length,
      remainingPending,
      results,
      batch: updatedBatch,
    });
  } catch (error) {
    console.error(`[AdminEnrichmentRoute] Fatal error during batch ${batchId} enrichment:`, error);
    await recomputeBatchCounters(batchId, 'FAILED').catch(() => {});
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Batch enrichment failed.' },
      { status: 500 }
    );
  }
}
