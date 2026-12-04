import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { inArray } from 'drizzle-orm';
import { requireAdminAuth } from '@/lib/auth/admin-auth';
import { getDb } from '@/database/client';
import { productTable } from '@/database/schema/product.schema';
import { productImageTable } from '@/database/schema/product-image.schema';
import {
  enqueueAssetCleanupJobs,
  processDueCleanupJobs,
} from '@/lib/admin/cloudinary-cleanup.service';
import { recordAuditLog } from '@/lib/admin/audit.service';

const bulkSchema = z.object({
  action: z.enum([
    'archive',
    'restore',
    'mark_in_stock',
    'mark_out_of_stock',
    'update_category',
    'delete',
  ]),
  productIds: z.array(z.string().uuid()).min(1).max(200),
  category: z.string().trim().min(1).max(120).optional(),
  confirm: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = bulkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid bulk action request.' },
      { status: 400 }
    );
  }

  const { action, productIds, category, confirm } = parsed.data;
  const db = getDb();

  try {
    if (action === 'archive') {
      const updated = await db
        .update(productTable)
        .set({ isArchived: true, archivedAt: new Date() })
        .where(inArray(productTable.id, productIds))
        .returning({ id: productTable.id });
      await recordAuditLog({
        action: 'PRODUCTS_BULK_ARCHIVED',
        entityType: 'product',
        summary: `Archived ${updated.length} product(s).`,
        metadata: { count: updated.length },
      });
      return NextResponse.json({ affected: updated.length });
    }

    if (action === 'restore') {
      const updated = await db
        .update(productTable)
        .set({ isArchived: false, archivedAt: null })
        .where(inArray(productTable.id, productIds))
        .returning({ id: productTable.id });
      await recordAuditLog({
        action: 'PRODUCTS_BULK_RESTORED',
        entityType: 'product',
        summary: `Restored ${updated.length} archived product(s).`,
        metadata: { count: updated.length },
      });
      return NextResponse.json({ affected: updated.length });
    }

    if (action === 'mark_in_stock' || action === 'mark_out_of_stock') {
      const stockStatus = action === 'mark_in_stock' ? 'In Stock' : 'Out of Stock';
      const updated = await db
        .update(productTable)
        .set({ stockStatus })
        .where(inArray(productTable.id, productIds))
        .returning({ id: productTable.id });
      await recordAuditLog({
        action: 'PRODUCTS_BULK_STOCK_UPDATED',
        entityType: 'product',
        summary: `Marked ${updated.length} product(s) as ${stockStatus}.`,
        metadata: { count: updated.length, stockStatus },
      });
      return NextResponse.json({ affected: updated.length });
    }

    if (action === 'update_category') {
      if (!category) {
        return NextResponse.json({ error: 'Category is required.' }, { status: 400 });
      }
      const updated = await db
        .update(productTable)
        .set({ category })
        .where(inArray(productTable.id, productIds))
        .returning({ id: productTable.id });
      await recordAuditLog({
        action: 'PRODUCTS_BULK_CATEGORY_UPDATED',
        entityType: 'product',
        summary: `Moved ${updated.length} product(s) to category "${category}".`,
        metadata: { count: updated.length, category },
      });
      return NextResponse.json({ affected: updated.length });
    }

    if (action === 'delete') {
      if (!confirm) {
        return NextResponse.json(
          { error: 'Explicit confirmation is required for permanent bulk deletion.' },
          { status: 400 }
        );
      }

      const targets = await db
        .select({ id: productTable.id, sku: productTable.sku })
        .from(productTable)
        .where(inArray(productTable.id, productIds));

      const skuMap = new Map(targets.map((t) => [t.id, t.sku]));

      const images = await db
        .select()
        .from(productImageTable)
        .where(inArray(productImageTable.productId, productIds));

      await db.delete(productImageTable).where(inArray(productImageTable.productId, productIds));
      const deleted = await db
        .delete(productTable)
        .where(inArray(productTable.id, productIds))
        .returning({ id: productTable.id });

      const queuedJobs = await enqueueAssetCleanupJobs(
        images.map((img) => ({
          cloudinaryPublicId: img.cloudinaryPublicId,
          cloudinaryAssetId: img.cloudinaryAssetId,
          resourceType: img.resourceType || 'image',
          secureUrl: img.cloudinaryUrl,
          reason: 'PRODUCT_DELETED',
          sourceProductId: img.productId,
          sourceProductSku: skuMap.get(img.productId) ?? null,
        }))
      );

      if (queuedJobs.length > 0) {
        void processDueCleanupJobs({ limit: Math.min(queuedJobs.length, 30) }).catch(() => {});
      }

      await recordAuditLog({
        action: 'PRODUCTS_BULK_DELETED',
        entityType: 'product',
        summary: `Permanently deleted ${deleted.length} product(s) and queued ${queuedJobs.length} Cloudinary cleanup job(s).`,
        metadata: { count: deleted.length, queuedCleanupJobs: queuedJobs.length },
      });

      return NextResponse.json({
        affected: deleted.length,
        queuedCleanupJobs: queuedJobs.length,
      });
    }

    return NextResponse.json({ error: 'Unsupported bulk action.' }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Bulk action failed.' },
      { status: 500 }
    );
  }
}
