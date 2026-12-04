import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { asc, desc, eq } from 'drizzle-orm';
import { requireAdminAuth } from '@/lib/auth/admin-auth';
import { cloudinaryService } from '@/lib/cloudinary/cloudinary.service';
import { productRepository } from '@/database/repository/products/product.repository';
import { productImageRepository } from '@/database/repository/products/product-image.repository';
import { getDb } from '@/database/client';
import { productImageTable } from '@/database/schema/product-image.schema';
import { productTable } from '@/database/schema/product.schema';
import {
  enqueueAssetCleanupJobs,
  processDueCleanupJobs,
} from '@/lib/admin/cloudinary-cleanup.service';
import { recordAuditLog } from '@/lib/admin/audit.service';
import { isSafeExternalHttpUrl } from '@/lib/admin/url-safety';

async function syncProductImagesColumn(productId: string) {
  const db = getDb();
  const rows = await db
    .select({
      cloudinaryUrl: productImageTable.cloudinaryUrl,
    })
    .from(productImageTable)
    .where(eq(productImageTable.productId, productId))
    .orderBy(desc(productImageTable.isPrimary), asc(productImageTable.sortOrder));

  const urls = rows.map((r) => r.cloudinaryUrl).filter(Boolean);
  await db
    .update(productTable)
    .set({ images: JSON.stringify(urls) })
    .where(eq(productTable.id, productId));
  return urls;
}

export async function GET(request: NextRequest) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  const productId = request.nextUrl.searchParams.get('productId');
  if (!productId) {
    return NextResponse.json({ error: 'productId query parameter is required.' }, { status: 400 });
  }

  try {
    const gallery = await productImageRepository.findByProductId(productId);
    return NextResponse.json({ gallery });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load product images.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  try {
    const contentType = request.headers.get('content-type') || '';
    let productId = '';
    let isPrimary = true;
    let altText = '';
    let uploadInput: string | Buffer | null = null;
    let sourceUrl = '';

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      productId = String(formData.get('productId') || '').trim();
      isPrimary = String(formData.get('isPrimary') || 'true') === 'true';
      altText = String(formData.get('altText') || '').trim();
      const imageUrl = String(formData.get('imageUrl') || '').trim();
      const file = formData.get('file');

      if (file instanceof File && file.size > 0) {
        uploadInput = Buffer.from(await file.arrayBuffer());
        sourceUrl = `upload:${file.name}`;
      } else if (imageUrl) {
        uploadInput = imageUrl;
        sourceUrl = imageUrl;
      }
    } else {
      const body = (await request.json()) as {
        productId?: string;
        imageUrl?: string;
        isPrimary?: boolean;
        altText?: string;
      };
      productId = String(body.productId || '').trim();
      isPrimary = body.isPrimary ?? true;
      altText = String(body.altText || '').trim();
      if (body.imageUrl?.trim()) {
        uploadInput = body.imageUrl.trim();
        sourceUrl = body.imageUrl.trim();
      }
    }

    if (!productId || !uploadInput) {
      return NextResponse.json(
        { error: 'productId and either an image file or imageUrl are required.' },
        { status: 400 }
      );
    }

    if (typeof uploadInput === 'string' && !isSafeExternalHttpUrl(uploadInput)) {
      return NextResponse.json(
        { error: 'Invalid or unsafe imageUrl. Please provide a public http(s) URL.' },
        { status: 400 }
      );
    }

    const found = await productRepository.findById(productId);
    if (!found.length) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }
    const product = found[0];

    const existingImages = await productImageRepository.findByProductId(product.id);
    const shouldBePrimary = isPrimary || existingImages.length === 0;
    const previousPrimary = shouldBePrimary
      ? existingImages.find((img) => img.isPrimary)
      : undefined;
    const publicIdSuffix = shouldBePrimary ? `primary-${Date.now()}` : `gallery-${Date.now()}`;

    // Upload new image FIRST before modifying or scheduling cleanup of the old asset
    const uploadRes = await cloudinaryService.upload({
      file: uploadInput,
      folder: `products/${product.sku || product.id}`,
      publicId: publicIdSuffix,
      overwrite: true,
    });

    const db = getDb();
    if (shouldBePrimary) {
      await db
        .update(productImageTable)
        .set({ isPrimary: false, updatedAt: new Date() })
        .where(eq(productImageTable.productId, product.id));
    }

    const [created] = await db
      .insert(productImageTable)
      .values({
        productId: product.id,
        cloudinaryPublicId: uploadRes.publicId,
        cloudinaryAssetId: uploadRes.assetId ?? null,
        resourceType: uploadRes.resourceType || 'image',
        cloudinaryUrl: uploadRes.secureUrl,
        sourceUrl: sourceUrl || uploadRes.secureUrl,
        source: 'admin-cloudinary-upload',
        confidenceScore: '1.0000',
        status: 'UPLOADED',
        altText: altText || product.name,
        sortOrder: shouldBePrimary ? 0 : existingImages.length,
        isPrimary: shouldBePrimary,
      })
      .returning();

    // If replacing primary explicitly via query param ?replacePrimary=true, remove old primary row & queue outbox cleanup
    const replacePrimary = request.nextUrl.searchParams.get('replacePrimary') === 'true';
    let cleanupQueued = 0;
    if (replacePrimary && previousPrimary && previousPrimary.cloudinaryPublicId !== uploadRes.publicId) {
      await db.delete(productImageTable).where(eq(productImageTable.id, previousPrimary.id));
      const jobs = await enqueueAssetCleanupJobs([
        {
          cloudinaryPublicId: previousPrimary.cloudinaryPublicId,
          cloudinaryAssetId: previousPrimary.cloudinaryAssetId,
          resourceType: previousPrimary.resourceType || 'image',
          secureUrl: previousPrimary.cloudinaryUrl,
          reason: 'IMAGE_REPLACED',
          sourceProductId: product.id,
          sourceProductSku: product.sku,
        },
      ]);
      cleanupQueued = jobs.length;
      if (cleanupQueued > 0) {
        void processDueCleanupJobs({ limit: 5 }).catch(() => {});
      }
    }

    const syncedUrls = await syncProductImagesColumn(product.id);
    await recordAuditLog({
      action: replacePrimary ? 'PRODUCT_IMAGE_REPLACED' : 'PRODUCT_IMAGE_UPLOADED',
      entityType: 'product',
      entityId: product.id,
      summary: `${replacePrimary ? 'Replaced primary' : 'Uploaded'} image for product ${product.sku || product.id}.`,
      metadata: { publicId: uploadRes.publicId, cleanupQueued },
    });

    return NextResponse.json(
      { image: created, images: syncedUrls, cleanupQueued },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Cloudinary image upload failed.' },
      { status: 500 }
    );
  }
}

