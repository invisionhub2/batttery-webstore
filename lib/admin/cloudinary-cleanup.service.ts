import { and, desc, eq, ilike, inArray, lte, ne, or } from 'drizzle-orm';
import { getDb } from '@/database/client';
import {
  assetCleanupJobsTable,
  importBatchesTable,
  importBatchItemsTable,
} from '@/database/schema/admin-lifecycle.schema';
import { productImageTable } from '@/database/schema/product-image.schema';
import { productTable } from '@/database/schema/product.schema';
import { cloudinaryService, isCloudinaryConfigured } from '@/lib/cloudinary/cloudinary.service';
import { recordAuditLog } from './audit.service';

export type AssetCleanupReason =
  | 'PRODUCT_DELETED'
  | 'IMAGE_REPLACED'
  | 'STAGING_CANCELLED'
  | 'IMAGE_REJECTED';

export interface EnqueueCleanupInput {
  cloudinaryPublicId: string;
  cloudinaryAssetId?: string | null;
  resourceType?: string | null;
  secureUrl?: string | null;
  reason: AssetCleanupReason;
  sourceProductId?: string | null;
  sourceProductSku?: string | null;
}

const PLACEHOLDER_PREFIXES = ['img-', 'model-', 'fallback-', 'external-', 'legrand-'];
const OWNED_FOLDER_PREFIXES = ['products/', 'staging/', 'batterystore/', 'catalog/'];

/**
 * Verifies whether a Cloudinary asset belongs to BatteryStore before allowing deletion.
 * Rejects synthetic placeholder IDs, external non-Cloudinary URLs, and foreign cloud names.
 */
export function isOwnedCloudinaryAsset(
  publicId: string | null | undefined,
  secureUrl?: string | null,
  configuredCloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim()
): { owned: boolean; reason?: string } {
  const cleanId = publicId?.trim();
  if (!cleanId) {
    return { owned: false, reason: 'Missing Cloudinary public_id.' };
  }

  if (PLACEHOLDER_PREFIXES.some((prefix) => cleanId.toLowerCase().startsWith(prefix))) {
    return { owned: false, reason: `Non-managed reference prefix (${cleanId}).` };
  }

  if (secureUrl?.trim()) {
    const trimmedUrl = secureUrl.trim();
    if (!trimmedUrl.includes('res.cloudinary.com/')) {
      return { owned: false, reason: 'Image URL is hosted externally, not on Cloudinary.' };
    }
    if (
      configuredCloudName &&
      !trimmedUrl.includes(`res.cloudinary.com/${configuredCloudName}/`)
    ) {
      return {
        owned: false,
        reason: `Cloudinary URL belongs to a different cloud than ${configuredCloudName}.`,
      };
    }
  }

  const hasOwnedPrefix = OWNED_FOLDER_PREFIXES.some((prefix) =>
    cleanId.toLowerCase().startsWith(prefix)
  );
  if (!hasOwnedPrefix && cleanId.includes('/')) {
    return {
      owned: false,
      reason: `Public ID "${cleanId}" is outside managed BatteryStore folders.`,
    };
  }

  return { owned: true };
}

/**
 * Extracts a Cloudinary public_id from a res.cloudinary.com secure URL if present.
 */
export function extractCloudinaryPublicIdFromUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== 'res.cloudinary.com') return null;
    const match = parsed.pathname.match(/\/image\/upload\/(?:[^/]*,[^/]*\/)*(?:v\d+\/)?(.+?)(?:\.[a-z0-9]+)?$/i);
    return match?.[1] ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
}

/**
 * Computes exponential backoff timestamp for failed cleanup retries.
 */
export function computeNextRetryAt(attempts: number, baseTime = new Date()): Date {
  const delayMinutes = Math.min(Math.pow(2, Math.max(attempts, 1)), 24 * 60);
  return new Date(baseTime.getTime() + delayMinutes * 60_000);
}

/**
 * Checks whether a Cloudinary asset is still referenced by ANY live product,
 * product_image_table row, or active (non-cancelled/non-published) staging row.
 */
