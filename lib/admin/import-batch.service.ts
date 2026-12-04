import crypto from 'crypto';
import { asc, desc, eq, inArray } from 'drizzle-orm';
import { getDb } from '@/database/client';
import {
  categoriesTable,
  imageReviewsTable,
  importBatchesTable,
  importBatchItemsTable,
} from '@/database/schema/admin-lifecycle.schema';
import { productImageTable } from '@/database/schema/product-image.schema';
import { productTable } from '@/database/schema/product.schema';
import type { ImportBatch, ImportBatchItem, Product } from '@/database/types';
import { parseExcelBuffer } from '@/features/products/import/parser';
import { transformRow } from '@/features/products/import/transformer';
import { ProductImportSchema } from '@/features/products/schema';
import type { ExcelProduct } from '@/features/products/types/excel-product.type';
import { cloudinaryService, isCloudinaryConfigured } from '@/lib/cloudinary/cloudinary.service';
import { buildImageSearchQuery } from '@/lib/image-search/query-builder';
import { defaultImageSearchService } from '@/lib/image-search/service';
import { defaultImageValidator } from '@/lib/image-search/validator';
import { calculateConfidence } from '@/lib/image-search/confidence-scorer';
import { recordAuditLog } from './audit.service';
import { enqueueAssetCleanupJobs, processDueCleanupJobs } from './cloudinary-cleanup.service';
import { isSafeExternalHttpUrl, normalizeSlug } from './url-safety';

export const MAX_EXCEL_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_EXCEL_ROWS = 2000;

export interface PreviewRowItem {
  rowNumber: number;
  sku: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  subcategory: string;
  price: number;
  minPrice: number;
  maxPrice: number;
  pricePoints: number;
  shortDescription: string;
  stockStatus: 'In Stock' | 'Out of Stock';
  originalImageUrls: string[];
  rawRow: Record<string, unknown>;
  validationStatus: 'VALID' | 'INVALID' | 'CONFLICT';
  validationErrors: string[];
  warnings: string[];
  conflictType: 'NONE' | 'EXISTING_SKU' | 'EXISTING_SLUG';
  conflictResolution: 'PENDING' | 'SKIP' | 'UPDATE';
  existingProductId: string | null;
  existingProductName: string | null;
}

export interface WorkbookValidationResult {
  fileName: string;
  fileHash: string;
  fileSizeBytes: number;
  duplicateBatchMatch: { id: string; batchCode: string; status: string; createdAt: Date } | null;
  rows: PreviewRowItem[];
  summary: {
    totalRows: number;
    validRows: number;
    invalidRows: number;
    conflictRows: number;
  };
  knownCategories: string[];
}

export function validateExcelFileMeta(fileName: string, fileSizeBytes: number): string | null {
  const lower = fileName.trim().toLowerCase();
  if (!lower.endsWith('.xlsx')) {
    return 'Unsupported file format. Please upload an official .xlsx Excel workbook.';
  }
  if (fileSizeBytes <= 0) {
    return 'Uploaded Excel file is empty.';
  }
  if (fileSizeBytes > MAX_EXCEL_FILE_BYTES) {
    return `File exceeds the ${Math.round(MAX_EXCEL_FILE_BYTES / (1024 * 1024))} MB size limit.`;
  }
  return null;
}

