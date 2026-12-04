import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { requireAdminAuth } from '@/lib/auth/admin-auth';
import { getDb } from '@/database/client';
import { importBatchesTable, importBatchItemsTable } from '@/database/schema/admin-lifecycle.schema';
import {
  enrichStagedBatchItem,
  recomputeBatchCounters,
  recordImageReviewDecision,
} from '@/lib/admin/import-batch.service';
import { cloudinaryService, isCloudinaryConfigured } from '@/lib/cloudinary/cloudinary.service';
import { enqueueAssetCleanupJobs, processDueCleanupJobs } from '@/lib/admin/cloudinary-cleanup.service';
import { recordAuditLog } from '@/lib/admin/audit.service';
import { isSafeExternalHttpUrl, normalizeSlug } from '@/lib/admin/url-safety';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ batchId: string; itemId: string }> }
) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  const { batchId, itemId } = await context.params;
  const db = getDb();

  try {
    const [batch] = await db
      .select()
      .from(importBatchesTable)
      .where(eq(importBatchesTable.id, batchId))
      .limit(1);
    if (!batch) {
      return NextResponse.json({ error: 'Import batch not found.' }, { status: 404 });
    }

    const [item] = await db
      .select()
      .from(importBatchItemsTable)
      .where(
        and(eq(importBatchItemsTable.id, itemId), eq(importBatchItemsTable.batchId, batchId))
      )
      .limit(1);
    if (!item) {
      return NextResponse.json({ error: 'Staged product item not found.' }, { status: 404 });
    }

    const contentType = request.headers.get('content-type') || '';
    let action = '';
    let note = '';
    let imageUrl = '';
    let uploadFile: File | null = null;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      action = String(formData.get('action') || 'REPLACE').toUpperCase();
      note = String(formData.get('note') || '').trim();
      imageUrl = String(formData.get('imageUrl') || '').trim();
      const file = formData.get('file');
      if (file instanceof File && file.size > 0) {
        if (file.size > MAX_IMAGE_BYTES) {
          return NextResponse.json(
            { error: 'Image file exceeds the 10 MB size limit.' },
            { status: 400 }
          );
        }
        uploadFile = file;
      }
    } else {
      const body = (await request.json()) as {
        action?: string;
        note?: string;
        imageUrl?: string;
      };
      action = String(body.action || '').toUpperCase();
      note = String(body.note || '').trim();
      imageUrl = String(body.imageUrl || '').trim();
    }

    const prevUrl = item.candidateImageUrl;

    if (action === 'APPROVE') {
      const effectiveUrl = item.candidateImageUrl?.trim() || item.originalImageUrls?.[0]?.trim();
      if (!effectiveUrl) {
        return NextResponse.json(
          { error: 'Cannot approve without an image. Replace the image or retry enrichment first.' },
          { status: 400 }
        );
      }
      const [updatedItem] = await db
        .update(importBatchItemsTable)
        .set({
          candidateImageUrl: effectiveUrl,
          reviewStatus: 'APPROVED',
          reviewNote: note || null,
          reviewedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(importBatchItemsTable.id, item.id))
        .returning();

      await recordImageReviewDecision({
        batchId,
        batchItemId: item.id,
        action: 'APPROVE',
        previousImageUrl: prevUrl,
        newImageUrl: effectiveUrl,
        note,
      });

      await recordAuditLog({
        action: 'IMAGE_APPROVED',
        entityType: 'import_batch_item',
        entityId: item.id,
        summary: `Approved image for staged product ${item.sku} (${item.name}).`,
        metadata: { batchCode: batch.batchCode, sku: item.sku },
      });

      const updatedBatch = await recomputeBatchCounters(batchId);
      return NextResponse.json({ item: updatedItem, batch: updatedBatch });
    }

    if (action === 'REJECT') {
      const [updatedItem] = await db
        .update(importBatchItemsTable)
        .set({
          reviewStatus: 'REJECTED',
          reviewNote: note || 'Rejected during image review.',
          reviewedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(importBatchItemsTable.id, item.id))
        .returning();

      await recordImageReviewDecision({
        batchId,
        batchItemId: item.id,
        action: 'REJECT',
        previousImageUrl: prevUrl,
        newImageUrl: null,
        note,
      });

      await recordAuditLog({
        action: 'IMAGE_REJECTED',
        entityType: 'import_batch_item',
        entityId: item.id,
        summary: `Rejected image for staged product ${item.sku} (${item.name}).`,
        metadata: { batchCode: batch.batchCode, sku: item.sku, note },
      });

      const updatedBatch = await recomputeBatchCounters(batchId);
      return NextResponse.json({ item: updatedItem, batch: updatedBatch });
    }

    if (action === 'MANUAL_CORRECTION') {
      const [updatedItem] = await db
        .update(importBatchItemsTable)
        .set({
          reviewStatus: 'MANUAL_CORRECTION',
          reviewNote: note || 'Marked for manual correction.',
          reviewedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(importBatchItemsTable.id, item.id))
        .returning();

      await recordImageReviewDecision({
        batchId,
        batchItemId: item.id,
        action: 'MANUAL_CORRECTION',
        previousImageUrl: prevUrl,
        newImageUrl: prevUrl,
        note,
      });

      const updatedBatch = await recomputeBatchCounters(batchId);
      return NextResponse.json({ item: updatedItem, batch: updatedBatch });
    }

    if (action === 'RETRY_ENRICHMENT') {
      const enrichRes = await enrichStagedBatchItem(item, batch.batchCode, { force: true });
      const [refreshed] = await db
        .select()
        .from(importBatchItemsTable)
        .where(eq(importBatchItemsTable.id, item.id))
        .limit(1);

      await recordImageReviewDecision({
        batchId,
        batchItemId: item.id,
        action: 'RETRY_ENRICHMENT',
        previousImageUrl: prevUrl,
        newImageUrl: refreshed?.candidateImageUrl ?? null,
        note: note || enrichRes.error || `Retry result: ${enrichRes.status}`,
      });

      const updatedBatch = await recomputeBatchCounters(batchId);
      return NextResponse.json({ item: refreshed, enrichResult: enrichRes, batch: updatedBatch });
    }

    if (action === 'REPLACE') {
      if (!uploadFile && !imageUrl) {
        return NextResponse.json(
          { error: 'Provide either an uploaded image file or a valid http(s) imageUrl.' },
          { status: 400 }
        );
      }

      if (imageUrl && !isSafeExternalHttpUrl(imageUrl)) {
        return NextResponse.json(
          { error: 'Invalid or unsafe image URL. Use a public http(s) URL.' },
          { status: 400 }
        );
      }

      let newUrl = imageUrl;
      let newPublicId: string | null = null;
      let newAssetId: string | null = null;
      let newResourceType = 'image';
      let sourceLabel = 'admin-manual-url';

      // Upload new image FIRST before scheduling cleanup of any old staging asset
      if (uploadFile) {
        if (!isCloudinaryConfigured()) {
          return NextResponse.json(
            {
              error:
                'Cloudinary is not configured on the server. Set CLOUDINARY_* env vars to upload image files, or paste a public image URL.',
            },
            { status: 503 }
          );
        }
        const buf = Buffer.from(await uploadFile.arrayBuffer());
        const safeSku = normalizeSlug(item.sku || item.id) || item.id;
        const up = await cloudinaryService.upload({
          file: buf,
          folder: `staging/${batch.batchCode}/${safeSku}`,
          publicId: `manual-${Date.now()}`,
          overwrite: true,
        });
        newUrl = up.secureUrl;
        newPublicId = up.publicId;
        newAssetId = up.assetId ?? null;
        newResourceType = up.resourceType || 'image';
        sourceLabel = 'admin-manual-upload';
      } else if (imageUrl && isCloudinaryConfigured()) {
        try {
          const safeSku = normalizeSlug(item.sku || item.id) || item.id;
          const up = await cloudinaryService.upload({
            file: imageUrl,
            folder: `staging/${batch.batchCode}/${safeSku}`,
            publicId: `manual-${Date.now()}`,
            overwrite: true,
          });
          newUrl = up.secureUrl;
          newPublicId = up.publicId;
          newAssetId = up.assetId ?? null;
          newResourceType = up.resourceType || 'image';
          sourceLabel = 'admin-cloudinary-url';
        } catch {
          // Keep verified external URL if remote fetch by Cloudinary fails
        }
      }

      const oldPublicId = item.cloudinaryPublicId;
      const oldAssetId = item.cloudinaryAssetId;
      const oldResourceType = item.cloudinaryResourceType;

      const [updatedItem] = await db
        .update(importBatchItemsTable)
        .set({
          candidateImageUrl: newUrl,
          cloudinaryPublicId: newPublicId,
          cloudinaryAssetId: newAssetId,
          cloudinaryResourceType: newResourceType,
          imageSource: sourceLabel,
          imageSourceUrl: imageUrl || newUrl,
          enrichmentStatus: 'MANUAL',
          enrichmentError: null,
          reviewStatus: 'PENDING', // Require explicit approval click after replacement
          reviewNote: note || null,
          updatedAt: new Date(),
        })
        .where(eq(importBatchItemsTable.id, item.id))
        .returning();

      // Queue cleanup of old staging Cloudinary asset AFTER new image succeeded
      if (oldPublicId && oldPublicId !== newPublicId) {
        await enqueueAssetCleanupJobs([
          {
            cloudinaryPublicId: oldPublicId,
            cloudinaryAssetId: oldAssetId,
            resourceType: oldResourceType,
            secureUrl: prevUrl,
            reason: 'IMAGE_REPLACED',
            sourceProductSku: item.sku,
          },
        ]);
        void processDueCleanupJobs({ limit: 5 }).catch(() => {});
      }

      await recordImageReviewDecision({
        batchId,
        batchItemId: item.id,
        action: 'REPLACE',
        previousImageUrl: prevUrl,
        newImageUrl: newUrl,
        note,
      });

      await recordAuditLog({
        action: 'IMAGE_REPLACED',
        entityType: 'import_batch_item',
        entityId: item.id,
        summary: `Replaced candidate image for staged product ${item.sku} (${item.name}).`,
        metadata: { batchCode: batch.batchCode, sku: item.sku, source: sourceLabel },
      });

      const updatedBatch = await recomputeBatchCounters(batchId);
      return NextResponse.json({ item: updatedItem, batch: updatedBatch });
    }

    return NextResponse.json(
      { error: 'Unsupported review action. Use APPROVE, REJECT, REPLACE, RETRY_ENRICHMENT, or MANUAL_CORRECTION.' },
      { status: 400 }
    );
  } catch (error) {
    console.error(`[AdminReviewRoute] Error processing review action for item ${itemId}:`, error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to process image review action.' },
      { status: 500 }
    );
  }
}