export async function isCloudinaryAssetShared(
  publicId: string,
  secureUrl?: string | null,
  excludeProductId?: string | null
): Promise<{ shared: boolean; referenceCount: number; sources: string[] }> {
  const db = getDb();
  const sources: string[] = [];
  let referenceCount = 0;

  // 1. Check products_image_table
  const imageConditions = [eq(productImageTable.cloudinaryPublicId, publicId)];
  if (excludeProductId) {
    imageConditions.push(ne(productImageTable.productId, excludeProductId));
  }
  const imageRows = await db
    .select({ id: productImageTable.id })
    .from(productImageTable)
    .where(and(...imageConditions));

  if (imageRows.length > 0) {
    referenceCount += imageRows.length;
    sources.push(`${imageRows.length} product image record(s)`);
  }

  // 2. Check live products.images column (in case legacy URL references exist)
  if (secureUrl?.trim()) {
    const prodConditions = [ilike(productTable.images, `%${secureUrl.trim()}%`)];
    if (excludeProductId) {
      prodConditions.push(ne(productTable.id, excludeProductId));
    }
    const prodRows = await db
      .select({ id: productTable.id })
      .from(productTable)
      .where(and(...prodConditions));
    if (prodRows.length > 0) {
      referenceCount += prodRows.length;
      sources.push(`${prodRows.length} live product JSON reference(s)`);
    }
  }

  // 3. Check active staging batch items (not cancelled or already published)
  const stagingRows = await db
    .select({ id: importBatchItemsTable.id })
    .from(importBatchItemsTable)
    .innerJoin(importBatchesTable, eq(importBatchItemsTable.batchId, importBatchesTable.id))
    .where(
      and(
        eq(importBatchItemsTable.cloudinaryPublicId, publicId),
        ne(importBatchesTable.status, 'CANCELLED'),
        ne(importBatchesTable.status, 'PUBLISHED')
      )
    );

  if (stagingRows.length > 0) {
    referenceCount += stagingRows.length;
    sources.push(`${stagingRows.length} active staging item(s)`);
  }

  return {
    shared: referenceCount > 0,
    referenceCount,
    sources,
  };
}

/**
 * Inserts cleanup jobs into the transactional database outbox.
 */
export async function enqueueAssetCleanupJobs(inputs: EnqueueCleanupInput[]) {
  if (inputs.length === 0) return [];
  const db = getDb();
  const created = [];

  for (const input of inputs) {
    const cleanPublicId = input.cloudinaryPublicId?.trim();
    if (!cleanPublicId) continue;

    // Avoid duplicate active pending job for the exact same publicId
    const existing = await db
      .select({ id: assetCleanupJobsTable.id })
      .from(assetCleanupJobsTable)
      .where(
        and(
          eq(assetCleanupJobsTable.cloudinaryPublicId, cleanPublicId),
          inArray(assetCleanupJobsTable.status, ['PENDING', 'PROCESSING'])
        )
      )
      .limit(1);

    if (existing.length > 0) continue;

    const [job] = await db
      .insert(assetCleanupJobsTable)
      .values({
        cloudinaryPublicId: cleanPublicId,
        cloudinaryAssetId: input.cloudinaryAssetId ?? null,
        resourceType: input.resourceType || 'image',
        secureUrl: input.secureUrl ?? null,
        reason: input.reason,
        sourceProductId: input.sourceProductId ?? null,
        sourceProductSku: input.sourceProductSku ?? null,
        status: 'PENDING',
        attempts: 0,
        maxAttempts: 5,
        nextRetryAt: new Date(),
      })
      .returning();

    if (job) created.push(job);
  }

  return created;
}

export interface CleanupExecutionResult {
  jobId: string;
  publicId: string;
  status: 'COMPLETED' | 'SKIPPED_SHARED' | 'SKIPPED_UNOWNED' | 'FAILED';
  message: string;
}

/**
 * Executes a single queued Cloudinary cleanup job with ownership verification,
 * shared-asset protection, and exponential retry recording.
 */