const patchImageSchema = z.object({
  productId: z.string().min(1),
  imageId: z.string().min(1),
});

export async function PATCH(request: NextRequest) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = patchImageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'productId and imageId are required.' }, { status: 400 });
  }

  const { productId, imageId } = parsed.data;
  try {
    const db = getDb();
    await db
      .update(productImageTable)
      .set({ isPrimary: false, updatedAt: new Date() })
      .where(eq(productImageTable.productId, productId));

    await db
      .update(productImageTable)
      .set({ isPrimary: true, sortOrder: 0, updatedAt: new Date() })
      .where(eq(productImageTable.id, imageId));

    const urls = await syncProductImagesColumn(productId);
    const gallery = await productImageRepository.findByProductId(productId);
    return NextResponse.json({ images: urls, gallery });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to set primary image.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  const imageId = request.nextUrl.searchParams.get('imageId');
  const productId = request.nextUrl.searchParams.get('productId');

  if (!imageId || !productId) {
    return NextResponse.json(
      { error: 'imageId and productId query parameters are required.' },
      { status: 400 }
    );
  }

  try {
    const gallery = await productImageRepository.findByProductId(productId);
    const target = gallery.find((img) => img.id === imageId);
    if (!target) {
      return NextResponse.json({ error: 'Image record not found.' }, { status: 404 });
    }

    await productImageRepository.delete(imageId);

    // Queue transactional Cloudinary cleanup job (shared-asset & ownership verified before destroy)
    const jobs = await enqueueAssetCleanupJobs([
      {
        cloudinaryPublicId: target.cloudinaryPublicId,
        cloudinaryAssetId: target.cloudinaryAssetId,
        resourceType: target.resourceType || 'image',
        secureUrl: target.cloudinaryUrl,
        reason: 'IMAGE_REPLACED',
        sourceProductId: productId,
      },
    ]);
    if (jobs.length > 0) {
      void processDueCleanupJobs({ limit: 5 }).catch(() => {});
    }

    // Ensure at least one remaining image is promoted to primary if primary was deleted
    const remaining = await productImageRepository.findByProductId(productId);
    if (remaining.length > 0 && !remaining.some((img) => img.isPrimary)) {
      const db = getDb();
      await db
        .update(productImageTable)
        .set({ isPrimary: true, updatedAt: new Date() })
        .where(eq(productImageTable.id, remaining[0].id));
    }

    const urls = await syncProductImagesColumn(productId);
    const updatedGallery = await productImageRepository.findByProductId(productId);
    await recordAuditLog({
      action: 'PRODUCT_IMAGE_DELETED',
      entityType: 'product',
      entityId: productId,
      summary: `Removed image ${target.cloudinaryPublicId} from product ${productId} (${jobs.length} cleanup job queued).`,
    });
    return NextResponse.json({
      deleted: true,
      queuedCleanupJobs: jobs.length,
      images: urls,
      gallery: updatedGallery,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to delete product image.' },
      { status: 500 }
    );
  }
}
