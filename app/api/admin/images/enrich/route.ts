import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminAuth } from '@/lib/auth/admin-auth';
import { productRepository } from '@/database/repository/products/product.repository';
import { productImageRepository } from '@/database/repository/products/product-image.repository';
import { defaultProductImageEnricher } from '@/lib/image-search/enricher.service';
import { isCloudinaryConfigured } from '@/lib/cloudinary/cloudinary.service';

const enrichBodySchema = z.object({
  productId: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(25).default(5),
  forceOverwrite: z.boolean().default(false),
  uploadLowConfidenceForReview: z.boolean().default(false),
});

export async function POST(request: NextRequest) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  const hasSerpApi = Boolean(
    process.env.SERPAPI_API_KEY?.trim() ||
      process.env.SERP_API_KEY?.trim() ||
      process.env.SERPER_API_KEY?.trim()
  );

  if (!hasSerpApi) {
    return NextResponse.json(
      { error: 'SERPAPI_API_KEY is not configured in server environment variables.' },
      { status: 503 }
    );
  }

  if (!isCloudinaryConfigured()) {
    return NextResponse.json(
      { error: 'Cloudinary credentials are not configured in server environment variables.' },
      { status: 503 }
    );
  }

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    // Allow empty JSON body with defaults
  }

  const parsed = enrichBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid request payload.' },
      { status: 400 }
    );
  }

  const { productId, limit, forceOverwrite, uploadLowConfidenceForReview } = parsed.data;

  try {
    if (productId) {
      const found = await productRepository.findById(productId);
      if (!found.length) {
        return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
      }
      const result = await defaultProductImageEnricher.enrichProductImage(found[0], {
        forceOverwrite,
        uploadLowConfidenceForReview,
      });
      return NextResponse.json({ results: [result] });
    }

    const [allProducts, primaryIds] = await Promise.all([
      productRepository.getAllProducts(),
      productImageRepository.findAllPrimaryProductIds(),
    ]);

    const targets = allProducts
      .filter((p) => {
        if (forceOverwrite) return true;
        if (primaryIds.has(p.id)) return false;
        try {
          const parsedImgs = p.images ? JSON.parse(p.images) : [];
          return !Array.isArray(parsedImgs) || parsedImgs.length === 0;
        } catch {
          return !p.images?.trim();
        }
      })
      .slice(0, limit);

    const results = [];
    for (const prod of targets) {
      const res = await defaultProductImageEnricher.enrichProductImage(prod, {
        forceOverwrite,
        uploadLowConfidenceForReview,
      });
      results.push(res);
    }

    return NextResponse.json({
      processed: results.length,
      results,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Enrichment execution failed.' },
      { status: 500 }
    );
  }
}
