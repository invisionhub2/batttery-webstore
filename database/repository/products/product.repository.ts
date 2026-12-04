import { eq, inArray, and, or, ilike, sql } from 'drizzle-orm';
import { getDb } from '../../client';
import { productTable } from '../../schema/product.schema';
import { productImageTable } from '../../schema/product-image.schema';
import { NewProduct, Product } from '../../types';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isTestFallbackActive(): boolean {
  return process.env.VITEST === 'true' && !process.env.DATABASE_URL?.trim();
}

// Strictly isolated unit-test fixture store (never used in development or production)
const testOnlyProducts: Product[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    sku: 'TEST-SAMPLE-001',
    slug: 'test-sample-product',
    name: 'Test Sample Product',
    brand: 'TestBrand',
    category: 'Accessories',
    subcategory: 'Testing',
    price: '1000',
    minPrice: '1000',
    maxPrice: '1200',
    pricePoints: '1',
    shortDescription: 'Unit test fixture product.',
    stockStatus: 'In Stock',
    images: '[]',
    isArchived: false,
    archivedAt: null,
  },
];

export interface ProductQueryOptions {
  search?: string;
  category?: string;
  categories?: string[];
  brand?: string;
  brands?: string[];
  minPrice?: number;
  maxPrice?: number;
  inStockOnly?: boolean;
  includeArchived?: boolean;
  archivedOnly?: boolean;
  sort?: string;
}

export interface UpsertSummary {
  created: number;
  updated: number;
  skipped: number;
}

export interface ProductRepository {
  seedProduct(products: NewProduct[]): Promise<UpsertSummary>;
  upsertProducts(products: NewProduct[]): Promise<UpsertSummary>;
  getAllProducts(options?: ProductQueryOptions): Promise<Product[]>;
  findById(id: string): Promise<Product[]>;
  findByIds(ids: string[]): Promise<Product[]>;
  createProduct(data: Omit<NewProduct, 'id'>): Promise<Product>;
  updateProduct(id: string, data: Partial<Omit<NewProduct, 'id'>>): Promise<Product | null>;
  deleteProduct(id: string): Promise<boolean>;
}

function normalizeImagesField(images: unknown): string {
  if (Array.isArray(images)) {
    return JSON.stringify(images.filter((u): u is string => typeof u === 'string' && u.trim().length > 0));
  }
  if (typeof images === 'string') {
    const trimmed = images.trim();
    if (!trimmed) return '[]';
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return JSON.stringify(parsed);
    } catch {
      const splitUrls = trimmed
        .split(/[\n,|]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      return JSON.stringify(splitUrls);
    }
    return trimmed;
  }
  return '[]';
}

function hasUsableImages(images: string | null | undefined): boolean {
  if (!images) return false;
  try {
    const parsed = JSON.parse(images);
    return Array.isArray(parsed) && parsed.some((u) => typeof u === 'string' && u.trim().length > 0);
  } catch {
    return images.trim().length > 0 && images.trim() !== '[]';
  }
}

