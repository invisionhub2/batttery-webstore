import { NextRequest, NextResponse } from 'next/server';
import { desc, sql } from 'drizzle-orm';
import { requireAdminAuth } from '@/lib/auth/admin-auth';
import { getDb } from '@/database/client';
import {
  adminAuditLogsTable,
  assetCleanupJobsTable,
  categoriesTable,
  importBatchesTable,
  importBatchItemsTable,
} from '@/database/schema/admin-lifecycle.schema';
import { productTable } from '@/database/schema/product.schema';

export async function GET(request: NextRequest) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  try {
    const db = getDb();

    const [
      productStatsRes,
      categoryCountRes,
      batchStatsRes,
      pendingReviewRes,
      cleanupStatsRes,
      recentBatches,
      recentLogs,
    ] = await Promise.all([
      db.select({
        total: sql<number>`COUNT(*)::int`,
        active: sql<number>`COUNT(*) FILTER (WHERE ${productTable.isArchived} = false)::int`,
        archived: sql<number>`COUNT(*) FILTER (WHERE ${productTable.isArchived} = true)::int`,
        inStock: sql<number>`COUNT(*) FILTER (WHERE ${productTable.isArchived} = false AND ${productTable.stockStatus} = 'In Stock')::int`,
        outOfStock: sql<number>`COUNT(*) FILTER (WHERE ${productTable.isArchived} = false AND ${productTable.stockStatus} = 'Out of Stock')::int`,
        withImages: sql<number>`COUNT(*) FILTER (WHERE ${productTable.images} IS NOT NULL AND TRIM(${productTable.images}) <> '' AND TRIM(${productTable.images}) <> '[]')::int`,
      }).from(productTable),
      db.select({
        total: sql<number>`COUNT(*)::int`,
        active: sql<number>`COUNT(*) FILTER (WHERE ${categoriesTable.isActive} = true)::int`,
      }).from(categoriesTable),
      db.select({
        total: sql<number>`COUNT(*)::int`,
        active: sql<number>`COUNT(*) FILTER (WHERE ${importBatchesTable.status} NOT IN ('PUBLISHED', 'CANCELLED'))::int`,
        published: sql<number>`COUNT(*) FILTER (WHERE ${importBatchesTable.status} = 'PUBLISHED')::int`,
        awaitingReview: sql<number>`COUNT(*) FILTER (WHERE ${importBatchesTable.status} = 'AWAITING_IMAGE_REVIEW')::int`,
        awaitingPublish: sql<number>`COUNT(*) FILTER (WHERE ${importBatchesTable.status} = 'AWAITING_PUBLICATION')::int`,
      }).from(importBatchesTable),
      db.select({
        pending: sql<number>`COUNT(*) FILTER (WHERE ${importBatchItemsTable.reviewStatus} = 'PENDING' AND ${importBatchItemsTable.validationStatus} <> 'INVALID' AND ${importBatchItemsTable.publishStatus} = 'PENDING')::int`,
        manualCorrection: sql<number>`COUNT(*) FILTER (WHERE ${importBatchItemsTable.reviewStatus} = 'MANUAL_CORRECTION' AND ${importBatchItemsTable.publishStatus} = 'PENDING')::int`,
      }).from(importBatchItemsTable),
      db.select({
        pending: sql<number>`COUNT(*) FILTER (WHERE ${assetCleanupJobsTable.status} IN ('PENDING', 'PROCESSING'))::int`,
        failed: sql<number>`COUNT(*) FILTER (WHERE ${assetCleanupJobsTable.status} = 'FAILED')::int`,
        completed: sql<number>`COUNT(*) FILTER (WHERE ${assetCleanupJobsTable.status} = 'COMPLETED')::int`,
        skippedShared: sql<number>`COUNT(*) FILTER (WHERE ${assetCleanupJobsTable.status} = 'SKIPPED_SHARED')::int`,
      }).from(assetCleanupJobsTable),
      db
        .select()
        .from(importBatchesTable)
        .orderBy(desc(importBatchesTable.createdAt))
        .limit(5),
      db
        .select()
        .from(adminAuditLogsTable)
        .orderBy(desc(adminAuditLogsTable.createdAt))
        .limit(10),
    ]);

    const pStats = productStatsRes[0] ?? {
      total: 0,
      active: 0,
      archived: 0,
      inStock: 0,
      outOfStock: 0,
      withImages: 0,
    };

    return NextResponse.json({
      products: {
        ...pStats,
        missingImages: Math.max(0, pStats.total - pStats.withImages),
      },
      categories: categoryCountRes[0] ?? { total: 0, active: 0 },
      batches: batchStatsRes[0] ?? {
        total: 0,
        active: 0,
        published: 0,
        awaitingReview: 0,
        awaitingPublish: 0,
      },
      reviews: pendingReviewRes[0] ?? { pending: 0, manualCorrection: 0 },
      cleanup: cleanupStatsRes[0] ?? {
        pending: 0,
        failed: 0,
        completed: 0,
        skippedShared: 0,
      },
      recentBatches,
      recentLogs,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load overview metrics.' },
      { status: 500 }
    );
  }
}
