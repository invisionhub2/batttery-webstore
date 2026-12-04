import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { and, eq, ne } from 'drizzle-orm';
import { requireAdminAuth } from '@/lib/auth/admin-auth';
import { getDb } from '@/database/client';
import { importBatchItemsTable } from '@/database/schema/admin-lifecycle.schema';
import { productTable } from '@/database/schema/product.schema';
import { recomputeBatchCounters } from '@/lib/admin/import-batch.service';
import { normalizeSlug } from '@/lib/admin/url-safety';

const patchItemSchema = z.object({
  sku: z.string().trim().max(120).optional(),
  slug: z.string().trim().max(200).optional(),
  name: z.string().trim().max(255).optional(),
  brand: z.string().trim().max(120).optional(),
  category: z.string().trim().max(120).optional(),
  subcategory: z.string().trim().max(120).optional(),
  price: z.coerce.number().min(0).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  shortDescription: z.string().trim().max(2000).optional(),
  stockStatus: z.enum(['In Stock', 'Out of Stock']).optional(),
  conflictResolution: z.enum(['PENDING', 'SKIP', 'UPDATE']).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ batchId: string; itemId: string }> }
) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  const { batchId, itemId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = patchItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Validation failed.' },
      { status: 400 }
    );
  }

  try {
    const db = getDb();
    const [existing] = await db
      .select()
      .from(importBatchItemsTable)
      .where(
        and(eq(importBatchItemsTable.id, itemId), eq(importBatchItemsTable.batchId, batchId))
      )
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: 'Staged item not found.' }, { status: 404 });
    }

    const d = parsed.data;
    const nextSku = d.sku !== undefined ? d.sku : existing.sku;
    const nextName = d.name !== undefined ? d.name : existing.name;
    const nextBrand = d.brand !== undefined ? d.brand : existing.brand;
    const nextCategory = d.category !== undefined ? d.category : existing.category;
    const nextSlug =
      d.slug !== undefined
        ? normalizeSlug(d.slug)
        : d.name !== undefined && !existing.slug
          ? normalizeSlug(nextName)
          : existing.slug || normalizeSlug(nextName || nextSku);
    const nextPrice = d.price !== undefined ? d.price : Number(existing.price || 0);
    const nextMinPrice = d.minPrice !== undefined ? d.minPrice : Number(existing.minPrice || nextPrice);
    const nextMaxPrice = d.maxPrice !== undefined ? d.maxPrice : Number(existing.maxPrice || nextPrice);

    // Re-validate fields
    const errors: string[] = [];
    if (!nextSku.trim()) errors.push('sku: Required');
    if (!nextName.trim()) errors.push('name: Required');
    if (!nextBrand.trim()) errors.push('brand: Required');
    if (!nextCategory.trim()) errors.push('category: Required');
    if (!nextSlug.trim()) errors.push('slug: Required');
    if (nextPrice < 0) errors.push('price: Must be >= 0');
    if (nextMinPrice > 0 && nextMaxPrice > 0 && nextMinPrice > nextMaxPrice) {
      errors.push('Min Price cannot exceed Max Price.');
    }

    // Check intra-batch duplicate SKU
    if (nextSku.trim()) {
      const siblings = await db
        .select({ id: importBatchItemsTable.id, sku: importBatchItemsTable.sku })
        .from(importBatchItemsTable)
        .where(
          and(
            eq(importBatchItemsTable.batchId, batchId),
            ne(importBatchItemsTable.id, itemId)
          )
        );
      if (siblings.some((s) => s.sku.trim().toLowerCase() === nextSku.trim().toLowerCase())) {
        errors.push(`Duplicate SKU inside batch: ${nextSku}`);
      }
    }

    // Check live DB SKU/slug conflict
    const liveRows = await db
      .select({ id: productTable.id, sku: productTable.sku, slug: productTable.slug })
      .from(productTable);
    const skuMatch = liveRows.find(
      (p) => p.sku && p.sku.trim().toLowerCase() === nextSku.trim().toLowerCase()
    );
    const slugMatch = !skuMatch
      ? liveRows.find(
          (p) => p.slug && p.slug.trim().toLowerCase() === nextSlug.trim().toLowerCase()
        )
      : undefined;

    const conflictType = skuMatch ? 'EXISTING_SKU' : slugMatch ? 'EXISTING_SLUG' : 'NONE';
    const existingProductId = skuMatch?.id ?? slugMatch?.id ?? null;
    const validationStatus =
      errors.length > 0 ? 'INVALID' : conflictType !== 'NONE' ? 'CONFLICT' : 'VALID';

    const nextResolution =
      d.conflictResolution !== undefined
        ? d.conflictResolution
        : conflictType === 'NONE'
          ? 'PENDING'
          : existing.conflictResolution;

    const [updated] = await db
      .update(importBatchItemsTable)
      .set({
        sku: nextSku,
        slug: nextSlug,
        name: nextName,
        brand: nextBrand,
        category: nextCategory,
        subcategory: d.subcategory !== undefined ? d.subcategory : existing.subcategory,
        price: String(nextPrice),
        minPrice: String(nextMinPrice),
        maxPrice: String(nextMaxPrice),
        shortDescription:
          d.shortDescription !== undefined ? d.shortDescription : existing.shortDescription,
        stockStatus: d.stockStatus !== undefined ? d.stockStatus : existing.stockStatus,
        validationStatus,
        validationErrors: errors,
        conflictType,
        existingProductId,
        conflictResolution: nextResolution,
        updatedAt: new Date(),
      })
      .where(eq(importBatchItemsTable.id, itemId))
      .returning();

    const batch = await recomputeBatchCounters(batchId);
    return NextResponse.json({ item: updated, batch });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update staged item.' },
      { status: 500 }
    );
  }
}