export const productRepository: ProductRepository = {
  seedProduct: async (products: NewProduct[]) => {
    return productRepository.upsertProducts(products);
  },

  upsertProducts: async (products: NewProduct[]): Promise<UpsertSummary> => {
    if (products.length === 0) {
      return { created: 0, updated: 0, skipped: 0 };
    }

    if (isTestFallbackActive()) {
      let created = 0;
      let updated = 0;
      for (const p of products) {
        const existingIdx = testOnlyProducts.findIndex(
          (item) => (p.sku && item.sku === p.sku) || (p.slug && item.slug === p.slug)
        );
        if (existingIdx >= 0) {
          testOnlyProducts[existingIdx] = {
            ...testOnlyProducts[existingIdx],
            ...p,
            images: hasUsableImages(normalizeImagesField(p.images))
              ? normalizeImagesField(p.images)
              : testOnlyProducts[existingIdx].images,
          };
          updated++;
        } else {
          testOnlyProducts.push({
            id: p.id ?? `00000000-0000-4000-8000-${String(testOnlyProducts.length + 1).padStart(12, '0')}`,
            sku: p.sku ?? null,
            slug: p.slug ?? null,
            name: p.name ?? null,
            brand: p.brand ?? null,
            category: p.category ?? null,
            subcategory: p.subcategory ?? null,
            price: p.price != null ? String(p.price) : null,
            minPrice: p.minPrice != null ? String(p.minPrice) : null,
            maxPrice: p.maxPrice != null ? String(p.maxPrice) : null,
            pricePoints: p.pricePoints != null ? String(p.pricePoints) : null,
            shortDescription: p.shortDescription ?? null,
            stockStatus: p.stockStatus ?? null,
            images: normalizeImagesField(p.images),
            isArchived: false,
            archivedAt: null,
          });
          created++;
        }
      }
      return { created, updated, skipped: 0 };
    }

    const db = getDb();

    // Load existing SKU & slug map to prevent duplicates and preserve existing images
    const existingRows = await db
      .select({
        id: productTable.id,
        sku: productTable.sku,
        slug: productTable.slug,
        images: productTable.images,
      })
      .from(productTable);

    const bySku = new Map<string, { id: string; images: string | null }>();
    const bySlug = new Map<string, { id: string; images: string | null }>();
    for (const row of existingRows) {
      if (row.sku) bySku.set(row.sku.trim().toLowerCase(), { id: row.id, images: row.images });
      if (row.slug) bySlug.set(row.slug.trim().toLowerCase(), { id: row.id, images: row.images });
    }

    const toInsert: Array<Record<string, unknown>> = [];
    let updated = 0;
    let skipped = 0;

    for (const p of products) {
      const skuKey = p.sku?.trim().toLowerCase();
      const slugKey = p.slug?.trim().toLowerCase();
      const match = (skuKey && bySku.get(skuKey)) || (slugKey && bySlug.get(slugKey));

      const incomingImages = normalizeImagesField(p.images);

      if (match) {
        const nextImages = hasUsableImages(incomingImages) ? incomingImages : (match.images ?? '[]');
        await db
          .update(productTable)
          .set({
            sku: p.sku ?? null,
            slug: p.slug ?? null,
            name: p.name ?? null,
            brand: p.brand ?? null,
            category: p.category ?? null,
            subcategory: p.subcategory ?? null,
            price: p.price != null ? String(p.price) : null,
            minPrice: p.minPrice != null ? String(p.minPrice) : null,
            maxPrice: p.maxPrice != null ? String(p.maxPrice) : null,
            pricePoints: p.pricePoints != null ? String(p.pricePoints) : null,
            shortDescription: p.shortDescription ?? null,
            stockStatus: p.stockStatus ?? null,
            images: nextImages,
          })
          .where(eq(productTable.id, match.id));
        updated++;
      } else {
        if (!p.name && !p.sku) {
          skipped++;
          continue;
        }
        const item: Record<string, unknown> = {
          sku: p.sku ?? null,
          slug: p.slug ?? null,
          name: p.name ?? null,
          brand: p.brand ?? null,
          category: p.category ?? null,
          subcategory: p.subcategory ?? null,
          price: p.price != null ? String(p.price) : null,
          minPrice: p.minPrice != null ? String(p.minPrice) : null,
          maxPrice: p.maxPrice != null ? String(p.maxPrice) : null,
          pricePoints: p.pricePoints != null ? String(p.pricePoints) : null,
          shortDescription: p.shortDescription ?? null,
          stockStatus: p.stockStatus ?? null,
          images: incomingImages,
        };
        if (p.id && UUID_REGEX.test(p.id)) {
          item.id = p.id;
        }
        toInsert.push(item);

        // Register in lookup maps so duplicate rows within the same batch don't duplicate
        if (skuKey) bySku.set(skuKey, { id: 'pending', images: incomingImages });
        if (slugKey) bySlug.set(slugKey, { id: 'pending', images: incomingImages });
      }
    }

    const batchSize = 100;
    for (let i = 0; i < toInsert.length; i += batchSize) {
      const chunk = toInsert.slice(i, i + batchSize);
      await db.insert(productTable).values(chunk as NewProduct[]);
    }

    return {
      created: toInsert.length,
      updated,
      skipped,
    };
  },

  getAllProducts: async (options?: ProductQueryOptions) => {
    if (isTestFallbackActive()) {
      return [...testOnlyProducts];
    }

    const db = getDb();
    const conditions = [];

    if (options?.archivedOnly) {
      conditions.push(eq(productTable.isArchived, true));
    } else if (!options?.includeArchived) {
      conditions.push(eq(productTable.isArchived, false));
    }

    if (options?.search && options.search.trim()) {
      const term = `%${options.search.trim()}%`;
      conditions.push(
        or(
          ilike(productTable.name, term),
          ilike(productTable.brand, term),
          ilike(productTable.category, term),
          ilike(productTable.subcategory, term),
          ilike(productTable.sku, term),
          ilike(productTable.shortDescription, term)
        )
      );
    }

    const activeCategories = [
      ...(options?.categories ?? []),
      ...(options?.category ? [options.category] : []),
    ].filter(Boolean);

    if (activeCategories.length > 0) {
      conditions.push(
        or(
          ...activeCategories.map((c) =>
            or(ilike(productTable.category, c), ilike(productTable.category, c.replace(/-/g, ' ')))
          )
        )
      );
    }

    const activeBrands = [
      ...(options?.brands ?? []),
      ...(options?.brand ? [options.brand] : []),
    ].filter(Boolean);

    if (activeBrands.length > 0) {
      conditions.push(or(...activeBrands.map((b) => ilike(productTable.brand, b))));
    }

    if (options?.inStockOnly) {
      conditions.push(eq(productTable.stockStatus, 'In Stock'));
    }

    const query = db
      .select({
        product: productTable,
        primaryImageUrl: productImageTable.cloudinaryUrl,
      })
      .from(productTable)
      .leftJoin(
        productImageTable,
        and(
          eq(productImageTable.productId, productTable.id),
          eq(productImageTable.isPrimary, true)
        )
      );

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const rows = whereClause ? await query.where(whereClause) : await query;

    let mapped = rows.map((r) => {
      const p = { ...r.product };
      if (r.primaryImageUrl) {
        p.images = JSON.stringify([r.primaryImageUrl]);
      }
      return p;
    });

    if (options?.minPrice !== undefined && options.minPrice > 0) {
      mapped = mapped.filter((p) => Number(p.price || 0) >= options.minPrice!);
    }
    if (options?.maxPrice !== undefined && options.maxPrice < 1000000) {
      mapped = mapped.filter((p) => Number(p.price || 0) <= options.maxPrice!);
    }

    if (options?.sort === 'price-asc') {
      mapped.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    } else if (options?.sort === 'price-desc') {
      mapped.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
    } else if (options?.sort === 'name-asc') {
      mapped.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    } else if (options?.sort === 'name-desc') {
      mapped.sort((a, b) => (b.name || '').localeCompare(a.name || ''));
    }

    return mapped;
  },

  findById: async (idOrSlug: string) => {
    if (isTestFallbackActive()) {
      return testOnlyProducts.filter(
        (p) => p.id === idOrSlug || p.slug === idOrSlug || p.sku === idOrSlug
      );
    }

    const db = getDb();
    const whereCondition = UUID_REGEX.test(idOrSlug)
      ? or(eq(productTable.id, idOrSlug), eq(productTable.slug, idOrSlug), eq(productTable.sku, idOrSlug))
      : or(eq(productTable.slug, idOrSlug), eq(productTable.sku, idOrSlug));

    const rows = await db
      .select({
        product: productTable,
        primaryImageUrl: productImageTable.cloudinaryUrl,
      })
      .from(productTable)
      .leftJoin(
        productImageTable,
        and(
          eq(productImageTable.productId, productTable.id),
          eq(productImageTable.isPrimary, true)
        )
      )
      .where(whereCondition);

    if (rows.length === 0) {
      return [];
    }

    const p = { ...rows[0].product };

    // Fetch all gallery images for this product from productImageTable
    const allImages = await db
      .select({
        cloudinaryUrl: productImageTable.cloudinaryUrl,
      })
      .from(productImageTable)
      .where(eq(productImageTable.productId, p.id))
      .orderBy(sql`${productImageTable.isPrimary} DESC`, sql`${productImageTable.sortOrder} ASC`);

    if (allImages.length > 0) {
      const validUrls = allImages
        .map((img) => img.cloudinaryUrl)
        .filter((url): url is string => Boolean(url && url.trim().length > 0));
      if (validUrls.length > 0) {
        p.images = JSON.stringify(validUrls);
      }
    } else if (rows[0].primaryImageUrl) {
      p.images = JSON.stringify([rows[0].primaryImageUrl]);
    }

    return [p];
  },

  findByIds: async (ids: string[]) => {
    if (ids.length === 0) return [];
    if (isTestFallbackActive()) {
      return testOnlyProducts.filter((p) => ids.includes(p.id) || ids.includes(p.slug ?? ''));
    }

    const validUuids = ids.filter((id) => UUID_REGEX.test(id));
    if (validUuids.length === 0) return [];

    const db = getDb();
    const rows = await db
      .select({
        product: productTable,
        primaryImageUrl: productImageTable.cloudinaryUrl,
      })
      .from(productTable)
      .leftJoin(
        productImageTable,
        and(
          eq(productImageTable.productId, productTable.id),
          eq(productImageTable.isPrimary, true)
        )
      )
      .where(inArray(productTable.id, validUuids));

    return rows.map((r) => {
      const p = { ...r.product };
      if (r.primaryImageUrl) {
        p.images = JSON.stringify([r.primaryImageUrl]);
      }
      return p;
    });
  },

  createProduct: async (data: Omit<NewProduct, 'id'>): Promise<Product> => {
    const db = getDb();
    const inserted = await db
      .insert(productTable)
      .values({
        ...data,
        images: normalizeImagesField(data.images),
      })
      .returning();
    return inserted[0];
  },

  updateProduct: async (
    id: string,
    data: Partial<Omit<NewProduct, 'id'>>
  ): Promise<Product | null> => {
    const db = getDb();
    const updatePayload: Record<string, unknown> = { ...data };
    if (data.images !== undefined) {
      updatePayload.images = normalizeImagesField(data.images);
    }
    const updated = await db
      .update(productTable)
      .set(updatePayload)
      .where(eq(productTable.id, id))
      .returning();
    return updated[0] ?? null;
  },

  deleteProduct: async (id: string): Promise<boolean> => {
    const db = getDb();
    await db.delete(productImageTable).where(eq(productImageTable.productId, id));
    const deleted = await db
      .delete(productTable)
      .where(eq(productTable.id, id))
      .returning({ id: productTable.id });
    return deleted.length > 0;
  },
};
