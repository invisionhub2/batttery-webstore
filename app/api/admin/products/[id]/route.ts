import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { requireAdminAuth } from '@/lib/auth/admin-auth';
import { getDb } from '@/database/client';
import { productRepository } from '@/database/repository/products/product.repository';
import { productImageRepository } from '@/database/repository/products/product-image.repository';
import { productImageTable } from '@/database/schema/product-image.schema';
import { productTable } from '@/database/schema/product.schema';
import {
  enqueueAssetCleanupJobs,
  extractCloudinaryPublicIdFromUrl,
  processDueCleanupJobs,
  type EnqueueCleanupInput,
} from '@/lib/admin/cloudinary-cleanup.service';
import { recordAuditLog } from '@/lib/admin/audit.service';

const updateProductSchema = z.object({
  sku: z.string().trim().min(1).max(120).optional(),
  slug: z.string().trim().min(1).max(200).optional(),
  name: z.string().trim().min(2).max(255).optional(),
  brand: z.string().trim().max(120).optional(),
  category: z.string().trim().min(1).max(120).optional(),
  subcategory: z.string().trim().max(120).optional(),
  price: z.coerce.number().min(0).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  shortDescription: z.string().trim().max(2000).optional(),
  stockStatus: z.enum(['In Stock', 'Out of Stock']).optional(),
  isArchived: z.boolean().optional(),
});

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  const { id } = await context.params;
  try {
    const rows = await productRepository.findById(id);
    if (!rows.length) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }
    const product = rows[0];
    const gallery = await productImageRepository.findByProductId(product.id);
    return NextResponse.json({ product, gallery });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load product.' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = updateProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Validation failed.' },
      { status: 400 }
    );
  }

  const d = parsed.data;
  try {
    const updated = await productRepository.updateProduct(id, {
      ...(d.sku !== undefined ? { sku: d.sku } : {}),
      ...(d.slug !== undefined ? { slug: d.slug } : {}),
      ...(d.name !== undefined ? { name: d.name } : {}),
      ...(d.brand !== undefined ? { brand: d.brand } : {}),
      ...(d.category !== undefined ? { category: d.category } : {}),
      ...(d.subcategory !== undefined ? { subcategory: d.subcategory } : {}),
      ...(d.price !== undefined ? { price: String(d.price) } : {}),
      ...(d.minPrice !== undefined ? { minPrice: String(d.minPrice) } : {}),
      ...(d.maxPrice !== undefined ? { maxPrice: String(d.maxPrice) } : {}),
      ...(d.shortDescription !== undefined ? { shortDescription: d.shortDescription } : {}),
      ...(d.stockStatus !== undefined ? { stockStatus: d.stockStatus } : {}),
      ...(d.isArchived !== undefined
        ? { isArchived: d.isArchived, archivedAt: d.isArchived ? new Date() : null }
        : {}),
    });

    if (!updated) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    const actionType =
      d.isArchived === true
        ? 'PRODUCT_ARCHIVED'
        : d.isArchived === false
          ? 'PRODUCT_RESTORED'
          : 'PRODUCT_UPDATED';

    await recordAuditLog({
      action: actionType,
      entityType: 'product',
      entityId: updated.id,
      summary: `${
        actionType === 'PRODUCT_ARCHIVED'
          ? 'Archived'
          : actionType === 'PRODUCT_RESTORED'
            ? 'Restored'
            : 'Updated'
      } product ${updated.sku || updated.id} (${updated.name}).`,
      metadata: { fields: Object.keys(d) },
    });

    return NextResponse.json({ product: updated });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update product.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  const confirmQuery = request.nextUrl.searchParams.get('confirm') === 'true';
  let confirmBody = false;
  if (!confirmQuery) {
    try {
      const body = (await request.json()) as { confirm?: boolean };
      confirmBody = body?.confirm === true;
    } catch {
      // No JSON body
    }
  }

  if (!confirmQuery && !confirmBody) {
    return NextResponse.json(
      {
        error:
          'Explicit confirmation is required before permanently deleting a product (?confirm=true or { "confirm": true }).',
      },
      { status: 400 }
    );
  }

  const { id } = await context.params;
  try {
    const db = getDb();
    const [existing] = await db
      .select()
      .from(productTable)
      .where(eq(productTable.id, id))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    // Gather all image metadata BEFORE removing the database records
    const imageRows = await db
      .select()
      .from(productImageTable)
      .where(eq(productImageTable.productId, existing.id));

    const cleanupInputs: EnqueueCleanupInput[] = [];
    const seenPublicIds = new Set<string>();

    for (const img of imageRows) {
      if (img.cloudinaryPublicId && !seenPublicIds.has(img.cloudinaryPublicId)) {
        seenPublicIds.add(img.cloudinaryPublicId);
        cleanupInputs.push({
          cloudinaryPublicId: img.cloudinaryPublicId,
          cloudinaryAssetId: img.cloudinaryAssetId,
          resourceType: img.resourceType || 'image',
          secureUrl: img.cloudinaryUrl,
          reason: 'PRODUCT_DELETED',
          sourceProductId: existing.id,
          sourceProductSku: existing.sku,
        });
      }
    }

    // Also inspect legacy products.images JSON for any res.cloudinary.com URLs
    if (existing.images) {
      try {
        const parsed = JSON.parse(existing.images);
        const urls = Array.isArray(parsed) ? parsed : [existing.images];
        for (const u of urls) {
          if (typeof u !== 'string') continue;
          const pubId = extractCloudinaryPublicIdFromUrl(u);
          if (pubId && !seenPublicIds.has(pubId)) {
            seenPublicIds.add(pubId);
            cleanupInputs.push({
              cloudinaryPublicId: pubId,
              resourceType: 'image',
              secureUrl: u,
              reason: 'PRODUCT_DELETED',
              sourceProductId: existing.id,
              sourceProductSku: existing.sku,
            });
          }
        }
      } catch {
        // Ignore non-JSON
      }
    }

    // Remove product & image rows cleanly
    await db.delete(productImageTable).where(eq(productImageTable.productId, existing.id));
    await db.delete(productTable).where(eq(productTable.id, existing.id));

    // Persist transactional outbox cleanup jobs (deletion never depends on Cloudinary network call!)
    const queuedJobs = await enqueueAssetCleanupJobs(cleanupInputs);

    // Run queued cleanup immediately (non-blocking error handling so product deletion always succeeds)
    const cleanupResults =
      queuedJobs.length > 0
        ? await processDueCleanupJobs({ limit: queuedJobs.length + 5 }).catch(() => [])
        : [];

    await recordAuditLog({
      action: 'PRODUCT_DELETED',
      entityType: 'product',
      entityId: existing.id,
      summary: `Permanently deleted product ${existing.sku || existing.id} (${existing.name}) and queued ${queuedJobs.length} Cloudinary cleanup job(s).`,
      metadata: {
        sku: existing.sku,
        name: existing.name,
        queuedCleanupJobs: queuedJobs.length,
        cleanupResults: cleanupResults.map((r) => ({ publicId: r.publicId, status: r.status })),
      },
    });

    return NextResponse.json({
      deleted: true,
      queuedCleanupJobs: queuedJobs.length,
      cleanupResults,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to delete product.' },
      { status: 500 }
    );
  }
}