export async function processCleanupJob(
  jobId: string,
  options?: {
    deleteFn?: (publicId: string, resourceType?: string) => Promise<{ deleted: boolean }>;
  }
): Promise<CleanupExecutionResult | null> {
  const db = getDb();
  const [job] = await db
    .select()
    .from(assetCleanupJobsTable)
    .where(eq(assetCleanupJobsTable.id, jobId))
    .limit(1);

  if (!job) return null;

  await db
    .update(assetCleanupJobsTable)
    .set({ status: 'PROCESSING', updatedAt: new Date() })
    .where(eq(assetCleanupJobsTable.id, job.id));

  // Step 1: Verify BatteryStore ownership
  const ownership = isOwnedCloudinaryAsset(job.cloudinaryPublicId, job.secureUrl);
  if (!ownership.owned) {
    const msg = ownership.reason || 'Asset is not owned by BatteryStore.';
    await db
      .update(assetCleanupJobsTable)
      .set({
        status: 'SKIPPED_UNOWNED',
        lastError: msg,
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(assetCleanupJobsTable.id, job.id));
    return { jobId: job.id, publicId: job.cloudinaryPublicId, status: 'SKIPPED_UNOWNED', message: msg };
  }

  // Step 2: Shared asset protection check
  const shareCheck = await isCloudinaryAssetShared(job.cloudinaryPublicId, job.secureUrl);
  if (shareCheck.shared) {
    const msg = `Protected shared asset — still referenced by ${shareCheck.sources.join(', ')}.`;
    await db
      .update(assetCleanupJobsTable)
      .set({
        status: 'SKIPPED_SHARED',
        lastError: msg,
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(assetCleanupJobsTable.id, job.id));
    return { jobId: job.id, publicId: job.cloudinaryPublicId, status: 'SKIPPED_SHARED', message: msg };
  }

  // Step 3: Delete via Cloudinary (or injected mock for tests)
  const nextAttempt = job.attempts + 1;
  try {
    if (!options?.deleteFn && !isCloudinaryConfigured()) {
      throw new Error('Cloudinary credentials are not configured on the server.');
    }

    const delResult = options?.deleteFn
      ? await options.deleteFn(job.cloudinaryPublicId, job.resourceType)
      : await cloudinaryService.delete(job.cloudinaryPublicId, job.resourceType);

    if (!delResult.deleted) {
      throw new Error('Cloudinary did not confirm asset deletion.');
    }

    await db
      .update(assetCleanupJobsTable)
      .set({
        status: 'COMPLETED',
        attempts: nextAttempt,
        lastError: null,
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(assetCleanupJobsTable.id, job.id));

    await recordAuditLog({
      action: 'ASSET_CLEANUP_COMPLETED',
      entityType: 'cloudinary_asset',
      entityId: job.cloudinaryPublicId,
      summary: `Deleted Cloudinary asset ${job.cloudinaryPublicId} (${job.reason}).`,
      metadata: { jobId: job.id, sourceProductSku: job.sourceProductSku },
    });

    return {
      jobId: job.id,
      publicId: job.cloudinaryPublicId,
      status: 'COMPLETED',
      message: 'Cloudinary asset deleted successfully.',
    };
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown Cloudinary error.';
    const nextRetry = computeNextRetryAt(nextAttempt);

    await db
      .update(assetCleanupJobsTable)
      .set({
        status: 'FAILED',
        attempts: nextAttempt,
        nextRetryAt: nextRetry,
        lastError: errorMessage,
        updatedAt: new Date(),
      })
      .where(eq(assetCleanupJobsTable.id, job.id));

    return {
      jobId: job.id,
      publicId: job.cloudinaryPublicId,
      status: 'FAILED',
      message: errorMessage,
    };
  }
}

/**
 * Processes due PENDING or retryable FAILED cleanup jobs.
 */
export async function processDueCleanupJobs(options?: {
  limit?: number;
  forceRetryFailed?: boolean;
}) {
  const db = getDb();
  const limit = Math.min(Math.max(options?.limit ?? 20, 1), 100);
  const now = new Date();

  const whereClause = options?.forceRetryFailed
    ? inArray(assetCleanupJobsTable.status, ['PENDING', 'FAILED'])
    : or(
        eq(assetCleanupJobsTable.status, 'PENDING'),
        and(
          eq(assetCleanupJobsTable.status, 'FAILED'),
          lte(assetCleanupJobsTable.nextRetryAt, now)
        )
      );

  const jobs = await db
    .select()
    .from(assetCleanupJobsTable)
    .where(whereClause)
    .orderBy(assetCleanupJobsTable.createdAt)
    .limit(limit);

  const results: CleanupExecutionResult[] = [];
  for (const job of jobs) {
    if (!options?.forceRetryFailed && job.attempts >= job.maxAttempts) {
      continue;
    }
    const res = await processCleanupJob(job.id);
    if (res) results.push(res);
  }
  return results;
}

export async function listCleanupJobs(status?: string, limit = 100) {
  const db = getDb();
  const safeLimit = Math.min(Math.max(limit, 1), 200);
  const base = db.select().from(assetCleanupJobsTable);
  const rows =
    status && status !== 'ALL'
      ? await base
          .where(
            eq(
              assetCleanupJobsTable.status,
              status as
                | 'PENDING'
                | 'PROCESSING'
                | 'COMPLETED'
                | 'SKIPPED_SHARED'
                | 'SKIPPED_UNOWNED'
                | 'FAILED'
            )
          )
          .orderBy(desc(assetCleanupJobsTable.createdAt))
          .limit(safeLimit)
      : await base.orderBy(desc(assetCleanupJobsTable.createdAt)).limit(safeLimit);

  return rows;
}
