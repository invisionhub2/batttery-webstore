import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminAuth } from '@/lib/auth/admin-auth';
import { productRepository } from '@/database/repository/products/product.repository';
import { productImageRepository } from '@/database/repository/products/product-image.repository';

const createProductSchema = z.object({
  sku: z.string().trim().min(1, 'SKU is required').max(120),
  slug: z.string().trim().min(1).max(200).optional(),
  name: z.string().trim().min(2, 'Product name is required').max(255),
  brand: z.string().trim().max(120).optional().default(''),
  category: z.string().trim().min(1, 'Category is required').max(120),
  subcategory: z.string().trim().max(120).optional().default(''),
  price: z.coerce.number().min(0).default(0),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  shortDescription: z.string().trim().max(2000).optional().default(''),
  stockStatus: z.enum(['In Stock', 'Out of Stock']).default('In Stock'),
  images: z.array(z.string().trim().url()).optional().default([]),
});

function normalizeSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export async function GET(request: NextRequest) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  try {
    const search = request.nextUrl.searchParams.get('search') || undefined;
    const category = request.nextUrl.searchParams.get('category') || undefined;
    const status = request.nextUrl.searchParams.get('status') || 'active';
    const missingImagesOnly = request.nextUrl.searchParams.get('missingImages') === 'true';
    const pageParam = request.nextUrl.searchParams.get('page');
    const pageSizeParam = request.nextUrl.searchParams.get('pageSize');

    const includeArchived = status === 'all' || status === 'archived';
    const archivedOnly = status === 'archived';

    const [products, primaryIds] = await Promise.all([
      productRepository.getAllProducts({
        search,
        category,
        includeArchived,
        archivedOnly,
        inStockOnly: status === 'in-stock',
        sort: 'name-asc',
      }),
      productImageRepository.findAllPrimaryProductIds(),
    ]);

    let enrichedList = products.map((product) => {
      let imageCount = 0;
      try {
        const parsed = product.images ? JSON.parse(product.images) : [];
        if (Array.isArray(parsed)) {
          imageCount = parsed.filter((u) => typeof u === 'string' && u.trim()).length;
        }
      } catch {
        if (product.images?.trim()) imageCount = 1;
      }

      return {
        ...product,
        hasPrimaryImageRecord: primaryIds.has(product.id),
        imageCount,
      };
    });

    if (status === 'out-of-stock') {
      enrichedList = enrichedList.filter((p) => p.stockStatus === 'Out of Stock');
    }

    if (missingImagesOnly) {
      enrichedList = enrichedList.filter((p) => p.imageCount === 0);
    }

    const totalFiltered = enrichedList.length;

    if (pageParam) {
      const page = Math.max(1, Number(pageParam) || 1);
      const pageSize = Math.min(200, Math.max(10, Number(pageSizeParam) || 50));
      const start = (page - 1) * pageSize;
      return NextResponse.json({
        products: enrichedList.slice(start, start + pageSize),
        total: totalFiltered,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(totalFiltered / pageSize)),
      });
    }

    return NextResponse.json({
      products: enrichedList,
      total: totalFiltered,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch products.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = createProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Validation failed.' },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const slug = normalizeSlug(data.slug || `${data.name}-${data.sku}`);

  try {
    const existing = await productRepository.findById(slug);
    if (existing.length > 0) {
      return NextResponse.json(
        { error: 'A product with this slug or SKU already exists.' },
        { status: 409 }
      );
    }

    const created = await productRepository.createProduct({
      sku: data.sku,
      slug,
      name: data.name,
      brand: data.brand,
      category: data.category,
      subcategory: data.subcategory,
      price: String(data.price),
      minPrice: String(data.minPrice ?? data.price),
      maxPrice: String(data.maxPrice ?? data.price),
      pricePoints: '1',
      shortDescription: data.shortDescription,
      stockStatus: data.stockStatus,
      images: JSON.stringify(data.images),
    });

    return NextResponse.json({ product: created }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to create product.' },
      { status: 500 }
    );
  }
}