export function computeFileHash(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function generateBatchCode(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `BAT-${datePart}-${randPart}`;
}

/**
 * Pure row validator usable both with live DB lookup maps and in isolated unit tests.
 */
export function evaluateParsedRows(
  rawRows: Record<string, unknown>[],
  existingLookup: {
    bySku: Map<string, { id: string; name: string | null }>;
    bySlug: Map<string, { id: string; name: string | null }>;
  },
  knownCategories: string[] = []
): PreviewRowItem[] {
  const knownCatLower = new Set(knownCategories.map((c) => c.trim().toLowerCase()));
  const transformed = rawRows.map((raw) => transformRow(raw as unknown as ExcelProduct));

  const skuCounts = new Map<string, number>();
  const slugCounts = new Map<string, number>();
  for (const p of transformed) {
    const skuKey = p.sku.trim().toLowerCase();
    const slugKey = p.slug.trim().toLowerCase();
    if (skuKey) skuCounts.set(skuKey, (skuCounts.get(skuKey) ?? 0) + 1);
    if (slugKey) slugCounts.set(slugKey, (slugCounts.get(slugKey) ?? 0) + 1);
  }

  return transformed.map((p, index) => {
    const raw = rawRows[index] ?? {};
    const errors: string[] = [];
    const warnings: string[] = [];

    const zodResult = ProductImportSchema.safeParse(p);
    if (!zodResult.success) {
      for (const issue of zodResult.error.issues) {
        const field = issue.path.join('.') || 'row';
        errors.push(`${field}: ${issue.message}`);
      }
    }

    // Price sanity checks
    if (!Number.isFinite(p.price) || p.price < 0) {
      errors.push('Avg Price (₦) must be a non-negative number.');
    }
    if (p.minPrice > 0 && p.maxPrice > 0 && p.minPrice > p.maxPrice) {
      errors.push(`Min Price (${p.minPrice}) cannot exceed Max Price (${p.maxPrice}).`);
    }

    // Check raw Stock Status if explicitly supplied
    const rawStatus = String(raw['Stock Status'] ?? '').trim();
    if (rawStatus && rawStatus !== 'In Stock' && rawStatus !== 'Out of Stock') {
      errors.push(`Invalid Stock Status "${rawStatus}". Use "In Stock" or "Out of Stock".`);
    }

    // Validate supplied image URLs (block unsafe schemes/private hosts)
    for (const url of p.images) {
      if (url.startsWith('http') && !isSafeExternalHttpUrl(url)) {
        errors.push(`Blocked unsafe image URL: ${url}`);
      }
    }

    // Intra-file duplicates are strict row-level validation errors
    const skuKey = p.sku.trim().toLowerCase();
    const slugKey = p.slug.trim().toLowerCase();
    if (skuKey && (skuCounts.get(skuKey) ?? 0) > 1) {
      errors.push(`Duplicate SKU inside spreadsheet: ${p.sku}`);
    }
    if (slugKey && (slugCounts.get(slugKey) ?? 0) > 1) {
      errors.push(`Duplicate Slug inside spreadsheet: ${p.slug}`);
    }

    // Unknown category warning (non-blocking — new category will be registered on publish if approved)
    if (p.category && knownCatLower.size > 0 && !knownCatLower.has(p.category.trim().toLowerCase())) {
      warnings.push(`New category "${p.category}" will be added if published.`);
    }

    // Existing live catalogue SKU/slug conflict detection (for admin Skip vs Update choice)
    let conflictType: 'NONE' | 'EXISTING_SKU' | 'EXISTING_SLUG' = 'NONE';
    let existingMatch: { id: string; name: string | null } | undefined;
    if (skuKey && existingLookup.bySku.has(skuKey)) {
      conflictType = 'EXISTING_SKU';
      existingMatch = existingLookup.bySku.get(skuKey);
    } else if (slugKey && existingLookup.bySlug.has(slugKey)) {
      conflictType = 'EXISTING_SLUG';
      existingMatch = existingLookup.bySlug.get(slugKey);
    }

    const validationStatus: 'VALID' | 'INVALID' | 'CONFLICT' =
      errors.length > 0 ? 'INVALID' : conflictType !== 'NONE' ? 'CONFLICT' : 'VALID';

    return {
      rowNumber: index + 1,
      sku: p.sku,
      slug: p.slug,
      name: p.name,
      brand: p.brand,
      category: p.category,
      subcategory: p.subcategory,
      price: p.price,
      minPrice: p.minPrice || p.price,
      maxPrice: p.maxPrice || p.price,
      pricePoints: p.pricePoints || 1,
      shortDescription: p.shortDescription,
      stockStatus: p.stockStatus,
      originalImageUrls: p.images,
      rawRow: raw,
      validationStatus,
      validationErrors: errors,
      warnings,
      conflictType,
      conflictResolution: 'PENDING',
      existingProductId: existingMatch?.id ?? null,
      existingProductName: existingMatch?.name ?? null,
    };
  });
}

/**
 * Parses and validates an uploaded .xlsx buffer against the live PostgreSQL catalogue
 * without mutating any live products.
 */
export async function validateUploadedWorkbook(
  buffer: Buffer,
  fileName: string,
  fileSizeBytes = buffer.byteLength
): Promise<WorkbookValidationResult> {
  const metaError = validateExcelFileMeta(fileName, fileSizeBytes);
  if (metaError) {
    throw new Error(metaError);
  }

  const rawRows = parseExcelBuffer(buffer) as Record<string, unknown>[];
  if (!Array.isArray(rawRows) || rawRows.length === 0) {
    throw new Error('The uploaded spreadsheet contains no product rows.');
  }
  if (rawRows.length > MAX_EXCEL_ROWS) {
    throw new Error(`Spreadsheet exceeds the maximum of ${MAX_EXCEL_ROWS.toLocaleString()} rows per batch.`);
  }

  const firstRow = rawRows[0] ?? {};
  const hasCoreHeaders = 'SKU' in firstRow && 'Product Name' in firstRow && 'Category' in firstRow;
  if (!hasCoreHeaders) {
    throw new Error(
      'Missing required columns. Please download and use the official BatteryStore Excel template (requires SKU, Product Name, Brand, Category, Avg Price (₦)).'
    );
  }

  const db = getDb();
  const fileHash = computeFileHash(buffer);

  const [existingProducts, existingCategories, priorBatches] = await Promise.all([
    db
      .select({
        id: productTable.id,
        sku: productTable.sku,
        slug: productTable.slug,
        name: productTable.name,
      })
      .from(productTable),
    db
      .select({ name: categoriesTable.name })
      .from(categoriesTable)
      .orderBy(asc(categoriesTable.sortOrder), asc(categoriesTable.name)),
    db
      .select({
        id: importBatchesTable.id,
        batchCode: importBatchesTable.batchCode,
        status: importBatchesTable.status,
        createdAt: importBatchesTable.createdAt,
      })
      .from(importBatchesTable)
      .where(eq(importBatchesTable.fileHash, fileHash))
      .orderBy(desc(importBatchesTable.createdAt))
      .limit(1),
  ]);

  const bySku = new Map<string, { id: string; name: string | null }>();
  const bySlug = new Map<string, { id: string; name: string | null }>();
  for (const row of existingProducts) {
    if (row.sku) bySku.set(row.sku.trim().toLowerCase(), { id: row.id, name: row.name });
    if (row.slug) bySlug.set(row.slug.trim().toLowerCase(), { id: row.id, name: row.name });
  }

  const knownCategories = existingCategories.map((c) => c.name);
  const rows = evaluateParsedRows(rawRows, { bySku, bySlug }, knownCategories);

  const validRows = rows.filter((r) => r.validationStatus === 'VALID').length;
  const invalidRows = rows.filter((r) => r.validationStatus === 'INVALID').length;
  const conflictRows = rows.filter((r) => r.validationStatus === 'CONFLICT').length;

  return {
    fileName,
    fileHash,
    fileSizeBytes,
    duplicateBatchMatch: priorBatches[0] ?? null,
    rows,
    summary: {
      totalRows: rows.length,
      validRows,
      invalidRows,
      conflictRows,
    },
    knownCategories,
  };
}

/**
 * Recomputes batch counters and derives the authoritative batch lifecycle status.
 */
export async function recomputeBatchCounters(
  batchId: string,
  overrideStatus?: ImportBatch['status']
): Promise<ImportBatch | null> {
  const db = getDb();
  const [batch] = await db
    .select()
    .from(importBatchesTable)
    .where(eq(importBatchesTable.id, batchId))
    .limit(1);

  if (!batch) return null;

  const items = await db
    .select()
    .from(importBatchItemsTable)
    .where(eq(importBatchItemsTable.batchId, batchId));

  const totalRows = items.length;
  const validRows = items.filter((i) => i.validationStatus === 'VALID').length;
  const invalidRows = items.filter((i) => i.validationStatus === 'INVALID').length;
  const conflictRows = items.filter((i) => i.validationStatus === 'CONFLICT').length;
  const enrichedRows = items.filter(
    (i) =>
      i.enrichmentStatus === 'ENRICHED' ||
      i.enrichmentStatus === 'MANUAL' ||
      Boolean(i.candidateImageUrl)
  ).length;
  const approvedRows = items.filter((i) => i.reviewStatus === 'APPROVED').length;
  const rejectedRows = items.filter((i) => i.reviewStatus === 'REJECTED').length;
  const publishedRows = items.filter((i) => i.publishStatus === 'PUBLISHED').length;
  const updatedRows = items.filter((i) => i.publishStatus === 'UPDATED').length;
  const skippedRows = items.filter(
    (i) =>
      i.publishStatus === 'SKIPPED' ||
      (i.validationStatus === 'CONFLICT' && i.conflictResolution === 'SKIP')
  ).length;
  const failedRows = items.filter((i) => i.publishStatus === 'FAILED').length;

  let nextStatus: ImportBatch['status'] = overrideStatus ?? batch.status;

  if (!overrideStatus && batch.status !== 'CANCELLED') {
    const actionable = items.filter(
      (i) =>
        i.validationStatus === 'VALID' ||
        (i.validationStatus === 'CONFLICT' && i.conflictResolution === 'UPDATE')
    );

    if (publishedRows + updatedRows > 0 && actionable.every((i) => i.publishStatus !== 'PENDING')) {
      nextStatus = failedRows > 0 && publishedRows + updatedRows === 0 ? 'FAILED' : 'PUBLISHED';
    } else if (totalRows === 0 || (validRows === 0 && conflictRows === 0)) {
      nextStatus = 'VALIDATION_FAILED';
    } else if (approvedRows > 0 && actionable.some((i) => i.reviewStatus === 'APPROVED' && i.publishStatus === 'PENDING')) {
      const hasPendingReview = actionable.some(
        (i) => i.reviewStatus === 'PENDING' && i.enrichmentStatus !== 'PENDING'
      );
      nextStatus = hasPendingReview ? 'AWAITING_IMAGE_REVIEW' : 'AWAITING_PUBLICATION';
    } else if (
      enrichedRows > 0 ||
      actionable.some((i) => i.enrichmentStatus === 'NOT_FOUND' || i.enrichmentStatus === 'FAILED')
    ) {
      nextStatus = 'AWAITING_IMAGE_REVIEW';
    } else {
      nextStatus = 'READY_FOR_ENRICHMENT';
    }
  }

  const [updated] = await db
    .update(importBatchesTable)
    .set({
      status: nextStatus,
      totalRows,
      validRows,
      invalidRows,
      conflictRows,
      enrichedRows,
      approvedRows,
      rejectedRows,
      publishedRows,
      updatedRows,
      skippedRows,
      failedRows,
      updatedAt: new Date(),
    })
    .where(eq(importBatchesTable.id, batchId))
    .returning();

  return updated ?? null;
}

/**
 * Stages a validated Excel workbook into import_batches + import_batch_items.
 */
export async function createStagedImportBatch(
  buffer: Buffer,
  fileName: string,
  options?: {
    defaultConflictResolution?: 'PENDING' | 'SKIP' | 'UPDATE';
    resolutionsByRow?: Record<number, 'SKIP' | 'UPDATE' | 'PENDING'>;
    notes?: string;
  }
) {
  const validation = await validateUploadedWorkbook(buffer, fileName, buffer.byteLength);
  const db = getDb();
  const batchCode = generateBatchCode();

  const initialStatus: ImportBatch['status'] =
    validation.summary.validRows === 0 && validation.summary.conflictRows === 0
      ? 'VALIDATION_FAILED'
      : 'READY_FOR_ENRICHMENT';

  const [batch] = await db
    .insert(importBatchesTable)
    .values({
      batchCode,
      fileName: validation.fileName,
      fileHash: validation.fileHash,
      fileSizeBytes: validation.fileSizeBytes,
      status: initialStatus,
      totalRows: validation.summary.totalRows,
      validRows: validation.summary.validRows,
      invalidRows: validation.summary.invalidRows,
      conflictRows: validation.summary.conflictRows,
      notes: options?.notes?.trim() || null,
      createdBy: 'admin',
    })
    .returning();

  const itemValues = validation.rows.map((row) => {
    const resolution =
      row.validationStatus === 'CONFLICT'
        ? options?.resolutionsByRow?.[row.rowNumber] ??
          options?.defaultConflictResolution ??
          'PENDING'
        : 'PENDING';
    const hasOriginalImage = row.originalImageUrls.length > 0;
    return {
      batchId: batch.id,
      rowNumber: row.rowNumber,
      sku: row.sku,
      slug: row.slug,
      name: row.name,
      brand: row.brand,
      category: row.category,
      subcategory: row.subcategory,
      price: String(row.price),
      minPrice: String(row.minPrice),
      maxPrice: String(row.maxPrice),
      pricePoints: String(row.pricePoints),
      shortDescription: row.shortDescription,
      stockStatus: row.stockStatus,
      originalImageUrls: row.originalImageUrls,
      rawRow: row.rawRow,
      validationStatus: row.validationStatus,
      validationErrors: row.validationErrors,
      conflictType: row.conflictType,
      conflictResolution: resolution,
      existingProductId: row.existingProductId,
      enrichmentStatus: hasOriginalImage ? ('MANUAL' as const) : ('PENDING' as const),
      candidateImageUrl: hasOriginalImage ? row.originalImageUrls[0] : null,
      imageSource: hasOriginalImage ? 'excel-provided' : null,
      imageSourceUrl: hasOriginalImage ? row.originalImageUrls[0] : null,
      reviewStatus: 'PENDING' as const,
      publishStatus: 'PENDING' as const,
    };
  });

  if (itemValues.length > 0) {
    const chunkSize = 100;
    for (let i = 0; i < itemValues.length; i += chunkSize) {
      await db.insert(importBatchItemsTable).values(itemValues.slice(i, i + chunkSize));
    }
  }

  const finalBatch = await recomputeBatchCounters(batch.id);

  await recordAuditLog({
    action: 'IMPORT_BATCH_CREATED',
    entityType: 'import_batch',
    entityId: batch.id,
    summary: `Staged Excel batch ${batchCode} (${fileName}) — ${validation.summary.totalRows} rows (${validation.summary.validRows} valid, ${validation.summary.conflictRows} conflicts, ${validation.summary.invalidRows} invalid).`,
    metadata: {
      batchCode,
      fileName,
      summary: validation.summary,
      duplicateOf: validation.duplicateBatchMatch?.batchCode ?? null,
    },
  });

  return { batch: finalBatch ?? batch, validation };
}

/**
 * Normalizes and formats a confidence score to 4 decimal places (0.0000 - 1.0000).
 * Prevents PostgreSQL numeric(5, 4) overflow errors where values must be strictly < 10.
 */
export function formatConfidenceScore(score: number | string | null | undefined): string {
  if (score === null || score === undefined || score === '') return '0.0000';
  const num = typeof score === 'number' ? score : parseFloat(String(score));
  if (isNaN(num)) return '0.0000';
  // Confidence scorers produce 0..100 percentages. Normalize to 0..1 ratio.
  const normalized = num > 1 ? num / 100 : num;
  const clamped = Math.min(1, Math.max(0, normalized));
  return clamped.toFixed(4);
}

/**
 * Enriches a SINGLE staged import_batch_item using the existing image-search pipeline
 * and Cloudinary service. Never modifies the live products table!
 */
export async function enrichStagedBatchItem(
  item: ImportBatchItem,
  batchCode: string,
  options?: { force?: boolean }
): Promise<{
  itemId: string;
  sku: string;
  status: ImportBatchItem['enrichmentStatus'];
  candidateImageUrl: string | null;
  confidenceScore: string | null;
  error?: string;
}> {
  const db = getDb();

  if (
    item.validationStatus === 'INVALID' ||
    (item.validationStatus === 'CONFLICT' && item.conflictResolution === 'SKIP')
  ) {
    return {
      itemId: item.id,
      sku: item.sku,
      status: 'SKIPPED',
      candidateImageUrl: item.candidateImageUrl,
      confidenceScore: item.confidenceScore,
    };
  }

  if (!options?.force && item.enrichmentStatus === 'ENRICHED' && item.candidateImageUrl) {
    return {
      itemId: item.id,
      sku: item.sku,
      status: 'ENRICHED',
      candidateImageUrl: item.candidateImageUrl,
      confidenceScore: item.confidenceScore,
    };
  }

  await db
    .update(importBatchItemsTable)
    .set({ enrichmentStatus: 'ENRICHING', enrichmentError: null, updatedAt: new Date() })
    .where(eq(importBatchItemsTable.id, item.id));

  const syntheticProduct = {
    id: item.id,
    sku: item.sku,
    slug: item.slug,
    name: item.name,
    brand: item.brand,
    category: item.category,
    subcategory: item.subcategory,
    price: item.price,
    minPrice: item.minPrice,
    maxPrice: item.maxPrice,
    pricePoints: item.pricePoints,
    shortDescription: item.shortDescription,
    stockStatus: item.stockStatus,
    images: JSON.stringify(item.originalImageUrls ?? []),
    isArchived: false,
    archivedAt: null,
  } as Product;

  let chosenCandidateUrl: string | null = null;
  let finalUrl: string | null = item.candidateImageUrl;
  let cloudinaryPublicId: string | null = item.cloudinaryPublicId;
  let cloudinaryAssetId: string | null = item.cloudinaryAssetId;
  let cloudinaryResourceType = item.cloudinaryResourceType || 'image';
  const providerName = defaultImageSearchService.getProviderName();

  try {
    const query = buildImageSearchQuery(syntheticProduct);
    if (!query) {
      await db
        .update(importBatchItemsTable)
        .set({
          enrichmentStatus: 'FAILED',
          enrichmentError: 'Insufficient product attributes to construct a search query.',
          updatedAt: new Date(),
        })
        .where(eq(importBatchItemsTable.id, item.id));
      return {
        itemId: item.id,
        sku: item.sku,
        status: 'FAILED',
        candidateImageUrl: null,
        confidenceScore: null,
        error: 'Insufficient product attributes.',
      };
    }

    const candidates = await defaultImageSearchService.search(query, { limit: 5 });
    if (!candidates.length) {
      await db
        .update(importBatchItemsTable)
        .set({
          enrichmentStatus: 'NOT_FOUND',
          enrichmentError: `No candidate images found for query "${query}".`,
          updatedAt: new Date(),
        })
        .where(eq(importBatchItemsTable.id, item.id));
      return {
        itemId: item.id,
        sku: item.sku,
        status: 'NOT_FOUND',
        candidateImageUrl: null,
        confidenceScore: null,
      };
    }

    // Score and pick the highest-confidence valid candidate
    const scored = candidates
      .map((candidate) => ({
        candidate,
        confidence: calculateConfidence(syntheticProduct, candidate),
      }))
      .sort((a, b) => b.confidence.score - a.confidence.score);

    let chosen = scored[0];
    for (const entry of scored.slice(0, 3)) {
      if (!isSafeExternalHttpUrl(entry.candidate.imageUrl)) continue;
      try {
        const validation = await defaultImageValidator.validate(entry.candidate.imageUrl);
        if (validation.isValid) {
          chosen = entry;
          break;
        }
      } catch {
        // Try next candidate
      }
    }

    chosenCandidateUrl = chosen.candidate.imageUrl;
    finalUrl = chosen.candidate.imageUrl;

    // Reuse existing Cloudinary asset if candidate matches previously uploaded asset
    // (e.g. if previous DB update failed after upload, or on re-enrichment of the same source image)
    const canReuseExistingAsset =
      Boolean(item.cloudinaryPublicId) &&
      Boolean(item.candidateImageUrl) &&
      (item.imageSourceUrl === chosen.candidate.imageUrl ||
        item.candidateImageUrl === chosen.candidate.imageUrl ||
        (item.candidateImageUrl?.includes('res.cloudinary.com') && item.imageSourceUrl === chosen.candidate.imageUrl));

    if (canReuseExistingAsset && item.candidateImageUrl && item.cloudinaryPublicId) {
      // Reuse already uploaded Cloudinary asset without duplicating
      finalUrl = item.candidateImageUrl;
      cloudinaryPublicId = item.cloudinaryPublicId;
      cloudinaryAssetId = item.cloudinaryAssetId ?? null;
      cloudinaryResourceType = item.cloudinaryResourceType || 'image';
    } else if (isCloudinaryConfigured()) {
      const safeSku = normalizeSlug(item.sku || item.id) || item.id;
      const uploadRes = await cloudinaryService.upload({
        file: chosen.candidate.imageUrl,
        folder: `staging/${batchCode}/${safeSku}`,
        publicId: `candidate-${Date.now()}`,
        overwrite: true,
      });
        finalUrl = uploadRes.secureUrl;
        cloudinaryPublicId = uploadRes.publicId;
        cloudinaryAssetId = uploadRes.assetId ?? null;
        cloudinaryResourceType = uploadRes.resourceType || 'image';

        // Schedule cleanup of any previous staging Cloudinary asset replaced during retry
        if (item.cloudinaryPublicId && item.cloudinaryPublicId !== cloudinaryPublicId) {
          await enqueueAssetCleanupJobs([
            {
              cloudinaryPublicId: item.cloudinaryPublicId,
              cloudinaryAssetId: item.cloudinaryAssetId,
              resourceType: item.cloudinaryResourceType,
              secureUrl: item.candidateImageUrl,
              reason: 'IMAGE_REPLACED',
              sourceProductSku: item.sku,
            },
          ]);
        }
      }

    // Normalize confidence score between 0.0000 and 1.0000 for numeric(5, 4)
    const scoreStr = formatConfidenceScore(chosen.confidence.score);

    await db
      .update(importBatchItemsTable)
      .set({
        enrichmentStatus: 'ENRICHED',
        candidateImageUrl: finalUrl,
        cloudinaryPublicId,
        cloudinaryAssetId,
        cloudinaryResourceType,
        imageSource: providerName,
        imageSourceUrl: chosen.candidate.imageUrl,
        confidenceScore: scoreStr,
        enrichmentError: null,
        reviewStatus: 'PENDING', // Always requires explicit administrator approval!
        updatedAt: new Date(),
      })
      .where(eq(importBatchItemsTable.id, item.id));

    return {
      itemId: item.id,
      sku: item.sku,
      status: 'ENRICHED',
      candidateImageUrl: finalUrl,
      confidenceScore: scoreStr,
    };
  } catch (err) {
    const rawMessage = err instanceof Error ? err.message : String(err);
    console.error(
      `[AdminEnrichment] Failed enrichment for item ${item.id} (${item.sku}):`,
      err
    );

    let safeMessage = 'Image enrichment failed.';
    if (rawMessage.includes('numeric field overflow')) {
      safeMessage = 'Database error: confidence score exceeded allowed precision.';
    } else if (rawMessage.includes('ECONNREFUSED') || rawMessage.includes('connect')) {
      safeMessage = 'Database connection error during enrichment.';
    } else if (rawMessage) {
      safeMessage = `Enrichment error: ${rawMessage.slice(0, 160)}`;
    }

    // Persist error status while retaining any successfully uploaded Cloudinary asset so retry reuses it
    await db
      .update(importBatchItemsTable)
      .set({
        enrichmentStatus: 'FAILED',
        enrichmentError: safeMessage,
        ...(cloudinaryPublicId
          ? {
              candidateImageUrl: finalUrl,
              cloudinaryPublicId,
              cloudinaryAssetId,
              cloudinaryResourceType,
              imageSource: providerName,
              imageSourceUrl: chosenCandidateUrl ?? item.imageSourceUrl,
            }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(importBatchItemsTable.id, item.id))
      .catch((updateErr) => {
        console.error(
          `[AdminEnrichment] Secondary failure updating FAILED status for item ${item.id}:`,
          updateErr
        );
      });

    return {
      itemId: item.id,
      sku: item.sku,
      status: 'FAILED',
      candidateImageUrl: finalUrl || item.candidateImageUrl,
      confidenceScore: item.confidenceScore,
      error: safeMessage,
    };
  }
}

export interface PublishBatchReport {
  batchId: string;
  batchCode: string;
  published: number;
  updated: number;
  skipped: number;
  rejected: number;
  failed: number;
  items: Array<{
    itemId: string;
    rowNumber: number;
    sku: string;
    name: string;
    outcome: 'PUBLISHED' | 'UPDATED' | 'SKIPPED' | 'REJECTED' | 'FAILED';
    productId?: string | null;
    reason?: string;
  }>;
}

/**
 * Publishes ONLY explicitly approved, valid staged items from a batch into the live
 * `products` and `products_image_table` tables. Idempotent and safe to retry.
 */
export async function publishApprovedBatch(batchId: string): Promise<PublishBatchReport> {
  const db = getDb();
  const [batch] = await db
    .select()
    .from(importBatchesTable)
    .where(eq(importBatchesTable.id, batchId))
    .limit(1);

  if (!batch) {
    throw new Error('Import batch not found.');
  }
  if (batch.status === 'CANCELLED') {
    throw new Error('Cannot publish a cancelled import batch.');
  }

  await db
    .update(importBatchesTable)
    .set({ status: 'PUBLISHING', updatedAt: new Date() })
    .where(eq(importBatchesTable.id, batchId));

  const items = await db
    .select()
    .from(importBatchItemsTable)
    .where(eq(importBatchItemsTable.batchId, batchId))
    .orderBy(asc(importBatchItemsTable.rowNumber));

  const report: PublishBatchReport = {
    batchId: batch.id,
    batchCode: batch.batchCode,
    published: 0,
    updated: 0,
    skipped: 0,
    rejected: 0,
    failed: 0,
    items: [],
  };

  // Load live SKU map to prevent duplicates even if catalogue changed since staging
  const liveProducts = await db
    .select({ id: productTable.id, sku: productTable.sku, slug: productTable.slug })
    .from(productTable);
  const liveBySku = new Map<string, string>();
  const liveBySlug = new Map<string, string>();
  for (const p of liveProducts) {
    if (p.sku) liveBySku.set(p.sku.trim().toLowerCase(), p.id);
    if (p.slug) liveBySlug.set(p.slug.trim().toLowerCase(), p.id);
  }

  for (const item of items) {
    // Already published on an earlier run -> idempotent skip
    if (item.publishStatus === 'PUBLISHED' || item.publishStatus === 'UPDATED') {
      if (item.publishStatus === 'PUBLISHED') report.published++;
      else report.updated++;
      report.items.push({
        itemId: item.id,
        rowNumber: item.rowNumber,
        sku: item.sku,
        name: item.name,
        outcome: item.publishStatus,
        productId: item.publishedProductId,
        reason: 'Already published in a previous attempt.',
      });
      continue;
    }

    if (item.reviewStatus === 'REJECTED') {
      report.rejected++;
      await db
        .update(importBatchItemsTable)
        .set({ publishStatus: 'SKIPPED', publishError: 'Image rejected during review.', updatedAt: new Date() })
        .where(eq(importBatchItemsTable.id, item.id));
      report.items.push({
        itemId: item.id,
        rowNumber: item.rowNumber,
        sku: item.sku,
        name: item.name,
        outcome: 'REJECTED',
        reason: 'Image rejected during review.',
      });
      continue;
    }

    if (item.validationStatus === 'INVALID') {
      report.skipped++;
      await db
        .update(importBatchItemsTable)
        .set({ publishStatus: 'SKIPPED', publishError: 'Row has unresolved validation errors.', updatedAt: new Date() })
        .where(eq(importBatchItemsTable.id, item.id));
      report.items.push({
        itemId: item.id,
        rowNumber: item.rowNumber,
        sku: item.sku,
        name: item.name,
        outcome: 'SKIPPED',
        reason: 'Row has unresolved validation errors.',
      });
      continue;
    }

    if (item.validationStatus === 'CONFLICT' && item.conflictResolution === 'SKIP') {
      report.skipped++;
      await db
        .update(importBatchItemsTable)
        .set({ publishStatus: 'SKIPPED', publishError: 'Skipped by admin conflict resolution.', updatedAt: new Date() })
        .where(eq(importBatchItemsTable.id, item.id));
      report.items.push({
        itemId: item.id,
        rowNumber: item.rowNumber,
        sku: item.sku,
        name: item.name,
        outcome: 'SKIPPED',
        reason: 'Skipped existing SKU conflict.',
      });
      continue;
    }

    if (item.validationStatus === 'CONFLICT' && item.conflictResolution === 'PENDING') {
      report.skipped++;
      report.items.push({
        itemId: item.id,
        rowNumber: item.rowNumber,
        sku: item.sku,
        name: item.name,
        outcome: 'SKIPPED',
        reason: 'Conflict resolution still pending (choose Skip or Update).',
      });
      continue;
    }

    // Strict gate: unreviewed images NEVER enter the live catalogue
    if (item.reviewStatus !== 'APPROVED') {
      report.skipped++;
      report.items.push({
        itemId: item.id,
        rowNumber: item.rowNumber,
        sku: item.sku,
        name: item.name,
        outcome: 'SKIPPED',
        reason: `Image review status is ${item.reviewStatus} (explicit approval required).`,
      });
      continue;
    }

    const approvedImageUrl = item.candidateImageUrl?.trim() || item.originalImageUrls?.[0]?.trim() || '';
    if (!approvedImageUrl) {
      report.failed++;
      const reason = 'No approved image URL available.';
      await db
        .update(importBatchItemsTable)
        .set({ publishStatus: 'FAILED', publishError: reason, updatedAt: new Date() })
        .where(eq(importBatchItemsTable.id, item.id));
      report.items.push({
        itemId: item.id,
        rowNumber: item.rowNumber,
        sku: item.sku,
        name: item.name,
        outcome: 'FAILED',
        reason,
      });
      continue;
    }

    // Re-validate required fields before touching live products
    if (!item.sku.trim() || !item.name.trim() || !item.category.trim()) {
      report.failed++;
      const reason = 'Missing mandatory field (SKU, Product Name, or Category).';
      await db
        .update(importBatchItemsTable)
        .set({ publishStatus: 'FAILED', publishError: reason, updatedAt: new Date() })
        .where(eq(importBatchItemsTable.id, item.id));
      report.items.push({
        itemId: item.id,
        rowNumber: item.rowNumber,
        sku: item.sku,
        name: item.name,
        outcome: 'FAILED',
        reason,
      });
      continue;
    }

    try {
      // Ensure category exists in managed categories table
      const catName = item.category.trim();
      const catSlug = normalizeSlug(catName) || 'uncategorized';
      await db
        .insert(categoriesTable)
        .values({ name: catName, slug: catSlug })
        .onConflictDoNothing();

      const skuKey = item.sku.trim().toLowerCase();
      const slugKey = (item.slug || normalizeSlug(item.name)).trim().toLowerCase();
      const existingId =
        item.existingProductId ?? liveBySku.get(skuKey) ?? liveBySlug.get(slugKey) ?? null;

      if (existingId && item.conflictResolution !== 'UPDATE') {
        report.failed++;
        const reason = `Duplicate SKU/slug "${item.sku}" now exists in live catalogue. Set conflict resolution to UPDATE to overwrite.`;
        await db
          .update(importBatchItemsTable)
          .set({
            validationStatus: 'CONFLICT',
            existingProductId: existingId,
            publishStatus: 'FAILED',
            publishError: reason,
            updatedAt: new Date(),
          })
          .where(eq(importBatchItemsTable.id, item.id));
        report.items.push({
          itemId: item.id,
          rowNumber: item.rowNumber,
          sku: item.sku,
          name: item.name,
          outcome: 'FAILED',
          reason,
        });
        continue;
      }

      let targetProductId: string;
      let outcome: 'PUBLISHED' | 'UPDATED';

      if (existingId) {
        await db
          .update(productTable)
          .set({
            sku: item.sku.trim(),
            slug: item.slug.trim() || normalizeSlug(item.name),
            name: item.name.trim(),
            brand: item.brand.trim(),
            category: catName,
            subcategory: item.subcategory.trim(),
            price: item.price,
            minPrice: item.minPrice,
            maxPrice: item.maxPrice,
            pricePoints: item.pricePoints,
            shortDescription: item.shortDescription.trim(),
            stockStatus: item.stockStatus === 'Out of Stock' ? 'Out of Stock' : 'In Stock',
            images: JSON.stringify([approvedImageUrl]),
            isArchived: false,
            archivedAt: null,
          })
          .where(eq(productTable.id, existingId));
        targetProductId = existingId;
        outcome = 'UPDATED';
      } else {
        const [inserted] = await db
          .insert(productTable)
          .values({
            sku: item.sku.trim(),
            slug: item.slug.trim() || normalizeSlug(`${item.name}-${item.sku}`),
            name: item.name.trim(),
            brand: item.brand.trim(),
            category: catName,
            subcategory: item.subcategory.trim(),
            price: item.price,
            minPrice: item.minPrice,
            maxPrice: item.maxPrice,
            pricePoints: item.pricePoints,
            shortDescription: item.shortDescription.trim(),
            stockStatus: item.stockStatus === 'Out of Stock' ? 'Out of Stock' : 'In Stock',
            images: JSON.stringify([approvedImageUrl]),
            isArchived: false,
          })
          .returning({ id: productTable.id });
        targetProductId = inserted.id;
        outcome = 'PUBLISHED';
        liveBySku.set(skuKey, targetProductId);
        liveBySlug.set(slugKey, targetProductId);
      }

      // Demote any existing primary image and persist approved image metadata
      await db
        .update(productImageTable)
        .set({ isPrimary: false, updatedAt: new Date() })
        .where(eq(productImageTable.productId, targetProductId));

      await db.insert(productImageTable).values({
        productId: targetProductId,
        cloudinaryPublicId:
          item.cloudinaryPublicId || `external-${targetProductId}-${Date.now()}`,
        cloudinaryAssetId: item.cloudinaryAssetId ?? null,
        resourceType: item.cloudinaryResourceType || 'image',
        cloudinaryUrl: approvedImageUrl,
        sourceUrl: item.imageSourceUrl || approvedImageUrl,
        source: item.imageSource || 'admin-batch-import',
        confidenceScore: formatConfidenceScore(item.confidenceScore || '1.0000'),
        status: 'UPLOADED',
        altText: item.name.trim(),
        sortOrder: 0,
        isPrimary: true,
      });

      await db
        .update(importBatchItemsTable)
        .set({
          publishStatus: outcome,
          publishedProductId: targetProductId,
          publishError: null,
          publishedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(importBatchItemsTable.id, item.id));

      if (outcome === 'PUBLISHED') report.published++;
      else report.updated++;

      report.items.push({
        itemId: item.id,
        rowNumber: item.rowNumber,
        sku: item.sku,
        name: item.name,
        outcome,
        productId: targetProductId,
      });
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Failed to publish product row.';
      report.failed++;
      await db
        .update(importBatchItemsTable)
        .set({ publishStatus: 'FAILED', publishError: reason, updatedAt: new Date() })
        .where(eq(importBatchItemsTable.id, item.id));
      report.items.push({
        itemId: item.id,
        rowNumber: item.rowNumber,
        sku: item.sku,
        name: item.name,
        outcome: 'FAILED',
        reason,
      });
    }
  }

  await recomputeBatchCounters(batchId);
  if (report.published + report.updated > 0) {
    await db
      .update(importBatchesTable)
      .set({ publishedAt: new Date(), updatedAt: new Date() })
      .where(eq(importBatchesTable.id, batchId));
  }

  await recordAuditLog({
    action: 'IMPORT_BATCH_PUBLISHED',
    entityType: 'import_batch',
    entityId: batch.id,
    summary: `Published batch ${batch.batchCode}: ${report.published} created, ${report.updated} updated, ${report.skipped} skipped, ${report.rejected} rejected, ${report.failed} failed.`,
    metadata: {
      batchCode: batch.batchCode,
      published: report.published,
      updated: report.updated,
      skipped: report.skipped,
      rejected: report.rejected,
      failed: report.failed,
    },
  });

  // Trigger any pending cleanup jobs in the background (non-blocking)
  void processDueCleanupJobs({ limit: 10 }).catch(() => {});

  return report;
}

/**
 * Cancels a staged import batch and queues cleanup for any unpublished staging Cloudinary assets.
 */
export async function cancelImportBatch(batchId: string) {
  const db = getDb();
  const [batch] = await db
    .select()
    .from(importBatchesTable)
    .where(eq(importBatchesTable.id, batchId))
    .limit(1);

  if (!batch) return null;

  const items = await db
    .select()
    .from(importBatchItemsTable)
    .where(eq(importBatchItemsTable.batchId, batchId));

  const stagingAssetsToClean = items
    .filter(
      (i) =>
        i.cloudinaryPublicId &&
        i.publishStatus !== 'PUBLISHED' &&
        i.publishStatus !== 'UPDATED'
    )
    .map((i) => ({
      cloudinaryPublicId: i.cloudinaryPublicId!,
      cloudinaryAssetId: i.cloudinaryAssetId,
      resourceType: i.cloudinaryResourceType,
      secureUrl: i.candidateImageUrl,
      reason: 'STAGING_CANCELLED' as const,
      sourceProductSku: i.sku,
    }));

  const [updated] = await db
    .update(importBatchesTable)
    .set({ status: 'CANCELLED', updatedAt: new Date() })
    .where(eq(importBatchesTable.id, batchId))
    .returning();

  if (stagingAssetsToClean.length > 0) {
    await enqueueAssetCleanupJobs(stagingAssetsToClean);
    void processDueCleanupJobs({ limit: 15 }).catch(() => {});
  }

  await recordAuditLog({
    action: 'IMPORT_BATCH_CANCELLED',
    entityType: 'import_batch',
    entityId: batch.id,
    summary: `Cancelled import batch ${batch.batchCode} (${stagingAssetsToClean.length} staging image cleanup job(s) queued).`,
  });

  return updated;
}

export async function recordImageReviewDecision(input: {
  batchId: string;
  batchItemId: string;
  action: 'APPROVE' | 'REJECT' | 'REPLACE' | 'RETRY_ENRICHMENT' | 'MANUAL_CORRECTION';
  previousImageUrl?: string | null;
  newImageUrl?: string | null;
  note?: string | null;
}) {
  const db = getDb();
  await db.insert(imageReviewsTable).values({
    batchId: input.batchId,
    batchItemId: input.batchItemId,
    action: input.action,
    previousImageUrl: input.previousImageUrl ?? null,
    newImageUrl: input.newImageUrl ?? null,
    note: input.note?.trim() || null,
    actor: 'admin',
  });
}

export async function getBatchWithItems(batchId: string) {
  const db = getDb();
  const [batch] = await db
    .select()
    .from(importBatchesTable)
    .where(eq(importBatchesTable.id, batchId))
    .limit(1);

  if (!batch) return null;

  const items = await db
    .select()
    .from(importBatchItemsTable)
    .where(eq(importBatchItemsTable.batchId, batchId))
    .orderBy(asc(importBatchItemsTable.rowNumber));

  const itemIds = items.map((i) => i.id);
  const reviews =
    itemIds.length > 0
      ? await db
          .select()
          .from(imageReviewsTable)
          .where(inArray(imageReviewsTable.batchItemId, itemIds))
          .orderBy(desc(imageReviewsTable.createdAt))
      : [];

  return { batch, items, reviews };
}
