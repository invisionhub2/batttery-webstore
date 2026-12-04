import { NextRequest, NextResponse } from 'next/server';
import { productRepository } from '@/database/repository/products/product.repository';
import { searchProducts } from '@/features/products/bussiness/search-product';

function parseFirstImage(images: unknown): string | null {
  if (!images) return null;
  if (Array.isArray(images)) {
    const first = images[0];
    return typeof first === 'string' && first.trim() ? first.trim() : null;
  }
  if (typeof images === 'string') {
    try {
      const parsed = JSON.parse(images);
      if (Array.isArray(parsed) && typeof parsed[0] === 'string' && parsed[0].trim()) {
        return parsed[0].trim();
      }
    } catch {
      if (images.trim().startsWith('http') || images.trim().startsWith('/')) {
        return images.trim();
      }
    }
  }
  return null;
}

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get('q') || '').trim();
  if (q.length < 2) {
    return NextResponse.json({ suggestions: [] });
  }

  try {
    const all = await productRepository.getAllProducts();
    const allMatches = searchProducts(all, q);
    const matched = allMatches.slice(0, 6);

    const suggestions = matched.map((p) => ({
      id: p.id,
      name: p.name ?? 'Product',
      sku: p.sku ?? null,
      category: p.category ?? null,
      brand: p.brand ?? null,
      stockStatus: p.stockStatus ?? 'In Stock',
      image: parseFirstImage(p.images),
    }));

    return NextResponse.json({ suggestions, totalMatches: allMatches.length });
  } catch (error) {
    return NextResponse.json(
      {
        suggestions: [],
        error: error instanceof Error ? error.message : 'Unable to fetch suggestions.',
      },
      { status: 500 }
    );
  }
}
