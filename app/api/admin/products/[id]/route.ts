import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminAuth } from '@/lib/auth/admin-auth';
import { productRepository } from '@/database/repository/products/product.repository';
import { productImageRepository } from '@/database/repository/products/product-image.repository';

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
    });

    if (!updated) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }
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

  const { id } = await context.params;
  try {
    const deleted = await productRepository.deleteProduct(id);
    if (!deleted) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to delete product.' },
      { status: 500 }
    );
  }
}
